import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../lib/prisma.js";
import { env, epicConfigured, epicRedirectUri } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { openSecret, sealSecret } from "../utils/secret-box.js";

const STATE_TTL_MS = 15 * 60 * 1000;

type TokenResponse = {
  access_token: string;
  token_type?: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
  patient?: string;
  encounter?: string;
  fhirUser?: string;
};

function base64Url(buf: Buffer) {
  return buf.toString("base64url");
}

function pkcePair() {
  const codeVerifier = base64Url(randomBytes(32));
  const codeChallenge = base64Url(createHash("sha256").update(codeVerifier).digest());
  return { codeVerifier, codeChallenge };
}

function assertEpicReady() {
  if (!epicConfigured()) {
    throw new AppError(
      503,
      "Epic FHIR is not configured. Set EPIC_CLIENT_ID (and secret if required) in the server environment.",
    );
  }
}

export function getEpicRedirectUri() {
  return epicRedirectUri();
}

export async function getEpicConnectionStatus(doctorUserId: string) {
  const connection = await prisma.epicConnection.findUnique({
    where: { doctorUserId },
  });
  return {
    configured: epicConfigured(),
    redirectUri: getEpicRedirectUri(),
    connected: Boolean(connection),
    fhirBaseUrl: connection?.fhirBaseUrl ?? env.EPIC_FHIR_BASE_URL,
    scope: connection?.scope ?? "",
    patientFhirId: connection?.patientFhirId ?? "",
    fhirUser: connection?.fhirUser ?? "",
    expiresAt: connection?.expiresAt?.toISOString() ?? null,
    connectedAt: connection?.connectedAt?.toISOString() ?? null,
  };
}

export async function startEpicConnect(doctorUserId: string, returnPath = "/doctor/clinic") {
  assertEpicReady();

  const { codeVerifier, codeChallenge } = pkcePair();
  const state = base64Url(randomBytes(24));
  const expiresAt = new Date(Date.now() + STATE_TTL_MS);
  const safeReturn =
    returnPath.startsWith("/") && !returnPath.startsWith("//") ? returnPath : "/doctor/clinic";

  await prisma.epicOAuthState.deleteMany({
    where: {
      OR: [{ doctorUserId }, { expiresAt: { lt: new Date() } }],
    },
  });

  await prisma.epicOAuthState.create({
    data: {
      state,
      codeVerifier,
      doctorUserId,
      returnPath: safeReturn,
      expiresAt,
    },
  });

  const redirectUri = getEpicRedirectUri();
  const url = new URL(env.EPIC_AUTH_URL);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", env.EPIC_CLIENT_ID);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", env.EPIC_SCOPES);
  url.searchParams.set("state", state);
  url.searchParams.set("aud", env.EPIC_FHIR_BASE_URL);
  url.searchParams.set("code_challenge", codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");

  return { authorizeUrl: url.toString(), redirectUri, state };
}

async function exchangeToken(body: URLSearchParams): Promise<TokenResponse> {
  const headers: Record<string, string> = {
    "Content-Type": "application/x-www-form-urlencoded",
    Accept: "application/json",
  };

  if (env.EPIC_CLIENT_SECRET) {
    const basic = Buffer.from(`${env.EPIC_CLIENT_ID}:${env.EPIC_CLIENT_SECRET}`).toString("base64");
    headers.Authorization = `Basic ${basic}`;
  }

  const res = await fetch(env.EPIC_TOKEN_URL, {
    method: "POST",
    headers,
    body,
  });

  const text = await res.text();
  let json: TokenResponse & { error?: string; error_description?: string };
  try {
    json = JSON.parse(text) as typeof json;
  } catch {
    throw new AppError(502, `Epic token endpoint returned non-JSON (${res.status})`);
  }

  if (!res.ok || !json.access_token) {
    throw new AppError(
      502,
      json.error_description || json.error || `Epic token exchange failed (${res.status})`,
      json,
    );
  }

  return json;
}

export async function handleEpicCallback(params: {
  code?: string;
  state?: string;
  error?: string;
  error_description?: string;
}) {
  if (params.error) {
    throw new AppError(
      400,
      params.error_description || `Epic authorization failed: ${params.error}`,
    );
  }
  if (!params.code || !params.state) {
    throw new AppError(400, "Missing OAuth code or state from Epic callback");
  }

  const pending = await prisma.epicOAuthState.findUnique({ where: { state: params.state } });
  if (!pending || pending.expiresAt.getTime() < Date.now()) {
    if (pending) {
      await prisma.epicOAuthState.delete({ where: { id: pending.id } }).catch(() => undefined);
    }
    throw new AppError(400, "Epic OAuth state is invalid or expired. Start Connect Epic again.");
  }

  const redirectUri = getEpicRedirectUri();
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: params.code,
    redirect_uri: redirectUri,
    client_id: env.EPIC_CLIENT_ID,
    code_verifier: pending.codeVerifier,
  });

  const token = await exchangeToken(body);
  const expiresAt =
    typeof token.expires_in === "number"
      ? new Date(Date.now() + token.expires_in * 1000)
      : null;

  await prisma.epicConnection.upsert({
    where: { doctorUserId: pending.doctorUserId },
    create: {
      doctorUserId: pending.doctorUserId,
      fhirBaseUrl: env.EPIC_FHIR_BASE_URL,
      accessTokenEncrypted: sealSecret(token.access_token),
      refreshTokenEncrypted: sealSecret(token.refresh_token || ""),
      tokenType: token.token_type || "Bearer",
      scope: token.scope || env.EPIC_SCOPES,
      expiresAt,
      patientFhirId: token.patient || "",
      encounterFhirId: token.encounter || "",
      fhirUser: token.fhirUser || "",
    },
    update: {
      fhirBaseUrl: env.EPIC_FHIR_BASE_URL,
      accessTokenEncrypted: sealSecret(token.access_token),
      refreshTokenEncrypted: sealSecret(token.refresh_token || ""),
      tokenType: token.token_type || "Bearer",
      scope: token.scope || env.EPIC_SCOPES,
      expiresAt,
      patientFhirId: token.patient || "",
      encounterFhirId: token.encounter || "",
      fhirUser: token.fhirUser || "",
      connectedAt: new Date(),
    },
  });

  await prisma.epicOAuthState.delete({ where: { id: pending.id } }).catch(() => undefined);

  return {
    doctorUserId: pending.doctorUserId,
    returnPath: pending.returnPath,
  };
}

export async function disconnectEpic(doctorUserId: string) {
  await prisma.epicConnection.deleteMany({ where: { doctorUserId } });
  await prisma.epicOAuthState.deleteMany({ where: { doctorUserId } });
  return { disconnected: true };
}

export async function getValidAccessToken(doctorUserId: string): Promise<{
  accessToken: string;
  fhirBaseUrl: string;
  patientFhirId: string;
}> {
  const connection = await prisma.epicConnection.findUnique({ where: { doctorUserId } });
  if (!connection) {
    throw new AppError(404, "Epic is not connected for this clinic. Connect Epic first.");
  }

  const skewMs = 60_000;
  const expired =
    connection.expiresAt != null && connection.expiresAt.getTime() <= Date.now() + skewMs;

  if (!expired) {
    return {
      accessToken: openSecret(connection.accessTokenEncrypted),
      fhirBaseUrl: connection.fhirBaseUrl,
      patientFhirId: connection.patientFhirId,
    };
  }

  const refreshToken = openSecret(connection.refreshTokenEncrypted);
  if (!refreshToken) {
    throw new AppError(401, "Epic access token expired and no refresh token is available. Reconnect Epic.");
  }

  assertEpicReady();
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    client_id: env.EPIC_CLIENT_ID,
  });
  const token = await exchangeToken(body);
  const expiresAt =
    typeof token.expires_in === "number"
      ? new Date(Date.now() + token.expires_in * 1000)
      : null;

  await prisma.epicConnection.update({
    where: { doctorUserId },
    data: {
      accessTokenEncrypted: sealSecret(token.access_token),
      refreshTokenEncrypted: sealSecret(token.refresh_token || refreshToken),
      tokenType: token.token_type || connection.tokenType,
      scope: token.scope || connection.scope,
      expiresAt,
      patientFhirId: token.patient || connection.patientFhirId,
      encounterFhirId: token.encounter || connection.encounterFhirId,
      fhirUser: token.fhirUser || connection.fhirUser,
    },
  });

  return {
    accessToken: token.access_token,
    fhirBaseUrl: connection.fhirBaseUrl,
    patientFhirId: token.patient || connection.patientFhirId,
  };
}

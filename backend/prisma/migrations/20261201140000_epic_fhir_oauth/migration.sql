-- Epic FHIR OAuth connection + short-lived PKCE state

CREATE TABLE "epic_connections" (
    "id" TEXT NOT NULL,
    "doctorUserId" TEXT NOT NULL,
    "fhirBaseUrl" TEXT NOT NULL,
    "accessTokenEncrypted" TEXT NOT NULL,
    "refreshTokenEncrypted" TEXT NOT NULL DEFAULT '',
    "tokenType" TEXT NOT NULL DEFAULT 'Bearer',
    "scope" TEXT NOT NULL DEFAULT '',
    "expiresAt" TIMESTAMP(3),
    "patientFhirId" TEXT NOT NULL DEFAULT '',
    "encounterFhirId" TEXT NOT NULL DEFAULT '',
    "fhirUser" TEXT NOT NULL DEFAULT '',
    "connectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "epic_connections_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "epic_connections_doctorUserId_key" ON "epic_connections"("doctorUserId");
CREATE INDEX "epic_connections_fhirBaseUrl_idx" ON "epic_connections"("fhirBaseUrl");

ALTER TABLE "epic_connections"
  ADD CONSTRAINT "epic_connections_doctorUserId_fkey"
  FOREIGN KEY ("doctorUserId") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "epic_oauth_states" (
    "id" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "codeVerifier" TEXT NOT NULL,
    "doctorUserId" TEXT NOT NULL,
    "returnPath" TEXT NOT NULL DEFAULT '/doctor/clinic',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "epic_oauth_states_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "epic_oauth_states_state_key" ON "epic_oauth_states"("state");
CREATE INDEX "epic_oauth_states_doctorUserId_idx" ON "epic_oauth_states"("doctorUserId");
CREATE INDEX "epic_oauth_states_expiresAt_idx" ON "epic_oauth_states"("expiresAt");

ALTER TABLE "epic_oauth_states"
  ADD CONSTRAINT "epic_oauth_states_doctorUserId_fkey"
  FOREIGN KEY ("doctorUserId") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

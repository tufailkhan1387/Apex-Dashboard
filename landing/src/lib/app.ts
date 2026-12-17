/** Same-origin app routes (landing + system share one server). */
export const SIGN_IN_URL = "/login"
export const SIGN_UP_URL = "/signup"
export const CONTACT_URL = "/contact"

export type LandingPlanSlug = "starter" | "growth" | "pilot"
export type LandingBillingCycle = "monthly" | "yearly"

export const PENDING_PLAN_KEY = "ai-receptionist-pending-plan"

const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ||
  "http://localhost:4000"

export type ContactInquiryPayload = {
  fullName: string
  workEmail: string
  phone: string
  clinicName: string
  role: string
  specialty: string
  country: string
  inquiryType: string
  message: string
}

export type ContactInquiryResult = {
  success: true
  inquiry: {
    id: string
    stage: string
    source: string
    receivedAt: string
  }
}

/** Submit the landing Contact form to the public inquiries API. */
export async function submitContactInquiry(
  payload: ContactInquiryPayload,
): Promise<ContactInquiryResult> {
  const res = await fetch(`${API_BASE}/api/inquiries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })

  const data = (await res.json().catch(() => null)) as
    | ContactInquiryResult
    | { success?: false; message?: string; errors?: Record<string, string[] | undefined> }
    | null

  if (!res.ok || !data || data.success !== true) {
    const fieldErrors =
      data && "errors" in data && data.errors && typeof data.errors === "object"
        ? data.errors
        : undefined
    const message =
      (data && "message" in data && typeof data.message === "string" && data.message) ||
      "Unable to submit your inquiry. Please try again."
    const error = new Error(message) as Error & {
      fieldErrors?: Record<string, string[] | undefined>
    }
    error.fieldErrors = fieldErrors
    throw error
  }

  return data
}

function doctorToken(): string | null {
  try {
    return localStorage.getItem("ai-receptionist-token")
  } catch {
    return null
  }
}

function doctorSessionRole(): string | null {
  try {
    const raw = localStorage.getItem("ai-receptionist-session")
    if (!raw) return null
    const parsed = JSON.parse(raw) as { role?: string }
    return parsed.role || null
  } catch {
    return null
  }
}

/** Remember plan so checkout complete / signup flows can recover if needed. */
export function rememberPendingPlan(plan: LandingPlanSlug, cycle: LandingBillingCycle) {
  const billing = plan === "pilot" ? "yearly" : cycle
  try {
    sessionStorage.setItem(PENDING_PLAN_KEY, JSON.stringify({ plan, cycle: billing }))
  } catch {
    /* ignore */
  }
}

/**
 * Open Stripe Checkout for a landing plan (monthly or yearly).
 * Logged-in doctors use authenticated checkout (server resolves plan → Stripe Price).
 * Everyone else uses guest checkout (no /signup?plan=… redirect).
 */
export async function openStripeCheckoutForPlan(
  plan: LandingPlanSlug,
  cycle: LandingBillingCycle,
): Promise<void> {
  const billing = plan === "pilot" ? "yearly" : cycle
  rememberPendingPlan(plan, billing)

  const token = doctorToken()
  const role = doctorSessionRole()

  if (token && role === "doctor") {
    const checkoutRes = await fetch(`${API_BASE}/api/doctor/subscription/checkout`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        plan,
        cycle: billing,
        returnOrigin: window.location.origin,
      }),
    })
    const checkoutBody = (await checkoutRes.json().catch(() => ({}))) as {
      success?: boolean
      checkout?: { url?: string }
      message?: string
    }
    if (!checkoutRes.ok || !checkoutBody.checkout?.url) {
      const raw = checkoutBody.message || "Unable to start Stripe checkout."
      if (/prisma|database|authentication failed/i.test(raw)) {
        throw new Error(
          "Billing database is unavailable. Check DATABASE_URL and restart the API.",
        )
      }
      throw new Error(raw)
    }
    window.location.assign(checkoutBody.checkout.url)
    return
  }

  const res = await fetch(`${API_BASE}/api/billing/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      plan,
      cycle: billing,
      returnOrigin: window.location.origin,
    }),
  })
  const body = (await res.json().catch(() => ({}))) as {
    success?: boolean
    checkout?: { url?: string }
    message?: string
  }
  if (!res.ok || !body.checkout?.url) {
    const raw = body.message || "Unable to start Stripe checkout."
    // Don't surface raw Prisma/stack dumps on the pricing page.
    if (/prisma|database|authentication failed/i.test(raw)) {
      throw new Error(
        "Billing database is unavailable. Check DATABASE_URL and restart the API.",
      )
    }
    throw new Error(raw)
  }
  window.location.assign(body.checkout.url)
}

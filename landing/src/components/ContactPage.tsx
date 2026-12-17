import { useMemo, useState, type FormEvent } from "react"
import Nav from "./Nav"
import Footer from "./Footer"
import { submitContactInquiry } from "../lib/app"

const ROLE_OPTIONS = [
  "Doctor",
  "Clinic Owner",
  "Practice Manager",
  "Office Manager",
  "Reception / Front Desk",
  "Other",
] as const

const SPECIALTY_OPTIONS = [
  "General Practice",
  "Internal Medicine",
  "Family Medicine",
  "Pediatrics",
  "Cardiology",
  "Dermatology",
  "Orthopedics",
  "Obstetrics & Gynecology",
  "Psychiatry",
  "Dentistry",
  "Other / Multi-specialty",
] as const

const COUNTRY_OPTIONS = [
  "United States",
  "Canada",
  "United Kingdom",
  "Australia",
  "United Arab Emirates",
  "Saudi Arabia",
  "Pakistan",
  "India",
  "Other",
] as const

const INQUIRY_OPTIONS = [
  "Product Information",
  "Request a Demo",
  "Pricing & Plans",
  "Schedule a Meeting",
  "Other",
] as const

type FormState = {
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

type FormErrors = Partial<Record<keyof FormState, string>>

const EMPTY_FORM: FormState = {
  fullName: "",
  workEmail: "",
  phone: "",
  clinicName: "",
  role: "",
  specialty: "",
  country: "",
  inquiryType: "",
  message: "",
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function validate(form: FormState): FormErrors {
  const errors: FormErrors = {}
  if (form.fullName.trim().length < 2) errors.fullName = "Enter your full name."
  if (!form.workEmail.trim()) errors.workEmail = "Work email is required."
  else if (!isValidEmail(form.workEmail.trim())) errors.workEmail = "Enter a valid work email."
  if (!form.phone.trim()) errors.phone = "Phone number is required."
  else if (form.phone.replace(/\D/g, "").length < 7) errors.phone = "Enter a valid phone number."
  if (!form.clinicName.trim()) errors.clinicName = "Clinic / practice name is required."
  if (!form.role) errors.role = "Select your role."
  if (!form.specialty) errors.specialty = "Select a medical specialty."
  if (!form.country) errors.country = "Select your country."
  if (!form.inquiryType) errors.inquiryType = "Select an inquiry type."
  if (form.message.trim().length < 10) errors.message = "Please share a short message (at least 10 characters)."
  return errors
}

export default function ContactPage() {
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [errors, setErrors] = useState<FormErrors>({})
  const [touched, setTouched] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  const hasErrors = useMemo(() => Object.keys(errors).length > 0, [errors])

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }))
    if (touched) {
      setErrors((current) => {
        const next = { ...current }
        delete next[key]
        return next
      })
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setTouched(true)
    setSubmitError(null)
    const nextErrors = validate(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      await submitContactInquiry({
        fullName: form.fullName.trim(),
        workEmail: form.workEmail.trim(),
        phone: form.phone.trim(),
        clinicName: form.clinicName.trim(),
        role: form.role,
        specialty: form.specialty,
        country: form.country,
        inquiryType: form.inquiryType,
        message: form.message.trim(),
      })
      setSubmitted(true)
      setForm(EMPTY_FORM)
      setTouched(false)
      setErrors({})
    } catch (error) {
      const fieldErrors =
        error instanceof Error && "fieldErrors" in error
          ? (error as Error & { fieldErrors?: Record<string, string[] | undefined> }).fieldErrors
          : undefined
      if (fieldErrors) {
        const mapped: FormErrors = {}
        for (const key of Object.keys(fieldErrors) as (keyof FormState)[]) {
          const messages = fieldErrors[key]
          if (messages?.[0]) mapped[key] = messages[0]
        }
        if (Object.keys(mapped).length > 0) setErrors(mapped)
      }
      setSubmitError(
        error instanceof Error ? error.message : "Unable to submit your inquiry. Please try again.",
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="landing-root landing-apex" data-landing-root>
      <Nav />
      <main>
        <section className="contact-page" id="contact">
          <div className="container contact-page-inner">
            <div className="contact-intro reveal">
              <p className="contact-eyebrow">Contact</p>
              <h1 className="contact-title">Talk with our clinic team</h1>
              <p className="contact-description">
                Tell us about your practice and how you want AI Receptionist to help. We use this
                inquiry to prepare the right product walkthrough for doctors and clinic owners.
              </p>
            </div>

            {submitted ? (
              <div className="contact-form contact-form-success reveal" role="status">
                <h2 className="contact-success-title">Inquiry received</h2>
                <p className="contact-success-copy">
                  Thanks for reaching out. Our clinic team will review your inquiry and follow up
                  using the work email you provided.
                </p>
                <button
                  type="button"
                  className="btn btn-primary contact-submit"
                  onClick={() => {
                    setSubmitted(false)
                    setSubmitError(null)
                  }}
                >
                  Send another inquiry
                </button>
              </div>
            ) : (
            <form className="contact-form reveal" id="contact-form" noValidate onSubmit={onSubmit}>
              <div className="contact-form-grid">
                <div className="contact-field">
                  <label htmlFor="contact-full-name">
                    Full Name <span className="contact-required">*</span>
                  </label>
                  <input
                    id="contact-full-name"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    value={form.fullName}
                    onChange={(e) => updateField("fullName", e.target.value)}
                    aria-invalid={Boolean(errors.fullName)}
                    aria-describedby={errors.fullName ? "contact-full-name-error" : undefined}
                  />
                  {errors.fullName ? (
                    <p className="contact-error" id="contact-full-name-error">
                      {errors.fullName}
                    </p>
                  ) : null}
                </div>

                <div className="contact-field">
                  <label htmlFor="contact-work-email">
                    Work Email <span className="contact-required">*</span>
                  </label>
                  <input
                    id="contact-work-email"
                    name="workEmail"
                    type="email"
                    autoComplete="email"
                    value={form.workEmail}
                    onChange={(e) => updateField("workEmail", e.target.value)}
                    aria-invalid={Boolean(errors.workEmail)}
                    aria-describedby={errors.workEmail ? "contact-work-email-error" : undefined}
                  />
                  {errors.workEmail ? (
                    <p className="contact-error" id="contact-work-email-error">
                      {errors.workEmail}
                    </p>
                  ) : null}
                </div>

                <div className="contact-field">
                  <label htmlFor="contact-phone">
                    Phone Number <span className="contact-required">*</span>
                  </label>
                  <input
                    id="contact-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                    aria-invalid={Boolean(errors.phone)}
                    aria-describedby={errors.phone ? "contact-phone-error" : undefined}
                  />
                  {errors.phone ? (
                    <p className="contact-error" id="contact-phone-error">
                      {errors.phone}
                    </p>
                  ) : null}
                </div>

                <div className="contact-field">
                  <label htmlFor="contact-clinic-name">
                    Clinic / Practice Name <span className="contact-required">*</span>
                  </label>
                  <input
                    id="contact-clinic-name"
                    name="clinicName"
                    type="text"
                    autoComplete="organization"
                    value={form.clinicName}
                    onChange={(e) => updateField("clinicName", e.target.value)}
                    aria-invalid={Boolean(errors.clinicName)}
                    aria-describedby={errors.clinicName ? "contact-clinic-name-error" : undefined}
                  />
                  {errors.clinicName ? (
                    <p className="contact-error" id="contact-clinic-name-error">
                      {errors.clinicName}
                    </p>
                  ) : null}
                </div>

                <div className="contact-field">
                  <label htmlFor="contact-role">
                    Your Role <span className="contact-required">*</span>
                  </label>
                  <select
                    id="contact-role"
                    name="role"
                    value={form.role}
                    onChange={(e) => updateField("role", e.target.value)}
                    aria-invalid={Boolean(errors.role)}
                    aria-describedby={errors.role ? "contact-role-error" : undefined}
                  >
                    <option value="">Select your role</option>
                    {ROLE_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  {errors.role ? (
                    <p className="contact-error" id="contact-role-error">
                      {errors.role}
                    </p>
                  ) : null}
                </div>

                <div className="contact-field">
                  <label htmlFor="contact-specialty">
                    Medical Specialty <span className="contact-required">*</span>
                  </label>
                  <select
                    id="contact-specialty"
                    name="specialty"
                    value={form.specialty}
                    onChange={(e) => updateField("specialty", e.target.value)}
                    aria-invalid={Boolean(errors.specialty)}
                    aria-describedby={errors.specialty ? "contact-specialty-error" : undefined}
                  >
                    <option value="">Select a specialty</option>
                    {SPECIALTY_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  {errors.specialty ? (
                    <p className="contact-error" id="contact-specialty-error">
                      {errors.specialty}
                    </p>
                  ) : null}
                </div>

                <div className="contact-field">
                  <label htmlFor="contact-country">
                    Country <span className="contact-required">*</span>
                  </label>
                  <select
                    id="contact-country"
                    name="country"
                    value={form.country}
                    onChange={(e) => updateField("country", e.target.value)}
                    aria-invalid={Boolean(errors.country)}
                    aria-describedby={errors.country ? "contact-country-error" : undefined}
                  >
                    <option value="">Select a country</option>
                    {COUNTRY_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  {errors.country ? (
                    <p className="contact-error" id="contact-country-error">
                      {errors.country}
                    </p>
                  ) : null}
                </div>

                <div className="contact-field">
                  <label htmlFor="contact-inquiry-type">
                    Inquiry Type <span className="contact-required">*</span>
                  </label>
                  <select
                    id="contact-inquiry-type"
                    name="inquiryType"
                    value={form.inquiryType}
                    onChange={(e) => updateField("inquiryType", e.target.value)}
                    aria-invalid={Boolean(errors.inquiryType)}
                    aria-describedby={errors.inquiryType ? "contact-inquiry-type-error" : undefined}
                  >
                    <option value="">Select inquiry type</option>
                    {INQUIRY_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  {errors.inquiryType ? (
                    <p className="contact-error" id="contact-inquiry-type-error">
                      {errors.inquiryType}
                    </p>
                  ) : null}
                </div>

                <div className="contact-field contact-field-full">
                  <label htmlFor="contact-message">
                    Message <span className="contact-required">*</span>
                  </label>
                  <textarea
                    id="contact-message"
                    name="message"
                    rows={5}
                    value={form.message}
                    onChange={(e) => updateField("message", e.target.value)}
                    aria-invalid={Boolean(errors.message)}
                    aria-describedby={errors.message ? "contact-message-error" : undefined}
                    placeholder="Share what you need help with, your clinic size, or the best time for a demo."
                  />
                  {errors.message ? (
                    <p className="contact-error" id="contact-message-error">
                      {errors.message}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="contact-form-actions">
                <button
                  type="submit"
                  className="btn btn-primary btn-lg contact-submit"
                  disabled={submitting}
                >
                  {submitting ? "Submitting…" : "Submit Inquiry"}
                </button>
                {submitError ? (
                  <p className="contact-form-hint contact-form-hint-error">{submitError}</p>
                ) : touched && hasErrors ? (
                  <p className="contact-form-hint contact-form-hint-error">
                    Please fix the highlighted fields before submitting.
                  </p>
                ) : (
                  <p className="contact-form-hint">Required fields are marked with *</p>
                )}
              </div>
            </form>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}

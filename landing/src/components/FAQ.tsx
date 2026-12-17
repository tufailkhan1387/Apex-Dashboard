import { useState } from "react"

const FAQS = [
  {
    q: "What does the AI receptionist actually do on a call?",
    a: "It handles inbound appointment conversations and can book against your real open availability, with SMS OTP verification before confirmation.",
  },
  {
    q: "Does it book random times or use my real calendar?",
    a: "Bookings use your availability calendar and open slots, not a fixed script of fake times.",
  },
  {
    q: "Who is this for, doctors or patients?",
    a: "Clinics and doctors are the primary customers. Patients get web access to find doctors, book, and manage history and records. Clinic staff can work in the doctor portal with permissions.",
  },
  {
    q: "What's the difference between Starter and Growth?",
    a: "Starter covers phone booking, OTP, reminders, dashboard, appointments, patients, and basic records. Growth adds follow ups, patient timeline, SMS record requests, Stripe invoice links, team users, richer notifications, and My Clinic phone AI configuration.",
  },
  {
    q: "Can we send appointment reminders and confirmations by email?",
    a: "Yes, automated SMS appointment reminders are included on all plans. You control what your clinic sends and when reminders go out before visits.",
  },
] as const

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <section className="apex-faq" id="faq">
      <div className="container">
        <div className="apex-section-head">
          <h2>Questions clinics ask before switching</h2>
          <p>Straight answers about how AI Receptionist works.</p>
        </div>
        <div className="apex-faq-panel" id="faq-list">
          {FAQS.map((item, index) => {
            const open = openIndex === index
            return (
              <div
                className={`apex-faq-item${open ? " active" : ""}`}
                id={`faq-item-${index + 1}`}
                key={item.q}
              >
                <button
                  type="button"
                  className="apex-faq-q"
                  aria-expanded={open}
                  onClick={() => setOpenIndex(open ? null : index)}
                >
                  <span className="apex-faq-num">{String(index + 1).padStart(2, "0")}</span>
                  <span className="apex-faq-label">{item.q}</span>
                  <span className="apex-faq-icon" aria-hidden>
                    {open ? "×" : "+"}
                  </span>
                </button>
                {open ? (
                  <div className="apex-faq-a">
                    <p>{item.a}</p>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

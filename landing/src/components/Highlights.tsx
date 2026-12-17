import { Check } from "lucide-react"

const ITEMS = [
  {
    title: "Phone AI that books",
    text: "Handles inbound appointment requests and books against open slots, not a static script.",
  },
  {
    title: "Confirmation you can trust",
    text: "Email OTP verification before a booking is finalized.",
  },
  {
    title: "One portal for the practice",
    text: "Doctors and clinic staff manage schedules, patients, records, invoices, and team access in one place.",
  },
] as const

export default function Highlights() {
  return (
    <section className="apex-highlights" id="product-highlights">
      <div className="container apex-highlight-layout">
        <div className="apex-highlight-media">
          <div className="apex-highlight-offset" aria-hidden="true" />
          <img
            src="/images/highlights-clinic.webp"
            alt="Clinician reviewing information on a tablet with a patient"
            width={720}
            height={900}
            loading="lazy"
          />
        </div>
        <div className="apex-highlight-copy">
          <h2>Less time on the phone, more time with patients</h2>
          <ul className="apex-highlight-list">
            {ITEMS.map((item) => (
              <li key={item.title}>
                <h3>
                  <Check size={18} strokeWidth={2.8} aria-hidden />
                  {item.title}
                </h3>
                <p>{item.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

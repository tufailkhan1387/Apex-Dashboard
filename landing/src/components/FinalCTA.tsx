import { ArrowRight, Headphones } from "lucide-react"
import { SIGN_UP_URL } from "../lib/app"

export default function FinalCTA() {
  return (
    <section className="apex-cta" id="cta">
      <div className="container">
        <div className="apex-cta-band" id="cta-card">
          <div className="apex-cta-media">
            <img
              src="/images/cta-specialist.webp"
              alt="Practice specialist coordinating clinic calls and schedules"
              width={640}
              height={480}
              loading="lazy"
            />
          </div>
          <div className="apex-cta-copy">
            <h2>
              Put an AI receptionist <span>on your clinic line</span>
            </h2>
            <p>
              Book from real availability, confirm with email OTP, and run appointments, patients,
              and billing from one portal.
            </p>
            <div className="apex-cta-actions">
              <a href={SIGN_UP_URL} className="apex-btn apex-btn-soft" id="cta-getstarted">
                Get started
                <ArrowRight size={18} aria-hidden />
              </a>
              <a href="#hero-banner" className="apex-btn apex-btn-soft">
                <Headphones size={18} aria-hidden />
                Listen to AI Demo
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

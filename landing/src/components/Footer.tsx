import { CONTACT_URL, SIGN_IN_URL, SIGN_UP_URL } from "../lib/app"

/* LEGACY compact footer replaced with Apex multi-column footer — same destinations. */

const FOOTER_LINKS = [
  { href: "#hero-banner", label: "Product" },
  { href: "#platform", label: "Platform" },
  { href: "#workflow", label: "How it works" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
  { href: CONTACT_URL, label: "Contact" },
  { href: SIGN_IN_URL, label: "Sign in" },
  { href: SIGN_UP_URL, label: "Get started" },
] as const

export default function Footer() {
  return (
    <footer className="apex-footer" id="footer">
      <div className="container">
        <div className="apex-footer-top">
          <div className="apex-footer-brand" id="footer-brand">
            <a href="#hero-banner" className="apex-footer-logo">
              <img src="/images/apexrcm-logo.svg" alt="ApexRCM Services" />
            </a>
            <p>
              AI phone receptionist for modern clinics — bookings, OTP confirmation, and practice
              operations in one portal.
            </p>
          </div>
          <nav className="apex-footer-nav" id="footer-nav">
            {FOOTER_LINKS.map((link) => (
              <a href={link.href} key={link.label}>
                {link.label}
              </a>
            ))}
          </nav>
        </div>
        <div className="apex-footer-bottom" id="footer-bottom">
          <p id="footer-copyright">© 2026 AI Receptionist. All rights reserved.</p>
        </div>
      </div>
    </footer>
  )
}

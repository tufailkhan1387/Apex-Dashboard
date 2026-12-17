import { useEffect, useState } from "react"
import { CONTACT_URL, SIGN_IN_URL, SIGN_UP_URL } from "../lib/app"

const NAV_LINKS = [
  { href: "#hero-banner", label: "Product" },
  { href: "#platform", label: "Platform" },
  { href: "#workflow", label: "How it works" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
] as const

type NavHref = (typeof NAV_LINKS)[number]["href"]

export default function Nav() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeHref, setActiveHref] = useState<NavHref>("#hero-banner")
  const [onContactPage, setOnContactPage] = useState(false)

  useEffect(() => {
    setOnContactPage(window.location.pathname === CONTACT_URL)
  }, [])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    if (onContactPage) return
    const spy = () => {
      const y = window.scrollY + 120
      let current: NavHref = NAV_LINKS[0].href
      for (const link of NAV_LINKS) {
        const section = document.querySelector<HTMLElement>(link.href)
        if (section && section.offsetTop <= y) current = link.href
      }
      setActiveHref(current)
    }
    window.addEventListener("scroll", spy, { passive: true })
    spy()
    return () => window.removeEventListener("scroll", spy)
  }, [onContactPage])

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : ""
    return () => {
      document.body.style.overflow = ""
    }
  }, [menuOpen])

  const closeMenu = () => setMenuOpen(false)

  return (
    <header className={`apex-header${scrolled || onContactPage ? " is-solid" : ""}`} id="header">
      <div className="container">
        <nav className="apex-nav" id="navbar">
          <a
            href={onContactPage ? "/" : "#hero-banner"}
            className="apex-nav-logo"
            id="nav-logo"
            onClick={closeMenu}
          >
            <img src="/images/apexrcm-logo.svg" alt="ApexRCM Services" />
          </a>

          <div className={`apex-nav-menu${menuOpen ? " open" : ""}`} id="nav-menu">
            <ul className="apex-nav-links" id="nav-links">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={onContactPage ? `/${link.href}` : link.href}
                    className={!onContactPage && activeHref === link.href ? "active" : ""}
                    onClick={closeMenu}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
              <li>
                <a
                  href={CONTACT_URL}
                  className={onContactPage ? "active" : ""}
                  onClick={closeMenu}
                >
                  Contact
                </a>
              </li>
            </ul>
            <div className="apex-nav-actions" id="nav-actions">
              <a href={SIGN_IN_URL} className="apex-nav-signin" id="nav-signin">
                Sign in
              </a>
              <a href={SIGN_UP_URL} className="apex-btn apex-btn-teal" id="nav-cta">
                Get started
              </a>
            </div>
          </div>

          <button
            type="button"
            className={`apex-menu-toggle${menuOpen ? " open" : ""}`}
            id="mobile-menu-toggle"
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>
        </nav>
      </div>
    </header>
  )
}

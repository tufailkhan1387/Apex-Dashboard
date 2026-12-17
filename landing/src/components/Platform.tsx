import {
  Bell,
  CalendarDays,
  CheckCircle2,
  LayoutDashboard,
  Mail,
  Phone,
} from "lucide-react"

const CARDS = [
  {
    title: "AI phone receptionist",
    desc: "A natural voice agent that answers calls and helps patients book.",
    icon: Phone,
    tone: "teal",
  },
  {
    title: "Availability aware scheduling",
    desc: "Open slots come directly from the calendar your clinic actually uses.",
    icon: CalendarDays,
    tone: "white",
  },
  {
    title: "Email OTP confirmation",
    desc: "Patients verify by email before a voice booking is confirmed.",
    icon: Mail,
    tone: "mint",
  },
  {
    title: "Automated reminders",
    desc: "Scheduled email reminders keep every appointment on track.",
    icon: Bell,
    tone: "white",
  },
  {
    title: "Doctor dashboard",
    desc: "Today's visits, pending confirmations, and alerts in one view.",
    icon: LayoutDashboard,
    tone: "teal",
  },
  {
    title: "Appointment management",
    desc: "Track status, follow ups, and the details that keep care moving.",
    icon: CheckCircle2,
    tone: "white",
  },
] as const

export default function Platform() {
  return (
    <section className="apex-platform" id="platform">
      <div className="container">
        <div className="apex-section-head">
          <h2>Everything your front desk needs.</h2>
          <p>
            Reliable phone booking and everyday practice operations, designed to live together.
          </p>
        </div>
        <div className="apex-service-grid" id="platform-list">
          {CARDS.map((card) => {
            const Icon = card.icon
            return (
              <article className={`apex-service-card tone-${card.tone}`} key={card.title}>
                <span className="apex-service-icon" aria-hidden>
                  <Icon size={22} strokeWidth={2.2} />
                </span>
                <h3>{card.title}</h3>
                <p>{card.desc}</p>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

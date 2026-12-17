const STEPS = [
  "Patient calls the clinic.",
  "AI receptionist answers and handles the appointment request.",
  "Available appointment slots are checked.",
  "Patient verifies the booking through email OTP.",
  "Appointment is managed through the doctor portal.",
] as const

export default function HowItWorks() {
  return (
    <section className="apex-workflow" id="workflow">
      <img
        className="apex-workflow-rings"
        src="/images/rings.webp"
        alt=""
        aria-hidden="true"
        loading="lazy"
      />
      <div className="container">
        <div className="apex-section-head">
          <h2>From first ring to confirmed visit</h2>
          <p>AI Receptionist workflow overview</p>
        </div>
        <div className="apex-steps" id="workflow-track">
          {STEPS.map((text, index) => (
            <article className="apex-step" key={text}>
              <span className="apex-step-num">{index + 1}</span>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

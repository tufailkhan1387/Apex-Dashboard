import { useEffect, useRef, useState } from "react"
import { ArrowRight, Check, Headphones, Pause, Phone, Play, RotateCcw } from "lucide-react"
import { SIGN_UP_URL } from "../lib/app"

const DEMO_AUDIO_SRC = "/audio/demo-call.mp3"

const HERO_POINTS = [
  "Answer patient calls",
  "Book from your real availability",
  "Confirm visits with email OTP",
] as const

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00"
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, "0")}`
}

export default function Hero() {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [hasStarted, setHasStarted] = useState(false)
  const [isEnded, setIsEnded] = useState(false)
  const [progress, setProgress] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState("")

  useEffect(() => {
    const audio = new Audio(DEMO_AUDIO_SRC)
    audio.preload = "metadata"
    audioRef.current = audio

    const onTimeUpdate = () => {
      const total = audio.duration || 0
      setCurrentTime(audio.currentTime)
      setDuration(total)
      setProgress(total > 0 ? (audio.currentTime / total) * 100 : 0)
    }
    const onLoaded = () => setDuration(audio.duration || 0)
    const onPlay = () => {
      setIsPlaying(true)
      setIsEnded(false)
      setError("")
    }
    const onPause = () => setIsPlaying(false)
    const onEnded = () => {
      setIsPlaying(false)
      setIsEnded(true)
      setProgress(100)
    }
    const onError = () => {
      setIsPlaying(false)
      setError("Unable to play the demo recording. Please try again.")
    }

    audio.addEventListener("timeupdate", onTimeUpdate)
    audio.addEventListener("loadedmetadata", onLoaded)
    audio.addEventListener("play", onPlay)
    audio.addEventListener("pause", onPause)
    audio.addEventListener("ended", onEnded)
    audio.addEventListener("error", onError)

    return () => {
      audio.pause()
      audio.removeEventListener("timeupdate", onTimeUpdate)
      audio.removeEventListener("loadedmetadata", onLoaded)
      audio.removeEventListener("play", onPlay)
      audio.removeEventListener("pause", onPause)
      audio.removeEventListener("ended", onEnded)
      audio.removeEventListener("error", onError)
      audioRef.current = null
    }
  }, [])

  async function playDemo() {
    const audio = audioRef.current
    if (!audio) return
    if (!audio.paused) {
      audio.pause()
      return
    }
    if (isEnded || audio.ended) {
      audio.currentTime = 0
      setIsEnded(false)
      setProgress(0)
    }
    setHasStarted(true)
    setError("")
    try {
      await audio.play()
    } catch {
      setError("Tap again to play the demo. Browsers may require a direct interaction.")
    }
  }

  function replayDemo() {
    const audio = audioRef.current
    if (!audio) return
    audio.pause()
    audio.currentTime = 0
    setIsEnded(false)
    setProgress(0)
    setCurrentTime(0)
    void audio.play().catch(() => {
      setError("Unable to replay the demo recording.")
    })
    setHasStarted(true)
  }

  const label = isPlaying
    ? "Pause demo"
    : isEnded
      ? "Replay demo"
      : hasStarted
        ? "Resume demo"
        : "Listen to AI Demo"

  const Icon = isPlaying ? Pause : isEnded ? RotateCcw : hasStarted ? Play : Headphones

  return (
    <>
      <section className="apex-hero" id="hero-banner">
        <div className="apex-hero-wash" aria-hidden="true" />
        <div className="container apex-hero-layout">
          <div className="apex-hero-copy">
            <p className="apex-hero-badge">
              <Phone size={14} strokeWidth={2.4} aria-hidden />
              AI Receptionist for clinics
            </p>
            <h1 className="apex-hero-title">
              AI phone receptionist for
              <span className="apex-hero-title-mark">modern clinics</span>
            </h1>
            <p className="apex-hero-desc">
              Answer patient calls, book from your real availability, and confirm visits with email
              OTP, all managed through your doctor portal.
            </p>
          </div>

          <div className="apex-hero-visual">
            <div className="apex-hero-blob" aria-hidden="true" />
            <div className="apex-hero-arch">
              <img
                src="/images/hero-doctor.webp"
                alt="Clinic doctor using ApexRCM AI receptionist tools"
                className="apex-hero-doctor"
                width={527}
                height={706}
                fetchPriority="high"
              />
            </div>
            <div className="apex-float-card apex-float-left">
              <span className="apex-float-icon" aria-hidden>
                <Phone size={16} strokeWidth={2.4} />
              </span>
              <div>
                <strong>Incoming patient call</strong>
                <span>AI receptionist answers</span>
              </div>
            </div>
            <div className="apex-float-card apex-float-right">
              <span className="apex-float-icon is-check" aria-hidden>
                <Check size={16} strokeWidth={3} />
              </span>
              <div>
                <strong>Visit confirmed</strong>
                <span>Verified with email OTP</span>
              </div>
            </div>
          </div>

          <div className="apex-hero-aside">
            <ul className="apex-hero-checks">
              {HERO_POINTS.map((point) => (
                <li key={point}>
                  <span className="apex-check">
                    <Check size={14} strokeWidth={3} aria-hidden />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
            <div className="apex-hero-actions">
              <a href={SIGN_UP_URL} className="apex-btn apex-btn-teal">
                Get started
                <ArrowRight size={18} aria-hidden />
              </a>
              <button
                type="button"
                className={`apex-btn apex-btn-outline${isPlaying ? " is-playing" : ""}`}
                onClick={() => void playDemo()}
                aria-pressed={isPlaying}
                aria-label={label}
              >
                <Icon size={18} aria-hidden />
                {label}
              </button>
              {hasStarted && !isEnded ? (
                <button
                  type="button"
                  className="apex-btn apex-btn-ghost"
                  onClick={replayDemo}
                  aria-label="Replay demo from the start"
                  title="Replay from start"
                >
                  <RotateCcw size={16} aria-hidden />
                </button>
              ) : null}
            </div>
            {hasStarted ? (
              <div className="apex-demo-player" aria-live="polite">
                <div
                  className="apex-demo-progress"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress)}
                >
                  <span style={{ width: `${progress}%` }} />
                </div>
                <div className="apex-demo-meta">
                  <span>{formatTime(currentTime)}</span>
                  <span>{duration ? formatTime(duration) : "0:00"}</span>
                </div>
              </div>
            ) : null}
            {error ? <p className="apex-demo-error">{error}</p> : null}
          </div>
        </div>
      </section>

      <section className="apex-laptop" id="hero-laptop">
        <div className="container apex-laptop-wrap">
          <img
            src="/images/apex-dashboard-overview.png?v=3"
            alt="ApexRCM doctor dashboard with appointments, trends, and insights"
            className="apex-laptop-img"
            id="hero-laptop-img"
            width={1024}
            height={631}
            decoding="async"
            fetchPriority="high"
          />
        </div>
      </section>
    </>
  )
}

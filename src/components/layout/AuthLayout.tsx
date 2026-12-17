import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

export function AuthLayout({
  title,
  children,
  footer,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  variant?: "default" | "signup" | "onboarding";
}) {
  return (
    <div className="auth-apex relative flex min-h-dvh w-full items-center justify-center overflow-hidden px-4 py-10 sm:px-8 sm:py-12 lg:px-12 lg:py-14">
      <div className="auth-apex-bg pointer-events-none absolute inset-0" aria-hidden />

      <div className="auth-apex-card relative z-10 grid w-full max-w-[920px] overflow-hidden rounded-[28px] bg-white lg:grid-cols-[1fr_1.05fr]">
        <aside className="relative hidden min-h-[520px] overflow-hidden lg:flex lg:flex-col lg:justify-between lg:px-10 lg:py-12 xl:px-12 xl:py-14">
          <div className="auth-apex-panel absolute inset-0" aria-hidden />

          <div className="relative z-10">
            <h2 className="auth-apex-headline max-w-[15ch] font-jakarta text-[clamp(1.85rem,2.4vw,2.35rem)] font-extrabold leading-[1.12] tracking-tight">
              Smart Healthcare Starts <span className="auth-apex-accent">Here</span>
            </h2>
            <p className="auth-apex-muted mt-4 max-w-[28ch] text-[14.5px] leading-relaxed">
              Empowering healthcare practices with intelligent solutions.
            </p>
          </div>

          <div className="auth-apex-muted relative z-10 flex items-center gap-2 text-[12px] font-medium">
            <span className="auth-apex-dot inline-block size-2 rounded-full" />
            ApexRCM Services
          </div>
        </aside>

        <section className="relative flex flex-col justify-center bg-white px-6 py-10 sm:px-9 sm:py-11 lg:px-10 lg:py-12 xl:px-12">
          <Link to="/" className="mb-7 inline-flex self-start transition-opacity hover:opacity-90">
            <img
              src="/images/apexrcm-logo.svg"
              alt="ApexRCM Services"
              className="h-9 w-auto sm:h-10"
              draggable={false}
            />
          </Link>

          <h1 className="auth-apex-title font-jakarta font-bold tracking-tight text-balance">
            {title}
          </h1>

          <div className="mt-5">{children}</div>

          {footer ? <div className="auth-apex-muted mt-6 text-center text-[13px]">{footer}</div> : null}
        </section>
      </div>
    </div>
  );
}

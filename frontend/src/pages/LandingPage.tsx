import {
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Code2,
  DoorOpen,
  KeyRound,
  MapPin,
  Terminal,
  TriangleAlert,
  UsersRound,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { buttonStyles } from "@/components/ui/button";

const EVENT_START = Date.UTC(2026, 11, 12, 12, 30); // Dec 12, 2026 at 18:00 IST
const LANGUAGES = ["Python", "JavaScript", "C++", "Java"];

function useEventCountdown() {
  const [remaining, setRemaining] = useState(() => Math.max(0, EVENT_START - Date.now()));

  useEffect(() => {
    const update = () => setRemaining(Math.max(0, EVENT_START - Date.now()));
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const totalSeconds = Math.floor(remaining / 1000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds };
}

const steps = [
  {
    number: "01",
    title: "Open Room",
    description: "Enter Stack, Array, Graph, Debug, or Cipher vaults. Opening a room starts a strict 15-minute local timer.",
    Icon: DoorOpen,
    color: "text-accent",
  },
  {
    number: "02",
    title: "Pass Hidden Tests",
    description: "Write and run your solution in the browser IDE. Clear every edge case within 10 minutes to claim a speed bonus.",
    Icon: Code2,
    color: "text-indigo",
  },
  {
    number: "03",
    title: "Collect Vault Fragments",
    description: "Each solved room reveals one reboot-code fragment. Combine all five to unlock the System Vault and stop the clock.",
    Icon: KeyRound,
    color: "text-success",
  },
];

const scoring = [
  { title: "Room Solve", note: "Per room cleared (5 rooms)", points: "+100 pts", Icon: CheckCircle2, color: "text-accent" },
  { title: "Speed Bonus", note: "Solved under 10 minutes", points: "+30 pts", Icon: Zap, color: "text-warn" },
  { title: "Hint Penalty", note: "Per unlocked clue", points: "−15 pts", Icon: TriangleAlert, color: "text-danger" },
  { title: "Escape Bonus", note: "All 5 fragments assembled", points: "+150 pts", Icon: BadgeCheck, color: "text-success" },
];

export function LandingPage() {
  const countdown = useEventCountdown();

  return (
    <div className="relative isolate">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="vault-dot-grid absolute inset-0 opacity-80" />
        <div className="vault-orb-one absolute -left-32 -top-40 h-[38rem] w-[38rem] rounded-full blur-[130px]" />
        <div className="vault-orb-two absolute -bottom-48 -right-32 h-[42rem] w-[42rem] rounded-full blur-[140px]" />
        <div className="vault-scanline absolute inset-x-0 top-0 h-28" />
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-[1200px] flex-col gap-12 py-10 md:gap-16 md:py-16">
        <section aria-labelledby="hero-heading" className="flex flex-col items-center gap-6 text-center">
          <span role="status" className="inline-flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-3.5 py-1.5 font-mono text-[11px] tracking-wide text-success">
            <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
            90-MIN VAULT // REGISTRATION OPEN
          </span>

          <div className="flex max-w-4xl flex-col items-center gap-4">
            <h1 id="hero-heading" className="text-balance text-4xl font-bold leading-[1.05] sm:text-5xl md:text-6xl">
              Break Five Locks.<br className="hidden sm:block" /> <span className="text-gradient">Escape the Compiler.</span>
            </h1>
            <p className="max-w-2xl text-pretty text-base leading-7 text-muted sm:text-lg">
              Race through five timed algorithmic rooms, pass hidden test suites, and assemble the final reboot code before the 90-minute clock hits zero.
            </p>
          </div>

          <div className="flex flex-col items-center gap-4 rounded-xl border border-line bg-surface/90 px-5 py-4 shadow-[0_20px_70px_-45px_rgba(139,92,246,0.6)] sm:flex-row sm:gap-6 sm:px-6">
            <div className="flex items-center gap-2 text-muted">
              <Clock3 size={18} className="text-warn" aria-hidden="true" />
              <span className="font-mono text-[11px] uppercase tracking-wider sm:text-xs">Countdown to Event Start</span>
            </div>
            <div className="hidden h-7 w-px bg-line sm:block" aria-hidden="true" />
            <div
              aria-label={`${countdown.days} days, ${countdown.hours} hours, ${countdown.minutes} minutes, ${countdown.seconds} seconds`}
              className="timer-digits flex items-center gap-1 font-mono text-2xl font-bold tracking-tight text-ink sm:text-3xl"
            >
              <span>{String(countdown.days).padStart(2, "0")}d</span><span className="text-faint">:</span>
              <span>{String(countdown.hours).padStart(2, "0")}h</span><span className="text-faint">:</span>
              <span>{String(countdown.minutes).padStart(2, "0")}m</span><span className="text-faint">:</span>
              <span className="text-warn">{String(countdown.seconds).padStart(2, "0")}s</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link to="/login" className={buttonStyles("primary", "lg", "shadow-[0_0_24px_rgba(139,92,246,0.35)] hover:shadow-[0_0_32px_rgba(139,92,246,0.5)]")}>
              <Terminal size={17} aria-hidden="true" /> Create Team
            </Link>
            <Link to="/login" className={buttonStyles("secondary", "lg")}>
              Sign In
            </Link>
          </div>
        </section>

        <section aria-label="Event details" className="rounded-xl border border-line bg-surface/90 p-5 md:p-6">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:items-center lg:gap-6">
            <div className="flex items-start gap-3 lg:border-r lg:border-line lg:pr-5">
              <CalendarDays size={20} className="mt-0.5 shrink-0 text-lavender" aria-hidden="true" />
              <div><p className="mono-label">Event Date</p><p className="mt-1 text-sm tabular-nums text-ink">Dec 12, 2026 · 18:00 IST</p></div>
            </div>
            <div className="flex items-start gap-3 lg:border-r lg:border-line lg:pr-5">
              <MapPin size={20} className="mt-0.5 shrink-0 text-lavender" aria-hidden="true" />
              <div><p className="mono-label">Venue</p><p className="mt-1 text-sm text-ink">CS Block Lab 04 &amp; Online</p></div>
            </div>
            <div className="flex items-start gap-3 lg:border-r lg:border-line lg:pr-5">
              <UsersRound size={20} className="mt-0.5 shrink-0 text-lavender" aria-hidden="true" />
              <div><p className="mono-label">Team Size</p><p className="mt-1 text-sm tabular-nums text-ink">1–4 players</p></div>
            </div>
            <div>
              <p className="mono-label">Supported Languages</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {LANGUAGES.map((language) => <span key={language} className="rounded-full border border-line bg-elevated px-2.5 py-0.5 font-mono text-[11px] text-lavender">{language}</span>)}
              </div>
            </div>
          </div>
        </section>

        <section id="how-it-works" aria-labelledby="how-heading" className="grid gap-8 lg:grid-cols-12 lg:gap-6">
          <div className="flex flex-col gap-4 lg:col-span-7">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-lavender">Protocol // 05 Rooms</p>
              <h2 id="how-heading" className="mt-1 text-3xl font-bold sm:text-4xl">How It Works</h2>
            </div>
            <div className="grid flex-1 gap-3">
              {steps.map(({ number, title, description, Icon, color }) => (
                <article key={number} className="flex items-start gap-4 rounded-xl border border-line bg-surface p-5 sm:p-6">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-line bg-elevated">
                    <Icon size={20} className={color} aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] tracking-wide text-lavender">STEP {number}</p>
                    <h3 className="mt-1 text-lg font-semibold">{title}</h3>
                    <p className="mt-1 text-sm leading-6 text-muted">{description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-4 lg:col-span-5">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-lavender">Telemetry // Points</p>
              <h2 className="mt-1 text-3xl font-bold sm:text-4xl">Scoring Grid</h2>
            </div>
            <article className="flex flex-1 flex-col justify-between gap-6 rounded-xl border border-line bg-surface p-5 sm:p-6">
              <div>
                <header className="flex items-center justify-between gap-3 border-b border-line pb-3">
                  <h3 className="text-lg font-semibold">Point Breakdown</h3>
                  <span className="rounded-full border border-success/30 bg-success/10 px-2.5 py-1 font-mono text-[10px] text-success">MAX 800 PTS</span>
                </header>
                <ul className="mt-4 flex flex-col gap-3">
                  {scoring.map(({ title, note, points, Icon, color }) => (
                    <li key={title} className={`flex items-center justify-between gap-3 rounded-lg border ${title === "Escape Bonus" ? "border-success/30" : "border-line"} bg-bg px-3 py-3`}>
                      <div className="flex min-w-0 items-center gap-3">
                        <Icon size={19} className={`shrink-0 ${color}`} aria-hidden="true" />
                        <div className="min-w-0"><p className="font-display text-sm font-semibold text-ink">{title}</p><p className="text-xs text-faint">{note}</p></div>
                      </div>
                      <span className={`shrink-0 font-mono text-sm tabular-nums ${color}`}>{points}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 font-mono text-[10px] text-faint">
                <span>Tie-breaker: fastest total escape time</span><span className="text-lavender">90:00 CAP</span>
              </footer>
            </article>
          </div>
        </section>
      </div>
    </div>
  );
}

import { useState, type FormEvent } from "react";
import { ArrowRight, Check, Copy, KeyRound, Users } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardHint, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";

const REGISTERED_TEAM_CODE_KEY = "etc.registeredTeamCode";
type FormErrors = Record<string, string>;

export function LoginPage() {
  const location = useLocation();
  const locationState = location.state as
    | { from?: string; sessionEnded?: boolean }
    | null;
  const [mode, setMode] = useState<"register" | "login">(() =>
    locationState?.sessionEnded || localStorage.getItem(REGISTERED_TEAM_CODE_KEY)
      ? "login"
      : "register",
  );
  const [teamCode, setTeamCode] = useState(
    () => localStorage.getItem(REGISTERED_TEAM_CODE_KEY) ?? "",
  );
  const [joinCode, setJoinCode] = useState("");
  const [teamName, setTeamName] = useState("");
  const [teamPin, setTeamPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [confirmationCode, setConfirmationCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState("");
  const [playerCount, setPlayerCount] = useState<number>(2);
  const [players, setPlayers] = useState<string[]>(["", ""]);
  const [submitting, setSubmitting] = useState(false);
  const { signInTeam } = useAuth();
  const navigate = useNavigate();

  function changeMode(nextMode: "register" | "login") {
    setMode(nextMode);
    setErrors({});
    setFormError("");
  }

  function handleCountChange(count: number) {
    setPlayerCount(count);
    setPlayers((prev) => {
      const next = [...prev];
      if (count > next.length) {
        while (next.length < count) next.push("");
      } else {
        next.length = count;
      }
      return next;
    });
  }

  function handlePlayerNameChange(index: number, name: string) {
    setPlayers((prev) => {
      const next = [...prev];
      next[index] = name;
      return next;
    });
  }

  function validationErrors(): FormErrors {
    const next: FormErrors = {};
    if (mode === "register") {
      if (!joinCode.trim()) next.join_code = "Enter the event join code.";
      if (teamName.trim().length < 2 || teamName.trim().length > 40) {
        next.team_name = "Team name must be 2 to 40 characters.";
      }
      if (!/^\d{6}$/.test(teamPin)) next.pin = "Enter a 6-digit PIN.";
      if (teamPin !== confirmPin) next.confirm_pin = "PINs do not match.";
      players.slice(0, playerCount).forEach((name, index) => {
        if (!name.trim()) next[`members.${index}`] = "Enter this member's name.";
      });
    } else {
      if (!teamCode.trim()) next.team_code = "Enter your team code.";
      if (!/^\d{6}$/.test(teamPin)) next.pin = "Enter your 6-digit PIN.";
    }
    return next;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setFormError("");
    const localErrors = validationErrors();
    if (Object.keys(localErrors).length) {
      setErrors(localErrors);
      return;
    }
    setSubmitting(true);

    const cleanMembers = players.slice(0, playerCount).map((player) => player.trim());

    try {
      if (mode === "register") {
        const registration = await api.register({
          join_code: joinCode.trim(),
          team_name: teamName.trim(),
          pin: teamPin,
          members: cleanMembers,
        });
        localStorage.setItem(REGISTERED_TEAM_CODE_KEY, registration.team_code);
        setTeamCode(registration.team_code);
        setConfirmationCode(registration.team_code);
        setCopied(false);
        setTeamPin("");
        setConfirmPin("");
        setMode("login");
      } else {
        await signInTeam({
          team_code: teamCode.trim().toUpperCase(),
          pin: teamPin,
        });
        const destination = locationState?.from ?? "/play";
        navigate(destination, { replace: true });
      }
    } catch (error) {
      if (error instanceof ApiError) {
        const field = error.field
          ? normalizeErrorField(error.field)
          : mode === "login" && error.code === "invalid_credentials"
            ? "pin"
            : null;
        if (field) setErrors({ [field]: error.message });
        else setFormError(error.message);
      } else {
        setFormError("Unable to connect right now. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function copyTeamCode() {
    try {
      await navigator.clipboard.writeText(confirmationCode);
      setCopied(true);
    } catch {
      setFormError("Could not copy automatically. Select and copy the team code above.");
    }
  }

  return (
    <section className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-lg items-center py-10">
      <Card className="w-full p-6 sm:p-8">
        <div className="mb-6 flex items-center justify-between">
          <div className="grid h-11 w-11 place-items-center rounded-xl border border-accent/30 bg-accent/10 text-accent">
            <KeyRound size={20} />
          </div>
          <div className="flex rounded-lg border border-line bg-inset p-1">
            {(["register", "login"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => changeMode(tab)}
                className={cn(
                  "rounded-md px-3 py-1 font-mono text-xs font-semibold transition-all",
                  mode === tab
                    ? "bg-accent text-accent-ink shadow-sm"
                    : "text-muted hover:text-ink",
                )}
              >
                {tab === "register" ? "Create team" : "Sign in"}
              </button>
            ))}
          </div>
        </div>

        <CardTitle className="text-2xl">
          {mode === "register" ? "Create your team" : "Team sign in"}
        </CardTitle>
        <CardHint>
          {mode === "register"
            ? "Register your team with the event join code and choose a 6-digit PIN."
            : "Sign in with the Team Code and PIN you registered."}
        </CardHint>

        {locationState?.sessionEnded && (
          <p role="alert" className="mt-4 rounded-lg border border-warn/30 bg-warn/10 p-3 text-sm text-warn">
            Your session ended, please sign in again.
          </p>
        )}

        {confirmationCode && (
          <div className="mt-5 rounded-xl border border-success/30 bg-success/10 p-4" role="status">
            <h2 className="font-semibold text-success">Team created</h2>
            <p className="mt-1 text-sm text-muted">Save this server-generated Team Code to sign in later.</p>
            <div className="mt-3 flex items-center gap-2">
              <code className="min-w-0 flex-1 select-all rounded-lg border border-line bg-inset px-3 py-2 text-center font-mono text-xl font-bold tracking-[0.2em] text-ink">
                {confirmationCode}
              </code>
              <Button type="button" variant="secondary" onClick={copyTeamCode}>
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            <Button
              type="button"
              variant="ghost"
              className="mt-2 w-full"
              onClick={() => setConfirmationCode("")}
            >
              Continue to sign in
            </Button>
          </div>
        )}

        <form className="mt-7 space-y-5" onSubmit={submit} noValidate>
          {mode === "register" ? (
            <>
              <Field label="Event Join Code" htmlFor="join-code" error={errors.join_code}>
                <Input
                  id="join-code"
                  value={joinCode}
                  onChange={(event) => setJoinCode(event.target.value)}
                  placeholder="Provided by the organizer"
                  autoComplete="off"
                  aria-invalid={Boolean(errors.join_code)}
                />
              </Field>

              <Field label="Team Name" htmlFor="team-name" error={errors.team_name}>
                <Input
                  id="team-name"
                  value={teamName}
                  onChange={(event) => setTeamName(event.target.value)}
                  placeholder="Your team name"
                  autoComplete="organization"
                  minLength={2}
                  maxLength={40}
                  aria-invalid={Boolean(errors.team_name)}
                />
              </Field>

              <div className="space-y-2 rounded-xl border border-line bg-inset/50 p-4">
                <div className="flex items-center justify-between">
                  <label className="mono-label flex items-center gap-1.5 text-xs font-semibold text-ink">
                    <Users size={14} className="text-accent" /> MEMBER NAMES
                  </label>
                  <span className="font-mono text-xs text-muted">1–4 members</span>
                </div>
                <div className="grid grid-cols-4 gap-2 pt-1">
                  {[1, 2, 3, 4].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => handleCountChange(num)}
                      aria-pressed={playerCount === num}
                      className={cn(
                        "rounded-lg border py-2 font-mono text-xs font-bold transition-all",
                        playerCount === num
                          ? "border-accent bg-accent/20 text-accent ring-1 ring-accent/30"
                          : "border-line bg-surface text-muted hover:border-line-dim hover:text-ink",
                      )}
                    >
                      {num}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 gap-3 border-t border-line/60 pt-3 sm:grid-cols-2">
                  {Array.from({ length: playerCount }).map((_, index) => (
                    <Field
                      key={index}
                      label={`Member ${index + 1}`}
                      htmlFor={`player-${index + 1}`}
                      error={errors[`members.${index}`]}
                    >
                      <Input
                        id={`player-${index + 1}`}
                        placeholder={`Member ${index + 1} name`}
                        value={players[index] || ""}
                        onChange={(event) => handlePlayerNameChange(index, event.target.value)}
                        maxLength={40}
                        autoComplete="off"
                        aria-invalid={Boolean(errors[`members.${index}`])}
                      />
                    </Field>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="6-digit numeric PIN" htmlFor="team-pin" error={errors.pin}>
                  <Input
                    id="team-pin"
                    type="password"
                    value={teamPin}
                    onChange={(event) => setTeamPin(event.target.value)}
                    placeholder="6 digits"
                    autoComplete="new-password"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    aria-invalid={Boolean(errors.pin)}
                  />
                </Field>
                <Field label="Confirm PIN" htmlFor="confirm-pin" error={errors.confirm_pin}>
                  <Input
                    id="confirm-pin"
                    type="password"
                    value={confirmPin}
                    onChange={(event) => setConfirmPin(event.target.value)}
                    placeholder="Re-enter PIN"
                    autoComplete="new-password"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    aria-invalid={Boolean(errors.confirm_pin)}
                  />
                </Field>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <Field label="Team Code" htmlFor="login-code" error={errors.team_code}>
                <Input
                  id="login-code"
                  value={teamCode}
                  onChange={(event) => setTeamCode(event.target.value)}
                  placeholder="Enter your Team Code"
                  maxLength={32}
                  autoComplete="off"
                  aria-invalid={Boolean(errors.team_code)}
                />
              </Field>
              <Field label="6-digit PIN" htmlFor="login-pin" error={errors.pin}>
                <Input
                  id="login-pin"
                  type="password"
                  value={teamPin}
                  onChange={(event) => setTeamPin(event.target.value)}
                  placeholder="6 digits"
                  autoComplete="current-password"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  aria-invalid={Boolean(errors.pin)}
                />
              </Field>
            </div>
          )}

          {formError && <p role="alert" className="text-sm text-danger">{formError}</p>}

          <Button className="mt-3 w-full" size="lg" type="submit" disabled={submitting}>
            {submitting ? "Connecting…" : mode === "register" ? "Create team" : "Sign in"}
            <ArrowRight size={17} />
          </Button>
        </form>
      </Card>
    </section>
  );
}

function normalizeErrorField(field: string): string | null {
  if (field === "join_code" || field.endsWith("join_code")) return "join_code";
  if (field === "team_name" || field.endsWith("team_name")) return "team_name";
  if (field === "team_code" || field.endsWith("team_code")) return "team_code";
  if (field === "pin" || field.endsWith("pin")) return "pin";
  const memberIndex = field.match(/members(?:\.(\d+)|\[(\d+)\])/);
  if (memberIndex) return `members.${memberIndex[1] ?? memberIndex[2]}`;
  return null;
}

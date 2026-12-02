import { useState, type FormEvent } from "react";
import { ArrowRight, KeyRound, Lock, Sparkles, Terminal } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/input";

export interface FinalLockProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (code: string, word: string) => Promise<boolean>;
  isSubmitting: boolean;
  escaped: boolean;
  error?: string | null;
}

export function FinalLock({ open, onClose, onSubmit, isSubmitting, escaped, error }: FinalLockProps) {
  const [digits, setDigits] = useState(["", "", "", ""]);
  const [word, setWord] = useState("");
  const [validationError, setValidationError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = digits.join("");
    if (code.length !== 4 || !word.trim()) {
      setValidationError("Enter all four digits and the decoded word.");
      return;
    }
    setValidationError("");
    const success = await onSubmit(code, word.trim());
    if (success) {
      toast.success("System rebooted! Your team has escaped (+50 pts)!");
    }
  }

  return (
    <Dialog open={open} onClose={onClose}>
      <DialogContent onClose={onClose}>
        <DialogHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl border border-accent/30 bg-accent/10 text-accent">
            {escaped ? <Sparkles size={20} /> : <KeyRound size={20} />}
          </div>
          <DialogTitle>{escaped ? "System Rebooted!" : "Master Terminal: Final Reboot"}</DialogTitle>
          <DialogDescription>
            {escaped
              ? "Your team entered the correct passcode and escaped the compiler. Check the leaderboard for your official standing!"
              : "Combine the four digit pieces and the decoded word to reboot the system."}
          </DialogDescription>
        </DialogHeader>

        {escaped ? (
          <div className="mt-4 rounded-xl border border-success/30 bg-success/10 p-5 text-center">
            <Sparkles size={36} className="mx-auto mb-2 text-success" />
            <h4 className="font-display text-lg font-semibold text-success">ESCAPE SUCCESSFUL</h4>
            <p className="mt-1 text-xs text-muted">+50 Escape Bonus Awarded. Time locked.</p>
            <Button className="mt-5 w-full" variant="primary" onClick={onClose}>
              Return to Dashboard
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <Field label="Four-digit passcode" htmlFor="final-code-1" hint="Enter each digit">
              <div className="grid grid-cols-4 gap-2">
                {digits.map((digit, index) => (
                  <Input
                    key={index}
                    id={`final-code-${index + 1}`}
                    aria-label={`Passcode digit ${index + 1}`}
                    inputMode="numeric"
                    pattern="[0-9]"
                    maxLength={1}
                    value={digit}
                    onChange={(event) => {
                      const value = event.target.value.replace(/\D/g, "").slice(-1);
                      setDigits((current) => current.map((part, i) => i === index ? value : part));
                      setValidationError("");
                      if (value && index < 3) document.getElementById(`final-code-${index + 2}`)?.focus();
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Backspace" && !digit && index > 0) {
                        document.getElementById(`final-code-${index}`)?.focus();
                      }
                    }}
                    className="h-14 px-1 text-center font-mono text-2xl font-bold tracking-widest"
                    autoComplete="off"
                    required
                  />
                ))}
              </div>
            </Field>

            <Field label="Decoded word" htmlFor="final-word">
              <Input
                id="final-word"
                placeholder="the decoded word"
                value={word}
                onChange={(event) => { setWord(event.target.value.toUpperCase()); setValidationError(""); }}
                className="h-14 w-full font-mono text-lg tracking-widest uppercase"
                autoComplete="off"
                required
              />
            </Field>
            {(error || validationError) && <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger">{error || validationError}</p>}
            {error && <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger">{error}</p>}

            <div className="flex items-center justify-between rounded-lg border border-line bg-inset p-3 font-mono text-xs text-muted">
              <span className="flex items-center gap-1.5 text-accent"><Terminal size={14} /> REWARD:</span>
              <span>+50 PTS &amp; FINISH CLOCK</span>
            </div>

            <Button type="submit" variant="primary" size="lg" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? "Authorizing reboot…" : <><Lock size={15} /> Execute Reboot Sequence <ArrowRight size={16} /></>}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

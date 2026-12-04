import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, KeyRound, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

export interface RoomClearCelebrationProps {
  open: boolean;
  roomNumber: number;
  shard: string | null;
  speedBonus: boolean;
  onEnterNext: () => void;
  onStay: () => void;
  onOpenFinalVault: () => void;
  onReviewSolution: () => void;
}

const milestones = [
  ["CHAMBER 01 BREACHED", "1/5 — First Seal Broken!"],
  ["CHAMBER 02 BREACHED", "2/5 — Sharp Escape Artists!"],
  ["CHAMBER 03 BREACHED", "3/5 — Deep Inside the Core!"],
  ["CHAMBER 04 BREACHED", "4/5 — Final Door Ahead!"],
  ["ALL CHAMBERS BREACHED", "5/5 — YOU ARE LEGENDARY!"],
] as const;

const burst = Array.from({ length: 18 }, (_, index) => {
  const angle = (Math.PI * 2 * index) / 18;
  const radius = 80 + (index % 3) * 22;
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
    color: ["#8b5cf6", "#6366f1", "#c4b5fd", "#34d399", "#fbbf24"][index % 5],
  };
});

export function RoomClearCelebration({
  open,
  roomNumber,
  shard,
  speedBonus,
  onEnterNext,
  onStay,
  onOpenFinalVault,
  onReviewSolution,
}: RoomClearCelebrationProps) {
  const reducedMotion = useReducedMotion();
  const finalRoom = roomNumber >= 5;
  const [title, subtitle] = milestones[Math.min(4, Math.max(0, roomNumber - 1))];

  return (
    <Dialog open={open} onClose={onStay}>
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="room-clear-title"
            className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-accent/50 bg-[radial-gradient(ellipse_at_top,rgba(139,92,246,0.18),transparent_55%),#121024] p-6 text-center shadow-[0_0_60px_-18px_rgba(139,92,246,0.75)] sm:p-8"
            initial={reducedMotion ? false : { opacity: 0, scale: 0.88, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
          >
            <div aria-hidden="true" className="pointer-events-none absolute inset-2 rounded-xl border border-violet/20" />
            {!reducedMotion && (
              <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[42%]">
                {burst.map((piece, index) => (
                  <motion.i
                    key={index}
                    className="absolute block rounded-sm"
                    style={{ width: index % 4 === 0 ? 7 : 5, height: index % 4 === 0 ? 7 : 10, backgroundColor: piece.color }}
                    initial={{ x: 0, y: 0, opacity: 0, rotate: 0 }}
                    animate={{ x: piece.x, y: piece.y, opacity: [0, 1, 0], rotate: 180 + index * 24 }}
                    transition={{ duration: 0.85, delay: 0.08 + index * 0.012, ease: "easeOut" }}
                  />
                ))}
              </div>
            )}

            <div className="relative mx-auto grid h-12 w-12 place-items-center rounded-xl border border-accent/40 bg-accent/10 text-lavender shadow-[0_0_24px_-8px_rgba(139,92,246,0.75)]">
              <Sparkles size={22} aria-hidden="true" />
            </div>
            <p className="relative mt-4 font-mono text-[10px] tracking-[0.22em] text-lavender">{title}</p>
            <h2 id="room-clear-title" className="relative mt-2 font-display text-2xl font-bold text-ink sm:text-3xl">{subtitle}</h2>

            <div className="relative mx-auto mt-6 flex max-w-xs items-center justify-between rounded-xl border border-accent/30 bg-black/20 px-4 py-3 text-left">
              <span className="flex items-center gap-2 font-mono text-xs text-muted"><KeyRound size={14} className="text-accent" /> EXTRACTED SHARD</span>
              <strong className="font-mono text-xl tracking-widest text-lavender">{shard ?? "?"}</strong>
            </div>

            <div className="relative mt-4 flex flex-wrap justify-center gap-2">
              <span className="rounded-full border border-success/30 bg-success/10 px-3 py-1.5 font-mono text-xs font-bold text-success">+100 Base</span>
              {speedBonus && <span className="rounded-full border border-warn/30 bg-warn/10 px-3 py-1.5 font-mono text-xs font-bold text-warn">+30 Speed Bonus</span>}
            </div>

            <div className="relative mt-7 flex flex-col justify-center gap-2 sm:flex-row">
              {finalRoom ? (
                <>
                  <Button variant="primary" onClick={onOpenFinalVault}>
                    Open Final Vault <ArrowRight size={15} />
                  </Button>
                  <Button variant="secondary" onClick={onReviewSolution}>Review Solution</Button>
                </>
              ) : (
                <>
                  <Button variant="primary" onClick={onEnterNext}>
                    Enter Room 0{roomNumber + 1} <ArrowRight size={15} />
                  </Button>
                  <Button variant="secondary" onClick={onStay}>Stay in Room</Button>
                </>
              )}
            </div>
          </motion.section>
    </Dialog>
  );
}

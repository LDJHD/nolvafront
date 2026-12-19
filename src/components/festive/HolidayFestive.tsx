"use client";

import { usePathname } from "next/navigation";
import { isAppRoute } from "@/lib/appRoutes";
import { useEffect, useRef, useState } from "react";

/**
 * HolidayFestive
 * --------------
 * Festive Christmas / New Year overlay + small bell sound.
 *
 * HOW TO DISABLE AFTER THE HOLIDAYS:
 * 1) In `front/src/app/globals.css`, comment the block marked
 *    "HOLIDAY FESTIVE (NOEL / NOUVEL AN) - START/END".
 *    -> This disables BOTH the visuals and the sound (the component
 *       checks the --holiday-enabled CSS variable).
 * 2) (Optional) Remove the <HolidayFestive /> line from layout.tsx.
 */
export default function HolidayFestive() {
  // Décor réservé au site public : absent de l'application de gestion
  return isAppRoute(usePathname()) ? null : <Festive />;
}

function Festive() {
  const [enabled, setEnabled] = useState(false);

  const playRef = useRef<(() => Promise<boolean>) | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const playedRef = useRef(false);

  useEffect(() => {
    // Only enable when the holiday CSS block is active.
    const flag = getComputedStyle(document.documentElement)
      .getPropertyValue("--holiday-enabled")
      .trim();
    if (flag !== "1") return;
    setEnabled(true);

    // Play a short festive bell melody once per session.
    const KEY = "holiday-bells-played-v5";
    const alreadyPlayed = Boolean(sessionStorage.getItem(KEY));

    const removeListeners = () => {
      window.removeEventListener("pointerdown", onInteract);
      window.removeEventListener("keydown", onInteract);
      window.removeEventListener("touchstart", onInteract);
    };

    const playBellMelody = async (force = false): Promise<boolean> => {
      if (playedRef.current && !force) return true;

      try {
        const AudioCtx =
          window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return false;

        if (!ctxRef.current || ctxRef.current.state === "closed") {
          ctxRef.current = new AudioCtx();
        }
        const ctx = ctxRef.current;

        if (ctx.state === "suspended") {
          try {
            await ctx.resume();
          } catch {
            return false;
          }
        }
        if (ctx.state !== "running") return false;

        const master = ctx.createGain();
        master.connect(ctx.destination);
        const now = ctx.currentTime + 0.05;
        master.gain.setValueAtTime(0.0001, now);
        master.gain.exponentialRampToValueAtTime(0.55, now + 0.08);
        master.gain.setValueAtTime(0.55, now + 4.2);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 5.0);

        const playBell = (freq: number, time: number, dur: number, vol = 1) => {
          // Bell timbre: fundamental + inharmonic partials (sleigh/christmas bell feel)
          const partials = [
            { r: 1, g: 0.55, d: 1.0 },
            { r: 2.0, g: 0.18, d: 0.7 },
            { r: 2.76, g: 0.12, d: 0.45 },
            { r: 4.07, g: 0.07, d: 0.3 },
            { r: 5.4, g: 0.04, d: 0.22 },
          ];
          partials.forEach((p) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = "sine";
            osc.frequency.value = freq * p.r;
            const peak = Math.max(0.0002, p.g * vol);
            const end = time + dur * p.d;
            g.gain.setValueAtTime(0.0001, time);
            g.gain.exponentialRampToValueAtTime(peak, time + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0001, end);
            osc.connect(g);
            g.connect(master);
            osc.start(time);
            osc.stop(end + 0.02);
          });

          // Small sparkle/noise click for bell attack
          const nBuf = ctx.createBuffer(
            1,
            Math.floor(ctx.sampleRate * 0.03),
            ctx.sampleRate
          );
          const nd = nBuf.getChannelData(0);
          for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
          const src = ctx.createBufferSource();
          src.buffer = nBuf;
          const bp = ctx.createBiquadFilter();
          bp.type = "bandpass";
          bp.frequency.value = Math.min(6000, freq * 4);
          bp.Q.value = 1.5;
          const ng = ctx.createGain();
          ng.gain.setValueAtTime(0.0001, time);
          ng.gain.exponentialRampToValueAtTime(0.06 * vol, time + 0.003);
          ng.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
          src.connect(bp);
          bp.connect(ng);
          ng.connect(master);
          src.start(time);
          src.stop(time + 0.06);
        };

        // "We Wish You a Merry Christmas" (opening phrase) - public domain melody.
        // Notes: D5 G5 G5 A5 G5 F#5 E5 E5  E5 A5 A5 B5 A5 G5 F#5 D5
        const N = {
          D5: 587.33,
          E5: 659.25,
          Fs5: 739.99,
          G5: 783.99,
          A5: 880.0,
          B5: 987.77,
        };

        const melody: Array<{ f: number; t: number; d: number; v?: number }> = [
          { f: N.D5, t: 0.0, d: 0.45, v: 0.9 },
          { f: N.G5, t: 0.28, d: 0.5, v: 1.0 },
          { f: N.G5, t: 0.56, d: 0.28, v: 0.9 },
          { f: N.A5, t: 0.78, d: 0.28, v: 0.95 },
          { f: N.G5, t: 1.0, d: 0.28, v: 0.9 },
          { f: N.Fs5, t: 1.22, d: 0.28, v: 0.9 },
          { f: N.E5, t: 1.44, d: 0.5, v: 0.95 },
          { f: N.E5, t: 1.72, d: 0.45, v: 0.9 },

          { f: N.E5, t: 2.05, d: 0.5, v: 0.9 },
          { f: N.A5, t: 2.33, d: 0.5, v: 1.0 },
          { f: N.A5, t: 2.61, d: 0.28, v: 0.9 },
          { f: N.B5, t: 2.83, d: 0.28, v: 0.95 },
          { f: N.A5, t: 3.05, d: 0.28, v: 0.9 },
          { f: N.G5, t: 3.27, d: 0.28, v: 0.9 },
          { f: N.Fs5, t: 3.49, d: 0.5, v: 0.95 },
          { f: N.D5, t: 3.77, d: 0.7, v: 1.0 },
        ];

        melody.forEach((note) => {
          playBell(note.f, now + note.t, note.d, note.v ?? 1);
        });

        playedRef.current = true;
        sessionStorage.setItem(KEY, "1");
        removeListeners();

        window.setTimeout(() => {
          if (ctxRef.current === ctx) ctxRef.current = null;
          ctx.close().catch(() => {});
        }, 5500);

        return true;
      } catch {
        // Ignore - sound is decorative only.
        return false;
      }
    };

    const onInteract = () => {
      void playBellMelody();
    };

    playRef.current = () => playBellMelody(true);

    // Try on load, and also retry on first interaction (autoplay policies).
    // Listeners are attached immediately so an early click is not missed.
    if (!alreadyPlayed) {
      window.addEventListener("pointerdown", onInteract, { passive: true });
      window.addEventListener("keydown", onInteract);
      window.addEventListener("touchstart", onInteract, { passive: true });
    }

    let timer: number | undefined;
    if (!alreadyPlayed) {
      timer = window.setTimeout(() => {
        void playBellMelody();
      }, 900);
    }

    return () => {
      if (timer) window.clearTimeout(timer);
      removeListeners();
      playRef.current = null;
      if (ctxRef.current && ctxRef.current.state !== "closed") {
        ctxRef.current.close().catch(() => {});
      }
      ctxRef.current = null;
    };
  }, []);

  if (!enabled) return null;

  // Decorative snowflakes (visual only). Kept lightweight.
  const flakes = Array.from({ length: 18 }, (_, i) => i);

  return (
    <>
      <div className="holiday-festive-root" aria-hidden="true">
        <div className="holiday-snow" aria-hidden="true">
          {flakes.map((i) => (
            <span key={i} className={`holiday-flake f${i + 1}`}>
              ❄
            </span>
          ))}
        </div>
        <div className="holiday-greeting" aria-hidden="true">
          <span className="holiday-greeting-inner">
            <span className="holiday-greeting-icon">🎄</span>
            <span className="holiday-greeting-text">Joyeuses Fêtes</span>
            <span className="holiday-greeting-icon">✨</span>
          </span>
        </div>
      </div>

    </>
  );
}

"use client";

import { useEffect, useState } from "react";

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
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    // Only enable when the holiday CSS block is active.
    const flag = getComputedStyle(document.documentElement)
      .getPropertyValue("--holiday-enabled")
      .trim();
    if (flag !== "1") return;
    setEnabled(true);

    // Play a short, gentle bell sound once per session.
    const KEY = "holiday-bells-played-v1";
    if (sessionStorage.getItem(KEY)) return;

    let played = false;
    let ctxRef: AudioContext | null = null;

    const doPlay = async () => {
      if (played) return;
      try {
        const AudioCtx =
          window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;

        if (!ctxRef) ctxRef = new AudioCtx();
        const ctx = ctxRef;
        if (ctx.state === "suspended") {
          try {
            await ctx.resume();
          } catch {
            // Still blocked (no user gesture) - will retry on interaction.
            return;
          }
        }
        if (ctx.state !== "running") return;

        const master = ctx.createGain();
        master.connect(ctx.destination);

        // Soft fade in/out of master to avoid clicks.
        const now = ctx.currentTime;
        master.gain.setValueAtTime(0.0001, now);
        master.gain.exponentialRampToValueAtTime(0.18, now + 0.08);
        master.gain.setValueAtTime(0.18, now + 3.2);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 4.2);

        // Simple bell-like notes (a small festive jingle).
        const notes = [
          { f: 1046.5, t: 0.0, d: 1.1 }, // C6
          { f: 1318.5, t: 0.25, d: 1.1 }, // E6
          { f: 1568.0, t: 0.5, d: 1.3 }, // G6
          { f: 2093.0, t: 0.85, d: 1.6 }, // C7
          { f: 1568.0, t: 1.35, d: 1.1 }, // G6
          { f: 1760.0, t: 1.6, d: 1.2 }, // A6
          { f: 1568.0, t: 1.9, d: 1.6 }, // G6
          { f: 1318.5, t: 2.5, d: 1.4 }, // E6
          { f: 1046.5, t: 2.9, d: 1.6 }, // C6
        ];

        notes.forEach(({ f, t, d }) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          // Two partials for a bell-ish timbre.
          const osc2 = ctx.createOscillator();
          const gain2 = ctx.createGain();

          osc.type = "sine";
          osc.frequency.value = f;
          osc2.type = "sine";
          osc2.frequency.value = f * 2.76; // inharmonic partial

          const start = now + t;
          const end = start + d;
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(0.55, start + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.0001, end);

          gain2.gain.setValueAtTime(0.0001, start);
          gain2.gain.exponentialRampToValueAtTime(0.12, start + 0.01);
          gain2.gain.exponentialRampToValueAtTime(0.0001, end);

          osc.connect(gain);
          osc2.connect(gain2);
          gain.connect(master);
          gain2.connect(master);
          osc.start(start);
          osc2.start(start);
          osc.stop(end + 0.05);
          osc2.stop(end + 0.05);
        });

        played = true;
        sessionStorage.setItem(KEY, "1");
        removeListeners();

        // Close the context after the sound finishes.
        window.setTimeout(() => {
          ctx.close().catch(() => {});
        }, 5000);
      } catch {
        // Ignore - sound is decorative only.
      }
    };

    const onInteract = () => {
      void doPlay();
    };
    const removeListeners = () => {
      window.removeEventListener("pointerdown", onInteract);
      window.removeEventListener("keydown", onInteract);
      window.removeEventListener("touchstart", onInteract);
    };

    // Defer slightly so the page settles, then try. If blocked, wait for interaction.
    const timer = window.setTimeout(() => {
      void doPlay();
      if (!played) {
        window.addEventListener("pointerdown", onInteract);
        window.addEventListener("keydown", onInteract);
        window.addEventListener("touchstart", onInteract);
      }
    }, 800);

    // Safety: if it played quickly (sync path unlikely but just in case), clean up.
    const cleanupCheck = window.setTimeout(() => {
      if (played) removeListeners();
    }, 1200);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(cleanupCheck);
      removeListeners();
      if (ctxRef && ctxRef.state !== "closed") {
        // Don't close if playing was started; it will close itself. Only close orphan suspended ctx.
        if (!played) ctxRef.close().catch(() => {});
      }
    };
  }, []);

  if (!enabled) return null;

  // Decorative snowflakes (visual only). Kept lightweight.
  const flakes = Array.from({ length: 18 }, (_, i) => i);

  return (
    <div className="holiday-festive-root" aria-hidden="true">
      <div className="holiday-garland">
        <span className="holiday-garland-bulb b1" />
        <span className="holiday-garland-bulb b2" />
        <span className="holiday-garland-bulb b3" />
        <span className="holiday-garland-bulb b4" />
        <span className="holiday-garland-bulb b5" />
        <span className="holiday-garland-bulb b6" />
        <span className="holiday-garland-bulb b7" />
        <span className="holiday-garland-bulb b8" />
        <span className="holiday-garland-bulb b9" />
        <span className="holiday-garland-bulb b10" />
        <span className="holiday-garland-bulb b11" />
        <span className="holiday-garland-bulb b12" />
      </div>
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
  );
}

"use client";

import { useEffect, useState } from "react";

/**
 * HolidayFestive
 * --------------
 * Festive Christmas / New Year overlay + small sleigh-bell sound.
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

    // Play a short, gentle sleigh-bell sound once per session.
    const KEY = "holiday-bells-played-v2";
    if (sessionStorage.getItem(KEY)) return;

    let played = false;
    let ctxRef: AudioContext | null = null;

    const playSleighBells = async () => {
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
            return;
          }
        }
        if (ctx.state !== "running") return;

        const master = ctx.createGain();
        master.connect(ctx.destination);
        const now = ctx.currentTime;
        master.gain.setValueAtTime(0.0001, now);
        master.gain.exponentialRampToValueAtTime(0.32, now + 0.06);
        master.gain.setValueAtTime(0.32, now + 2.6);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 3.6);

        // Create a short noise buffer for the "shaker" texture of sleigh bells.
        const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        const triggerJingle = (time: number, intensity: number) => {
          // Metallic bell partials (inharmonic) for the "jingle" character.
          const partials = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093, 2637];
          partials.forEach((f, idx) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = "sine";
            // Slight detune for a natural bell cluster.
            osc.frequency.value = f * (1 + (idx % 2 === 0 ? 0.003 : -0.004));
            const peak = (0.035 / (1 + idx * 0.35)) * intensity;
            const dur = 0.18 + (idx % 3) * 0.06;
            g.gain.setValueAtTime(0.0001, time);
            g.gain.exponentialRampToValueAtTime(peak, time + 0.005);
            g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
            osc.connect(g);
            g.connect(master);
            osc.start(time);
            osc.stop(time + dur + 0.02);
          });

          // Noise burst for the sleigh-bell shaker texture.
          const noise = ctx.createBufferSource();
          noise.buffer = noiseBuffer;
          const band = ctx.createBiquadFilter();
          band.type = "bandpass";
          band.frequency.value = 4500;
          band.Q.value = 1.2;
          const ng = ctx.createGain();
          ng.gain.setValueAtTime(0.0001, time);
          ng.gain.exponentialRampToValueAtTime(0.12 * intensity, time + 0.004);
          ng.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);
          noise.connect(band);
          band.connect(ng);
          ng.connect(master);
          noise.start(time);
          noise.stop(time + 0.15);
        };

        // Rhythm: several "jingling" bursts like sleigh bells passing by.
        // A quick shake pattern repeated a few times.
        const pattern = [
          0.0, 0.07, 0.14, 0.22, 0.30, 0.38, 0.48,
          0.72, 0.79, 0.86, 0.94, 1.02, 1.10, 1.20,
          1.50, 1.57, 1.64, 1.72, 1.80, 1.90,
          2.20, 2.28, 2.36, 2.46, 2.58,
        ];
        pattern.forEach((t, i) => {
          // Slightly vary intensity for a natural feel.
          const intensity = 0.75 + ((i % 4) * 0.08);
          triggerJingle(now + t, Math.min(1.1, intensity));
        });

        played = true;
        sessionStorage.setItem(KEY, "1");
        removeListeners();

        window.setTimeout(() => {
          ctx.close().catch(() => {});
        }, 4500);
      } catch {
        // Ignore - sound is decorative only.
      }
    };

    const onInteract = () => {
      void playSleighBells();
    };
    const removeListeners = () => {
      window.removeEventListener("pointerdown", onInteract);
      window.removeEventListener("keydown", onInteract);
      window.removeEventListener("touchstart", onInteract);
    };

    // Defer slightly so the page settles, then try. If blocked, wait for interaction.
    const timer = window.setTimeout(() => {
      void playSleighBells();
      if (!played) {
        window.addEventListener("pointerdown", onInteract);
        window.addEventListener("keydown", onInteract);
        window.addEventListener("touchstart", onInteract);
      }
    }, 800);

    const cleanupCheck = window.setTimeout(() => {
      if (played) removeListeners();
    }, 1200);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(cleanupCheck);
      removeListeners();
      if (ctxRef && ctxRef.state !== "closed") {
        if (!played) ctxRef.close().catch(() => {});
      }
    };
  }, []);

  if (!enabled) return null;

  // Decorative snowflakes (visual only). Kept lightweight.
  const flakes = Array.from({ length: 18 }, (_, i) => i);

  return (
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
  );
}

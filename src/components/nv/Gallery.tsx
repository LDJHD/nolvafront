"use client";

import { useEffect, useRef, useState } from "react";
import { mediaSrc } from "@/lib/marketplace";

export type MediaItem = { id: number; kind: "photo" | "video" | "360"; url: string; thumb_url?: string | null; is_cover?: boolean; duration?: number | null };

/**
 * Galerie publique : glissement, compteur de photos, plein écran.
 * La vidéo s'affiche avec un bouton « Lecture », jamais en lecture automatique.
 */
export default function Gallery({ media, title }: { media: MediaItem[]; title: string }) {
  const items = (media || []).filter((m) => m.kind === "photo" || m.kind === "video");
  const photos = items.filter((m) => m.kind === "photo").length;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState<number | null>(null);
  const [full, setFull] = useState<number | null>(null);
  const track = useRef<HTMLDivElement>(null);

  const go = (i: number) => {
    const n = Math.max(0, Math.min(items.length - 1, i));
    setIndex(n);
    const el = track.current;
    if (el) el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
  };

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onScroll = () => {
      const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
      setIndex(i);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (full === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFull(null);
      if (e.key === "ArrowRight") setFull((f) => (f === null ? f : Math.min(items.length - 1, f + 1)));
      if (e.key === "ArrowLeft") setFull((f) => (f === null ? f : Math.max(0, f - 1)));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [full, items.length]);

  if (!items.length) {
    return (
      <div className="nv-gallery">
        <div className="nv-gallery-slide" style={{ position: "relative" }}>
          <span className="nv-placeholder">
            <span>Photos à venir</span>
          </span>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="nv-gallery" aria-roledescription="carrousel" aria-label={`Photos de ${title}`}>
        <div className="nv-gallery-track" ref={track}>
          {items.map((m, i) => (
            <div className="nv-gallery-slide" key={m.id} aria-label={`${i + 1} sur ${items.length}`}>
              {m.kind === "photo" ? (
                <img
                  src={mediaSrc(m.url)}
                  alt={`${title} — photo ${i + 1}`}
                  loading={i === 0 ? "eager" : "lazy"}
                  onClick={() => setFull(i)}
                />
              ) : playing === m.id ? (
                <video src={mediaSrc(m.url)} controls autoPlay playsInline style={{ cursor: "default", objectFit: "contain", background: "#000" }} />
              ) : (
                <button type="button" className="nv-play" onClick={() => setPlaying(m.id)} aria-label="Lire la vidéo">
                  <span className="icon" aria-hidden="true">
                    ▶
                  </span>
                  Lecture{m.duration ? ` · ${Math.round(m.duration)} s` : ""}
                </button>
              )}
            </div>
          ))}
        </div>
        {items.length > 1 && (
          <>
            <button type="button" className="nv-gallery-nav prev" onClick={() => go(index - 1)} aria-label="Photo précédente" disabled={index === 0}>
              ‹
            </button>
            <button type="button" className="nv-gallery-nav next" onClick={() => go(index + 1)} aria-label="Photo suivante" disabled={index >= items.length - 1}>
              ›
            </button>
          </>
        )}
        <span className="nv-gallery-count">
          {index + 1} / {items.length} · {photos} photo{photos > 1 ? "s" : ""}
        </span>
      </div>
      {items.length > 1 && (
        <div className="nv-thumbs" role="list">
          {items.map((m, i) => (
            <button key={m.id} type="button" role="listitem" className={i === index ? "is-active" : undefined} onClick={() => go(i)} aria-label={m.kind === "video" ? "Vidéo" : `Photo ${i + 1}`}>
              {m.kind === "photo" ? <img src={mediaSrc(m.thumb_url || m.url)} alt="" loading="lazy" /> : <span style={{ fontSize: 18 }}>▶</span>}
            </button>
          ))}
        </div>
      )}
      {full !== null && items[full] && (
        <div className="nv-lightbox" role="dialog" aria-modal="true" aria-label="Affichage plein écran" onClick={() => setFull(null)}>
          <button type="button" className="nv-lightbox-close" onClick={() => setFull(null)} aria-label="Fermer">
            ×
          </button>
          {items[full].kind === "photo" ? (
            <img src={mediaSrc(items[full].url)} alt={`${title} — photo ${full + 1}`} onClick={(e) => e.stopPropagation()} />
          ) : (
            <video src={mediaSrc(items[full].url)} controls playsInline onClick={(e) => e.stopPropagation()} />
          )}
          {full > 0 && (
            <button type="button" className="nv-gallery-nav prev" onClick={(e) => { e.stopPropagation(); setFull(full - 1); }} aria-label="Précédente">
              ‹
            </button>
          )}
          {full < items.length - 1 && (
            <button type="button" className="nv-gallery-nav next" onClick={(e) => { e.stopPropagation(); setFull(full + 1); }} aria-label="Suivante">
              ›
            </button>
          )}
        </div>
      )}
    </div>
  );
}

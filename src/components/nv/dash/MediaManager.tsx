"use client";

import { useRef, useState } from "react";
import api from "@/lib/api";
import { apiError, compressPhoto, mediaApi, mediaSrc, prepareVideo } from "@/lib/marketplace";
import PhotoCropper from "./PhotoCropper";

type Item = { id: number; kind: string; url: string; thumb_url?: string | null; is_cover?: boolean; role?: string; duration?: number | null };

/**
 * Médiathèque d'un élément (salle, article, agence…) : envoi multiple avec
 * compression automatique, avancement, erreurs claires, reprise, couverture et ordre.
 */
export default function MediaManager({
  ownerType,
  ownerId,
  items,
  onChange,
  maxPhotos,
  allowVideo = false,
  role = "gallery",
  single = false,
  label,
}: {
  ownerType: "venue" | "space" | "agency" | "product" | "pack" | "site";
  ownerId: number;
  items: Item[];
  onChange: () => void;
  maxPhotos: number;
  allowVideo?: boolean;
  role?: string;
  single?: boolean;
  label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ name: string; pct: number } | null>(null);
  const [errors, setErrors] = useState<{ name: string; message: string; file?: File }[]>([]);
  const [busy, setBusy] = useState(false);
  const [cropping, setCropping] = useState<Item | null>(null);
  const list = items.filter((m) => (role === "gallery" ? (m.role || "gallery") === "gallery" : m.role === role));
  const photos = list.filter((m) => m.kind === "photo").length;
  const videos = list.filter((m) => m.kind === "video").length;

  const uploadOne = async (file: File) => {
    const isVideo = file.type.startsWith("video/");
    if (isVideo && !allowVideo) throw new Error("Vidéo non prévue ici.");
    const payload: any = { owner_type: ownerType, owner_id: ownerId, role };
    if (isVideo) {
      if (videos >= 1) throw new Error("Une seule vidéo autorisée : supprimez la vidéo actuelle d’abord.");
      const v = await prepareVideo(file);
      payload.data = v.data;
    } else {
      const p = await compressPhoto(file);
      payload.data = p.data;
      payload.thumb = p.thumb;
    }
    await api.post("/media", payload, {
      onUploadProgress: (e) => setProgress({ name: file.name, pct: e.total ? Math.round((e.loaded / e.total) * 100) : 50 }),
      timeout: 180000,
    });
  };

  const handleFiles = async (files: File[]) => {
    setBusy(true);
    setErrors([]);
    const errs: { name: string; message: string; file?: File }[] = [];
    let count = photos;
    for (const file of files) {
      if (!file.type.startsWith("video/") && !single && count >= maxPhotos) {
        errs.push({ name: file.name, message: `Maximum ${maxPhotos} photo(s) : fichier ignoré.` });
        continue;
      }
      try {
        setProgress({ name: file.name, pct: 0 });
        await uploadOne(file);
        if (!file.type.startsWith("video/")) count++;
      } catch (e: any) {
        errs.push({ name: file.name, message: e?.response ? apiError(e) : e?.message || "Envoi impossible.", file });
      }
    }
    setProgress(null);
    setErrors(errs);
    setBusy(false);
    onChange();
  };

  const act = async (fn: () => Promise<any>) => {
    try {
      await fn();
      onChange();
    } catch (e) {
      setErrors([{ name: "", message: apiError(e) }]);
    }
  };

  const move = (idx: number, delta: number) => {
    const ids = list.map((m) => m.id);
    const j = idx + delta;
    if (j < 0 || j >= ids.length) return;
    [ids[idx], ids[j]] = [ids[j], ids[idx]];
    act(() => mediaApi.reorder({ owner_type: ownerType, owner_id: ownerId, ids }));
  };

  const accept = allowVideo ? "image/jpeg,image/png,image/webp,video/mp4,video/quicktime" : "image/jpeg,image/png,image/webp";
  const canAdd = single || photos < maxPhotos || (allowVideo && videos < 1);

  return (
    <div>
      {label && <p className="nv-label" style={{ marginBottom: 6 }}>{label}</p>}
      <div className="nv-media-grid">
        {list.map((m, i) => (
          <div key={m.id} className={`nv-media-item${m.is_cover ? " is-cover" : ""}`}>
            {m.kind === "photo" ? (
              <img src={mediaSrc(m.thumb_url || m.url)} alt={m.is_cover ? "Photo principale" : `Média ${i + 1}`} />
            ) : (
              <video src={mediaSrc(m.url)} preload="metadata" muted playsInline />
            )}
            {m.is_cover && (
              <span className="nv-badge nv-badge-gold" style={{ position: "absolute", top: 4, left: 4 }}>
                Principale
              </span>
            )}
            {m.kind === "video" && (
              <span className="nv-badge" style={{ position: "absolute", top: 4, left: 4 }}>
                Vidéo{m.duration ? ` ${Math.round(m.duration)} s` : ""}
              </span>
            )}
            <div className="nv-media-tools">
              {!single && (
                <>
                  <button type="button" onClick={() => move(i, -1)} aria-label="Déplacer avant" disabled={i === 0}>
                    ‹
                  </button>
                  <button type="button" onClick={() => move(i, 1)} aria-label="Déplacer après" disabled={i === list.length - 1}>
                    ›
                  </button>
                </>
              )}
              {m.kind === "photo" && (
                <button type="button" onClick={() => setCropping(m)} aria-label="Recadrer" title="Recadrer">
                  ✂
                </button>
              )}
              {!single && m.kind === "photo" && !m.is_cover && (
                <button type="button" onClick={() => act(() => mediaApi.setCover(m.id))} title="Définir comme photo principale">
                  ★
                </button>
              )}
              <button
                type="button"
                onClick={() => window.confirm("Supprimer ce média ?") && act(() => mediaApi.remove(m.id))}
                aria-label="Supprimer"
                style={{ color: "#a1192c" }}
              >
                ✕
              </button>
            </div>
          </div>
        ))}
        {canAdd && (
          <button type="button" className="nv-media-add" onClick={() => input.current?.click()} disabled={busy}>
            <span style={{ fontSize: 22 }}>＋</span>
            {single ? (list.length ? "Remplacer" : "Ajouter") : allowVideo ? "Photos ou vidéo" : "Ajouter des photos"}
            <small className="nv-muted" style={{ fontWeight: 500 }}>
              {single ? "JPG, PNG, WebP" : `${photos}/${maxPhotos} photos${allowVideo ? ` · ${videos}/1 vidéo` : ""}`}
            </small>
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept={accept}
        multiple={!single}
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          if (files.length) handleFiles(single ? files.slice(0, 1) : files);
        }}
      />
      {cropping && <PhotoCropper item={cropping} onClose={() => setCropping(null)} onSaved={onChange} />}
      {progress && (
        <div aria-live="polite" style={{ marginTop: 8, fontSize: 13 }}>
          Envoi de {progress.name}… {progress.pct}%
          <div className="nv-progress">
            <div style={{ width: `${progress.pct}%` }} />
          </div>
        </div>
      )}
      {errors.length > 0 && (
        <div className="nv-alert nv-alert-error" style={{ marginTop: 8 }} role="alert">
          {errors.map((e, i) => (
            <div key={i} className="nv-between">
              <span>
                {e.name ? <strong>{e.name} : </strong> : null}
                {e.message}
              </span>
              {e.file && (
                <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={() => handleFiles([e.file!])}>
                  Réessayer
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {!single && (
        <p className="nv-hint" style={{ marginTop: 6 }}>
          Photos compressées automatiquement (pas besoin de les redimensionner).{allowVideo ? " Vidéo : MP4 ou MOV, 60 s et 10 Mo maximum, lue uniquement au clic." : ""}
        </p>
      )}
    </div>
  );
}

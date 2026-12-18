"use client";
/**
 * Recadrage simple d'une photo déjà envoyée (cahiers des charges Salles §07 et Location §07) :
 * format, zoom et position, aperçu immédiat. La photo garde sa place et son statut de photo principale.
 */
import { useEffect, useRef, useState } from "react";
import { apiError, compressPhoto, mediaApi, mediaSrc } from "@/lib/marketplace";
import { Modal } from "./fields";

const FORMATS: [string, number | null][] = [
  ["Original", null],
  ["16:9", 16 / 9],
  ["4:3", 4 / 3],
  ["1:1", 1],
];

function rect(w: number, h: number, ratio: number | null, zoom: number, px: number, py: number) {
  const r = ratio ?? w / h;
  let cw = w;
  let ch = w / r;
  if (ch > h) {
    ch = h;
    cw = h * r;
  }
  cw /= zoom;
  ch /= zoom;
  return { x: (w - cw) * px, y: (h - ch) * py, w: cw, h: ch };
}

export default function PhotoCropper({ item, onClose, onSaved }: { item: { id: number; url: string }; onClose: () => void; onSaved: () => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [err, setErr] = useState("");
  const [ratio, setRatio] = useState<number | null>(16 / 9);
  const [zoom, setZoom] = useState(1);
  const [px, setPx] = useState(0.5);
  const [py, setPy] = useState(0.5);
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);

  // Chargement de l'image complète en blob (évite une image « contaminée » par une autre origine)
  useEffect(() => {
    let url = "";
    fetch(mediaSrc(item.url))
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.blob();
      })
      .then((b) => {
        url = URL.createObjectURL(b);
        const i = new Image();
        i.onload = () => setImg(i);
        i.onerror = () => setErr("Photo illisible.");
        i.src = url;
      })
      .catch(() => setErr("Impossible de charger la photo. Réessayez."));
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [item.url]);

  // Aperçu
  useEffect(() => {
    const c = canvas.current;
    if (!c || !img) return;
    const r = rect(img.width, img.height, ratio, zoom, px, py);
    const W = Math.min(560, c.parentElement?.clientWidth || 320);
    c.width = W;
    c.height = Math.round((W * r.h) / r.w);
    c.getContext("2d")!.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
  }, [img, ratio, zoom, px, py]);

  const save = async () => {
    if (!img) return;
    setBusy(true);
    setErr("");
    try {
      const r = rect(img.width, img.height, ratio, zoom, px, py);
      const scale = Math.min(1, 2000 / Math.max(r.w, r.h));
      const c = document.createElement("canvas");
      c.width = Math.round(r.w * scale);
      c.height = Math.round(r.h * scale);
      c.getContext("2d")!.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
      const blob: Blob = await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Recadrage impossible."))), "image/jpeg", 0.92));
      const p = await compressPhoto(new File([blob], "recadrage.jpg", { type: "image/jpeg" }));
      await mediaApi.replace(item.id, { data: p.data, thumb: p.thumb });
      onSaved();
      onClose();
    } catch (e: any) {
      setErr(e?.response ? apiError(e) : e?.message || "Recadrage impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Recadrer la photo" onClose={onClose}>
      {err && <p className="nv-alert nv-alert-error">{err}</p>}
      {!img && !err && <p className="nv-muted">Chargement de la photo…</p>}
      {img && (
        <div>
          <div style={{ background: "#F5F1FA", borderRadius: 10, padding: 8, textAlign: "center" }}>
            <canvas ref={canvas} aria-label="Aperçu du recadrage" style={{ maxWidth: "100%", borderRadius: 6 }} />
          </div>
          <div className="nv-chips" role="radiogroup" aria-label="Format" style={{ margin: "12px 0" }}>
            {FORMATS.map(([l, v]) => (
              <button key={l} type="button" role="radio" aria-checked={ratio === v} className={`nv-chip${ratio === v ? " is-active" : ""}`} onClick={() => setRatio(v)}>
                {l}
              </button>
            ))}
          </div>
          <label className="nv-label" htmlFor="crop-zoom">Zoom</label>
          <input id="crop-zoom" type="range" min={1} max={3} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} style={{ width: "100%" }} />
          <label className="nv-label" htmlFor="crop-x">Position horizontale</label>
          <input id="crop-x" type="range" min={0} max={1} step={0.01} value={px} onChange={(e) => setPx(Number(e.target.value))} style={{ width: "100%" }} />
          <label className="nv-label" htmlFor="crop-y">Position verticale</label>
          <input id="crop-y" type="range" min={0} max={1} step={0.01} value={py} onChange={(e) => setPy(Number(e.target.value))} style={{ width: "100%" }} />
          <div className="nv-flex" style={{ justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
            <button type="button" className="nv-btn nv-btn-outline" onClick={onClose}>
              Annuler
            </button>
            <button type="button" className="nv-btn nv-btn-violet" onClick={save} disabled={busy}>
              {busy ? "Enregistrement…" : "Enregistrer le recadrage"}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

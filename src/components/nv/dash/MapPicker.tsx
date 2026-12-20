"use client";
/**
 * Positionnement d'une épingle sur carte (cahier des charges Salles §14) :
 * un appui sur la carte place le point, glisser déplace la carte, +/− zoome.
 * Fonds OpenStreetMap, sans dépendance ni clé d'API.
 */
import { useEffect, useRef, useState } from "react";

const TILE = 256;
const DEFAULT = { lat: 6.3654, lng: 2.4183 }; // Cotonou

const toPx = (lat: number, lng: number, z: number) => {
  const W = TILE * 2 ** z;
  const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * W, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * W };
};
const toLatLng = (x: number, y: number, z: number) => {
  const W = TILE * 2 ** z;
  const n = Math.PI - (2 * Math.PI * y) / W;
  return { lat: (180 / Math.PI) * Math.atan(Math.sinh(n)), lng: (x / W) * 360 - 180 };
};
const num = (v: unknown) => (v === "" || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v));

/** Tuiles OpenStreetMap visibles pour la fenêtre courante. */
function visibleTiles(left: number, top: number, width: number, height: number, zoom: number) {
  const max = 2 ** zoom;
  const tiles: { key: string; src: string; x: number; y: number }[] = [];
  for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + width) / TILE); tx++) {
    for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + height) / TILE); ty++) {
      if (ty < 0 || ty >= max) continue;
      const wx = ((tx % max) + max) % max;
      tiles.push({ key: `${zoom}-${tx}-${ty}`, src: `https://tile.openstreetmap.org/${zoom}/${wx}/${ty}.png`, x: tx * TILE - left, y: ty * TILE - top });
    }
  }
  return tiles;
}

export default function MapPicker({
  lat,
  lng,
  onPick,
  height = 260,
}: {
  lat: unknown;
  lng: unknown;
  onPick: (lat: number, lng: number) => void;
  height?: number;
}) {
  const pLat = num(lat);
  const pLng = num(lng);
  const has = pLat !== null && pLng !== null;
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  const [zoom, setZoom] = useState(has ? 16 : 12);
  const [center, setCenter] = useState(has ? { lat: pLat!, lng: pLng! } : DEFAULT);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);

  // Recentrer quand les coordonnées changent hors de la carte (saisie, géolocalisation)
  useEffect(() => {
    if (has) setCenter({ lat: pLat!, lng: pLng! });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pLat, pLng]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth || 600));
    ro.observe(el);
    setW(el.clientWidth || 600);
    return () => ro.disconnect();
  }, []);

  const c = toPx(center.lat, center.lng, zoom);
  const left = c.x - w / 2;
  const top = c.y - height / 2;
  const tiles = visibleTiles(left, top, w, height, zoom);
  const pin = has ? toPx(pLat!, pLng!, zoom) : null;

  const down = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, cx: c.x, cy: c.y, moved: false };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    d.moved = true;
    setCenter(toLatLng(d.cx - dx, d.cy - dy, zoom));
  };
  const up = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.moved || !box.current) return;
    const r = box.current.getBoundingClientRect();
    const p = toLatLng(left + (e.clientX - r.left), top + (e.clientY - r.top), zoom);
    onPick(Number(p.lat.toFixed(6)), Number(p.lng.toFixed(6)));
  };
  const zoomBy = (d: number) => setZoom((z) => Math.max(5, Math.min(19, z + d)));

  return (
    <div className="nv-mappick" style={{ height }}>
      <div
        ref={box}
        className="nv-mappick-area"
        role="application"
        aria-label="Carte : touchez l’emplacement exact pour placer l’épingle"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => (drag.current = null)}
      >
        {tiles.map((t) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={t.key} src={t.src} alt="" draggable={false} style={{ left: t.x, top: t.y }} />
        ))}
        {pin && (
          <span className="nv-mappick-pin" style={{ left: pin.x - left, top: pin.y - top }} aria-hidden="true">
            <svg width="30" height="40" viewBox="0 0 30 40"><path d="M15 0C6.7 0 0 6.6 0 14.8 0 25.9 15 40 15 40s15-14.1 15-25.2C30 6.6 23.3 0 15 0z" fill="#27143F" /><circle cx="15" cy="15" r="6" fill="#E6C775" /></svg>
          </span>
        )}
      </div>
      <div className="nv-mappick-zoom">
        <button type="button" onClick={() => zoomBy(1)} aria-label="Zoomer">+</button>
        <button type="button" onClick={() => zoomBy(-1)} aria-label="Dézoomer">−</button>
      </div>
      <p className="nv-mappick-hint">{has ? "Épingle placée — touchez la carte pour la déplacer." : "Touchez la carte à l’emplacement exact pour placer l’épingle."}</p>
      <span className="nv-mappick-attr">© OpenStreetMap</span>
    </div>
  );
}

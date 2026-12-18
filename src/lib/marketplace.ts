import api from "./api";
import { getBackendUrl } from "./apiConfig";

/* ─── Palette NOLVA (documents « Refonte page d'accueil » et cahiers des charges) ─── */
export const NV = {
  violet: "#27143F",
  black: "#000000",
  white: "#FFFFFF",
  lavender: "#F5F1FA",
  gold: "#E6C775",
};

export const BENIN_TZ = "Africa/Porto-Novo";

/** URL absolue d'un média servi par le backend (/api/media/:id/:token). */
export function mediaSrc(path?: string | null) {
  if (!path) return "";
  if (/^(https?:|data:)/i.test(path)) return path;
  return `${getBackendUrl()}${path.startsWith("/") ? "" : "/"}${path}`;
}

export function fcfa(amount?: number | null) {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return "";
  return `${Number(amount).toLocaleString("fr-FR")} FCFA`;
}

export function frDate(iso?: string | null, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("fr-FR", { timeZone: BENIN_TZ, ...opts });
}

/** Date du jour au calendrier du Bénin (YYYY-MM-DD). */
export function beninToday(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 864e5);
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: BENIN_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return parts;
}

/** Samedi et dimanche du week-end en cours ou à venir (calendrier du Bénin). */
export function beninWeekend() {
  const today = beninToday();
  const d = new Date(`${today}T12:00:00Z`);
  const dow = d.getUTCDay(); // 0 = dimanche
  const toSat = dow === 0 ? -1 : 6 - dow;
  const sat = new Date(d.getTime() + toSat * 864e5);
  const sun = new Date(sat.getTime() + 864e5);
  const iso = (x: Date) => x.toISOString().slice(0, 10);
  return { from: dow === 0 ? today : iso(sat), to: iso(sun) };
}

export function whatsappLink(phone?: string | null, message?: string) {
  if (!phone) return "";
  const digits = phone.replace(/[^\d]/g, "");
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}

export function mapsDirections(lat?: number | null, lng?: number | null, address?: string | null) {
  if (lat !== null && lat !== undefined && lng !== null && lng !== undefined) {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  }
  if (address) return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
  return "";
}

export function mapsEmbed(lat?: number | null, lng?: number | null) {
  if (lat === null || lat === undefined || lng === null || lng === undefined) return "";
  return `https://maps.google.com/maps?q=${lat},${lng}&z=16&output=embed`;
}

export function apiError(err: any, fallback = "Une erreur est survenue. Réessayez.") {
  const data = err?.response?.data;
  if (data?.missing?.length) return `${data.message} ${data.missing.join(", ")}.`;
  return data?.message || fallback;
}

export function fieldErrors(err: any): Record<string, string> {
  return err?.response?.data?.errors || {};
}

/* ─── Compression des photos dans le navigateur (aucun redimensionnement manuel) ─── */
function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image illisible"));
    };
    img.src = url;
  });
}

function draw(img: HTMLImageElement, max: number, quality: number) {
  const ratio = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * ratio);
  canvas.height = Math.round(img.height * ratio);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const webp = canvas.toDataURL("image/webp", quality);
  return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", quality);
}

export async function compressPhoto(file: File) {
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) throw new Error("Format non accepté (JPG, PNG ou WebP).");
  const img = await loadImage(file);
  return { data: draw(img, 1600, 0.82), thumb: draw(img, 480, 0.72) };
}

export function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Lecture impossible"));
    r.readAsDataURL(file);
  });
}

/** Contrôle de la vidéo avant envoi (durée réelle, type, taille). */
export function videoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(v.duration);
    };
    v.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Vidéo illisible"));
    };
    v.src = url;
  });
}

export const MAX_VIDEO_MB = 10;
export const MAX_VIDEO_SECONDS = 60;

export async function prepareVideo(file: File) {
  if (!/^video\/(mp4|quicktime)$/i.test(file.type)) throw new Error("Vidéo : format MP4 ou MOV uniquement.");
  if (file.size > MAX_VIDEO_MB * 1024 * 1024) throw new Error(`Vidéo trop lourde (${MAX_VIDEO_MB} Mo maximum).`);
  const duration = await videoDuration(file);
  if (duration > MAX_VIDEO_SECONDS + 0.5) throw new Error(`Vidéo trop longue (${Math.round(duration)} s). Maximum ${MAX_VIDEO_SECONDS} secondes.`);
  return { data: await readAsDataUrl(file), duration };
}

/* ─── API Salles ─── */
export const venuesApi = {
  spaces: (params?: any) => api.get("/venues/spaces", { params }),
  space: (slug: string) => api.get(`/venues/spaces/${slug}`),
  venue: (slug: string) => api.get(`/venues/${slug}`),
  request: (slug: string, data: any) => api.post(`/venues/spaces/${slug}/requests`, data),
  track: (ref: string, token?: string | null) => api.get(`/venues/requests/${ref}`, { params: { token } }),
  respond: (ref: string, data: any) => api.post(`/venues/requests/${ref}/respond`, data),
};

export const myVenueApi = {
  get: () => api.get("/my/venue"),
  save: (data: any) => api.put("/my/venue", data),
  publish: () => api.post("/my/venue/publish"),
  unpublish: () => api.post("/my/venue/unpublish"),
  dashboard: () => api.get("/my/venue/dashboard"),
  stats: () => api.get("/my/venue/stats"),
  spaces: () => api.get("/my/venue/spaces"),
  space: (id: number) => api.get(`/my/venue/spaces/${id}`),
  createSpace: (data: any) => api.post("/my/venue/spaces", data),
  updateSpace: (id: number, data: any) => api.put(`/my/venue/spaces/${id}`, data),
  spaceStatus: (id: number, action: string) => api.post(`/my/venue/spaces/${id}/status`, { action }),
  duplicateSpace: (id: number) => api.post(`/my/venue/spaces/${id}/duplicate`),
  deleteSpace: (id: number) => api.delete(`/my/venue/spaces/${id}`),
  createPackage: (spaceId: number, data: any) => api.post(`/my/venue/spaces/${spaceId}/packages`, data),
  updatePackage: (id: number, data: any) => api.put(`/my/venue/packages/${id}`, data),
  deletePackage: (id: number) => api.delete(`/my/venue/packages/${id}`),
  availability: (params: any) => api.get("/my/venue/availability", { params }),
  setAvailability: (data: any) => api.put("/my/venue/availability", data),
  requests: (params?: any) => api.get("/my/venue/requests", { params }),
  request: (id: number) => api.get(`/my/venue/requests/${id}`),
  requestAction: (id: number, data: any) => api.post(`/my/venue/requests/${id}/action`, data),
  promotions: () => api.get("/my/venue/promotions"),
  createPromotion: (data: any) => api.post("/my/venue/promotions", data),
  updatePromotion: (id: number, data: any) => api.put(`/my/venue/promotions/${id}`, data),
  deletePromotion: (id: number) => api.delete(`/my/venue/promotions/${id}`),
};

/* ─── API Location ─── */
export const rentalApi = {
  specialties: () => api.get("/rental/specialties"),
  agencies: (params?: any) => api.get("/rental/agencies", { params }),
  agency: (slug: string) => api.get(`/rental/agencies/${slug}`),
  products: (slug: string, params?: any) => api.get(`/rental/agencies/${slug}/products`, { params }),
  product: (slug: string, id: number | string) => api.get(`/rental/agencies/${slug}/products/${id}`),
  cartAdd: (slug: string, productId?: number) => api.post(`/rental/agencies/${slug}/cart-add`, { product_id: productId }),
  estimate: (slug: string, data: any) => api.post(`/rental/agencies/${slug}/estimate`, data),
  request: (slug: string, data: any) => api.post(`/rental/agencies/${slug}/requests`, data),
  track: (ref: string, token?: string | null) => api.get(`/rental/requests/${ref}`, { params: { token } }),
  respond: (ref: string, data: any) => api.post(`/rental/requests/${ref}/respond`, data),
};

export const myAgencyApi = {
  get: () => api.get("/my/agency"),
  save: (data: any) => api.put("/my/agency", data),
  publish: () => api.post("/my/agency/publish"),
  unpublish: () => api.post("/my/agency/unpublish"),
  publishChanges: () => api.post("/my/agency/publish-changes"),
  discardChanges: () => api.post("/my/agency/discard-changes"),
  revert: () => api.post("/my/agency/revert"),
  dashboard: (params?: any) => api.get("/my/agency/dashboard", { params }),
  categories: () => api.get("/my/agency/categories"),
  createCategory: (data: any) => api.post("/my/agency/categories", data),
  updateCategory: (id: number, data: any) => api.put(`/my/agency/categories/${id}`, data),
  deleteCategory: (id: number, remapTo?: number) => api.delete(`/my/agency/categories/${id}`, { params: { remap_to: remapTo } }),
  products: (params?: any) => api.get("/my/agency/products", { params }),
  product: (id: number) => api.get(`/my/agency/products/${id}`),
  createProduct: (data: any) => api.post("/my/agency/products", data),
  updateProduct: (id: number, data: any) => api.put(`/my/agency/products/${id}`, data),
  productStatus: (id: number, action: string) => api.post(`/my/agency/products/${id}/status`, { action }),
  duplicateProduct: (id: number) => api.post(`/my/agency/products/${id}/duplicate`),
  deleteProduct: (id: number) => api.delete(`/my/agency/products/${id}`),
  packs: () => api.get("/my/agency/packs"),
  createPack: (data: any) => api.post("/my/agency/packs", data),
  updatePack: (id: number, data: any) => api.put(`/my/agency/packs/${id}`, data),
  deletePack: (id: number) => api.delete(`/my/agency/packs/${id}`),
  requests: (params?: any) => api.get("/my/agency/requests", { params }),
  request: (id: number) => api.get(`/my/agency/requests/${id}`),
  createQuote: (id: number, data: any) => api.post(`/my/agency/requests/${id}/quotes`, data),
  requestAction: (id: number, data: any) => api.post(`/my/agency/requests/${id}/action`, data),
  planning: (params?: any) => api.get("/my/agency/planning", { params }),
  createBlock: (data: any) => api.post("/my/agency/blocks", data),
  deleteBlock: (id: number) => api.delete(`/my/agency/blocks/${id}`),
  stock: (params?: any) => api.get("/my/agency/stock", { params }),
  stockMovement: (productId: number, data: any) => api.post(`/my/agency/stock/${productId}`, data),
  clients: () => api.get("/my/agency/clients"),
  stats: (params?: any) => api.get("/my/agency/stats", { params }),
  promotions: () => api.get("/my/agency/promotions"),
  createPromotion: (data: any) => api.post("/my/agency/promotions", data),
  updatePromotion: (id: number, data: any) => api.put(`/my/agency/promotions/${id}`, data),
  deletePromotion: (id: number) => api.delete(`/my/agency/promotions/${id}`),
  activity: () => api.get("/my/agency/activity"),
  team: () => api.get("/my/agency/team"),
};

export const mediaApi = {
  upload: (data: { owner_type: string; owner_id: number; role?: string; data: string; thumb?: string; set_cover?: boolean }) =>
    api.post("/media", data),
  remove: (id: number) => api.delete(`/media/${id}`),
  /** Recadrage : remplace le contenu de la photo en gardant sa place et son statut. */
  replace: (id: number, data: { data: string; thumb?: string }) => api.put(`/media/${id}`, data),
  setCover: (id: number) => api.post(`/media/${id}/cover`),
  reorder: (data: { owner_type: string; owner_id: number; ids: number[] }) => api.post("/media/reorder", data),
};

export const myRequestsApi = {
  list: () => api.get("/user/my-requests"),
};

/* ─── Panier de demande (une agence par demande, conservé dans le navigateur) ─── */
export type CartLine = {
  key: string;
  type: "product" | "pack";
  id: number;
  name: string;
  qty: number;
  variant_id?: string | null;
  variant_label?: string | null;
  services?: string[];
  unit_price?: number | null;
  pricing_mode?: string;
  cover?: string | null;
};
export type Cart = { agency_slug: string; agency_name: string; start_date: string; end_date: string; lines: CartLine[] };

const cartKey = (slug: string) => `nolva_rental_cart_${slug}`;

export function readCart(slug: string): Cart | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(cartKey(slug));
    return raw ? (JSON.parse(raw) as Cart) : null;
  } catch {
    return null;
  }
}

export function writeCart(cart: Cart) {
  localStorage.setItem(cartKey(cart.agency_slug), JSON.stringify(cart));
  window.dispatchEvent(new CustomEvent("nolva-cart", { detail: cart.agency_slug }));
}

export function clearCart(slug: string) {
  localStorage.removeItem(cartKey(slug));
  window.dispatchEvent(new CustomEvent("nolva-cart", { detail: slug }));
}

export function addToCart(slug: string, agencyName: string, line: Omit<CartLine, "key">) {
  const cart = readCart(slug) || { agency_slug: slug, agency_name: agencyName, start_date: "", end_date: "", lines: [] };
  const key = `${line.type}-${line.id}-${line.variant_id || ""}-${(line.services || []).slice().sort().join("|")}`;
  const existing = cart.lines.find((l) => l.key === key);
  if (existing) existing.qty += line.qty;
  else cart.lines.push({ ...line, key });
  writeCart(cart);
  return cart;
}

export function newIdempotencyKey() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export const SPACE_TYPES: Record<string, string> = {
  salle_fete: "Salle de fête",
  conference: "Salle de conférence",
  jardin: "Jardin",
  terrasse: "Terrasse",
  rooftop: "Rooftop",
  restaurant: "Restaurant privatisable",
  autre: "Autre",
};

export const EQUIPMENTS = [
  "Parking",
  "Climatisation",
  "Sonorisation",
  "Vidéoprojecteur",
  "Groupe électrogène",
  "Accessibilité PMR",
  "Cuisine",
  "Scène",
  "Éclairage",
  "Wi-Fi",
  "Chaises",
  "Tables",
  "Toilettes",
  "Vestiaire",
  "Sécurité",
];

export const BENIN_CITIES = ["Cotonou", "Abomey-Calavi", "Porto-Novo", "Ouidah", "Parakou", "Bohicon", "Abomey", "Natitingou", "Lokossa", "Djougou"];

export const EVENT_TYPES = ["Mariage", "Anniversaire", "Baptême", "Conférence / séminaire", "Soirée / concert", "Funérailles", "Fête d'entreprise", "Autre"];

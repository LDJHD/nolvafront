"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import useSWR from "swr";
import { RootState } from "@/store";
import { Cart, apiError, beninToday, clearCart, fcfa, fieldErrors, mediaSrc, newIdempotencyKey, readCart, rentalApi, writeCart } from "@/lib/marketplace";

/** Panier de demande de devis (pas un achat) — envoi possible sans compte. */
export default function RentalCart({ slug }: { slug: string }) {
  const user: any = useSelector((s: RootState) => s.auth.user);
  const { data: agencyData } = useSWR(["nv-agency", slug], () => rentalApi.agency(slug).then((r) => r.data), { revalidateOnFocus: false });
  const agency = agencyData?.agency;
  const [cart, setCart] = useState<Cart | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [estimate, setEstimate] = useState<any>(null);
  const [idem] = useState(newIdempotencyKey);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<any>(null);
  const [f, setF] = useState<any>({ client_name: "", client_phone: "", client_email: "", delivery_address: "", comment: "", consent: false, website: "" });

  useEffect(() => {
    setCart(readCart(slug) || { agency_slug: slug, agency_name: "", start_date: "", end_date: "", lines: [] });
    setLoaded(true);
  }, [slug]);
  useEffect(() => {
    if (!user) return;
    setF((x: any) => ({
      ...x,
      client_name: x.client_name || [user.firstName || user.first_name, user.lastName || user.last_name].filter(Boolean).join(" "),
      client_phone: x.client_phone || user.phone || "",
      client_email: x.client_email || user.email || "",
    }));
  }, [user]);

  const save = (c: Cart) => {
    const next = { ...c, agency_name: c.agency_name || agency?.name || "" };
    setCart(next);
    writeCart(next);
  };

  // Sous-total indicatif recalculé par le serveur
  useEffect(() => {
    if (!cart || !cart.lines.length) {
      setEstimate(null);
      return;
    }
    const t = setTimeout(() => {
      rentalApi
        .estimate(slug, {
          start_date: cart.start_date || undefined,
          end_date: cart.end_date || cart.start_date || undefined,
          lines: cart.lines.map((l) => ({ type: l.type, id: l.id, qty: l.qty, variant_id: l.variant_id || null, services: l.services || [] })),
        })
        .then((r) => setEstimate(r.data))
        .catch(() => setEstimate(null));
    }, 300);
    return () => clearTimeout(t);
  }, [cart, slug]);

  if (!loaded) return <div className="nv-spinner" role="status" aria-label="Chargement" />;

  const lines = cart?.lines || [];
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }));
  const fieldCls = (k: string) => `nv-field${errors[k] ? " has-error" : ""}`;
  const errEl = (k: string) => (errors[k] ? <span className="nv-error">{errors[k]}</span> : null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ve: Record<string, string> = {};
    if (!f.client_name.trim()) ve.client_name = "Indiquez votre nom.";
    if (f.client_phone.replace(/\D/g, "").length < 8) ve.client_phone = "Numéro de téléphone / WhatsApp invalide.";
    if (f.client_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.client_email)) ve.client_email = "Adresse e-mail invalide.";
    if (!cart?.start_date) ve.start_date = "Choisissez la date de début ou le jour de l’événement.";
    else if (cart.start_date < beninToday()) ve.start_date = "La date choisie est déjà passée.";
    if (cart?.end_date && cart.start_date && cart.end_date < cart.start_date) ve.end_date = "La date de fin précède la date de début.";
    if (!f.delivery_address.trim()) ve.delivery_address = "Indiquez l’adresse ou le lieu de livraison.";
    if (!lines.length && !f.comment.trim()) ve.comment = "Votre panier est vide : décrivez le matériel souhaité.";
    if (!f.consent) ve.consent = "Vous devez accepter les conditions et le traitement de vos données.";
    setErrors(ve);
    if (Object.keys(ve).length) {
      setErr("Certains champs sont à corriger.");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const res = await rentalApi.request(slug, {
        ...f,
        start_date: cart!.start_date,
        end_date: cart!.end_date || cart!.start_date,
        lines: lines.map((l) => ({ type: l.type, id: l.id, qty: l.qty, variant_id: l.variant_id || null, services: l.services || [] })),
        idempotency_key: idem,
      });
      setDone(res.data);
      clearCart(slug);
    } catch (e2) {
      setErrors(fieldErrors(e2));
      setErr(apiError(e2));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <main className="nv-scope nv-bg-lavender" style={{ minHeight: "70vh" }}>
        <div className="nv-container" style={{ paddingTop: 40, paddingBottom: 56, maxWidth: 720 }}>
          <div className="nv-block" role="status">
            <h1 style={{ fontSize: 26, fontWeight: 800 }}>Votre demande a été transmise</h1>
            <div className="nv-recap">
              <div>
                <span>Référence</span>
                <strong>{done.reference}</strong>
              </div>
              <div>
                <span>Agence</span>
                <strong>{agency?.name}</strong>
              </div>
              <div>
                <span>Statut</span>
                <strong>Nouvelle demande</strong>
              </div>
            </div>
            <p>L’agence vous répondra avec un devis. Les disponibilités et montants ne sont confirmés qu’à ce moment-là.</p>
            <div className="nv-flex">
              <Link href={`/suivi/location/${done.reference}?token=${done.token}`} className="nv-btn nv-btn-violet">
                Suivre ma demande
              </Link>
              <Link href={`/prestataires/location/${slug}`} className="nv-btn nv-btn-outline">
                Retour à la boutique
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="nv-scope nv-bg-lavender" style={{ minHeight: "70vh", ["--nv-accent" as any]: agency?.accent_color || "#27143F" }}>
      <div className="nv-container" style={{ paddingTop: 20, paddingBottom: 56 }}>
        <nav className="nv-breadcrumb" aria-label="Fil d’Ariane" style={{ paddingTop: 0 }}>
          <Link href="/prestataires/location">Location de matériel</Link> › <Link href={`/prestataires/location/${slug}`}>{agency?.name || "Agence"}</Link> › Ma demande
        </nav>
        <h1 style={{ fontSize: 28, fontWeight: 800, margin: "10px 0 4px" }}>Ma demande de devis</h1>
        <p className="nv-muted">Ce panier n’est pas un achat : l’agence confirme la disponibilité et le montant final dans son devis.</p>

        <form className="nv-detail" onSubmit={submit} noValidate>
          <div>
            <section className="nv-block" aria-labelledby="c-lines">
              <h2 id="c-lines">Articles sélectionnés</h2>
              {!lines.length ? (
                <div className="nv-alert">
                  Aucun article sélectionné. Vous pouvez{" "}
                  <Link href={`/prestataires/location/${slug}#catalogue`} className="nv-link">
                    parcourir le catalogue
                  </Link>{" "}
                  ou décrire votre besoin ci-dessous (demande générale).
                </div>
              ) : (
                <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                  {lines.map((l, i) => {
                    const est = estimate?.lines?.find((x: any) => x.type === l.type && x.id === l.id && String(x.variant?.id || "") === String(l.variant_id || ""));
                    return (
                      <li key={l.key} style={{ display: "flex", gap: 12, alignItems: "center", padding: "12px 0", borderBottom: "1px solid var(--nv-line)", flexWrap: "wrap" }}>
                        <div style={{ width: 64, height: 48, borderRadius: 8, overflow: "hidden", background: "var(--nv-lavender)", flex: "0 0 64px" }}>
                          {l.cover && <img src={mediaSrc(l.cover)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                        </div>
                        <div style={{ flex: "1 1 180px", minWidth: 0 }}>
                          <strong>{l.name}</strong>
                          {l.type === "pack" && <span className="nv-badge" style={{ marginLeft: 6 }}>Pack</span>}
                          <div className="nv-muted" style={{ fontSize: 13 }}>
                            {[l.variant_label, (l.services || []).join(", ")].filter(Boolean).join(" · ")}
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: "var(--nv-accent)" }}>{est ? (est.line_total === null ? "Sur devis" : fcfa(est.line_total)) : ""}</div>
                        </div>
                        <div className="nv-qty">
                          <button type="button" aria-label={`Diminuer ${l.name}`} onClick={() => save({ ...cart!, lines: lines.map((x, j) => (j === i ? { ...x, qty: Math.max(1, x.qty - 1) } : x)) })}>
                            −
                          </button>
                          <input
                            type="number"
                            min={1}
                            aria-label={`Quantité ${l.name}`}
                            value={l.qty}
                            onChange={(e) => save({ ...cart!, lines: lines.map((x, j) => (j === i ? { ...x, qty: Math.max(1, Math.floor(Number(e.target.value) || 1)) } : x)) })}
                          />
                          <button type="button" aria-label={`Augmenter ${l.name}`} onClick={() => save({ ...cart!, lines: lines.map((x, j) => (j === i ? { ...x, qty: x.qty + 1 } : x)) })}>
                            +
                          </button>
                        </div>
                        <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={() => save({ ...cart!, lines: lines.filter((_, j) => j !== i) })}>
                          Retirer
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {estimate?.errors?.length > 0 && <p className="nv-alert nv-alert-warn" style={{ marginTop: 10 }}>{estimate.errors.join(" ")}</p>}
              {errEl("lines")}
            </section>

            <section className="nv-block" aria-labelledby="c-when">
              <h2 id="c-when">Date et lieu</h2>
              <div className="nv-row">
                <div className={fieldCls("start_date")}>
                  <label htmlFor="c-start">Début ou jour de l’événement</label>
                  <input id="c-start" type="date" className="nv-input" min={beninToday()} value={cart?.start_date || ""} onChange={(e) => save({ ...cart!, start_date: e.target.value })} />
                  {errEl("start_date")}
                </div>
                <div className={fieldCls("end_date")}>
                  <label htmlFor="c-end">Fin (facultatif)</label>
                  <input id="c-end" type="date" className="nv-input" min={cart?.start_date || beninToday()} value={cart?.end_date || ""} onChange={(e) => save({ ...cart!, end_date: e.target.value })} />
                  {errEl("end_date")}
                </div>
              </div>
              <div className={fieldCls("delivery_address")}>
                <label htmlFor="c-addr">Adresse ou lieu de livraison</label>
                <input id="c-addr" className="nv-input" autoComplete="street-address" value={f.delivery_address} onChange={(e) => set("delivery_address", e.target.value)} />
                {errEl("delivery_address")}
              </div>
              <div className={fieldCls("comment")}>
                <label htmlFor="c-com">Commentaire {lines.length ? "(facultatif)" : "— décrivez le matériel souhaité"}</label>
                <textarea id="c-com" className="nv-textarea" value={f.comment} maxLength={2000} onChange={(e) => set("comment", e.target.value)} />
                {errEl("comment")}
              </div>
            </section>

            <section className="nv-block" aria-labelledby="c-you">
              <h2 id="c-you">Vos coordonnées</h2>
              <input type="text" name="website" value={f.website} onChange={(e) => set("website", e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1 }} />
              <div className={fieldCls("client_name")}>
                <label htmlFor="c-name">Nom complet</label>
                <input id="c-name" className="nv-input" autoComplete="name" value={f.client_name} onChange={(e) => set("client_name", e.target.value)} />
                {errEl("client_name")}
              </div>
              <div className="nv-row">
                <div className={fieldCls("client_phone")}>
                  <label htmlFor="c-phone">Téléphone / WhatsApp</label>
                  <input id="c-phone" type="tel" className="nv-input" autoComplete="tel" value={f.client_phone} onChange={(e) => set("client_phone", e.target.value)} />
                  {errEl("client_phone")}
                </div>
                <div className={fieldCls("client_email")}>
                  <label htmlFor="c-email">E-mail (facultatif)</label>
                  <input id="c-email" type="email" className="nv-input" autoComplete="email" value={f.client_email} onChange={(e) => set("client_email", e.target.value)} />
                  {errEl("client_email")}
                </div>
              </div>
              <label className="nv-check">
                <input type="checkbox" checked={f.consent} onChange={(e) => set("consent", e.target.checked)} />
                <span>
                  J’accepte les{" "}
                  <Link href="/terms-condition" target="_blank" className="nv-link">
                    conditions d’utilisation
                  </Link>{" "}
                  et la transmission de mes coordonnées à cette agence pour traiter ma demande (
                  <Link href="/confidentialite" target="_blank" className="nv-link">
                    politique de confidentialité
                  </Link>
                  ).
                </span>
              </label>
              {errEl("consent")}
            </section>
          </div>

          <aside className="nv-aside" aria-label="Récapitulatif">
            <h2 style={{ fontSize: 18, fontWeight: 800 }}>Récapitulatif</h2>
            <div className="nv-recap">
              <div>
                <span>Références</span>
                <strong>{lines.length}</strong>
              </div>
              {estimate?.days > 1 && (
                <div>
                  <span>Durée</span>
                  <strong>{estimate.days} jours</strong>
                </div>
              )}
              <div>
                <span>Sous-total indicatif</span>
                <strong>{estimate ? (estimate.total ? fcfa(estimate.total) : "Sur devis") : "—"}</strong>
              </div>
              {estimate?.has_unknown && (
                <div>
                  <span>Articles sur devis</span>
                  <strong>À confirmer</strong>
                </div>
              )}
              <div>
                <span>Livraison, manutention, caution</span>
                <strong>À confirmer</strong>
              </div>
            </div>
            {err && <p className="nv-alert nv-alert-error">{err}</p>}
            <button type="submit" className="nv-btn nv-btn-gold nv-btn-block" disabled={busy}>
              {busy ? "Envoi…" : "Envoyer ma demande de devis"}
            </button>
            <p className="nv-muted" style={{ fontSize: 12, marginTop: 8 }}>
              Aucun paiement n’est demandé à cette étape. Compte NOLVA non obligatoire.
            </p>
          </aside>
        </form>
      </div>
    </main>
  );
}

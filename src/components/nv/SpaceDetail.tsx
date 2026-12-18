"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import useSWR from "swr";
import { RootState } from "@/store";
import {
  EVENT_TYPES,
  apiError,
  beninToday,
  fcfa,
  fieldErrors,
  frDate,
  mapsDirections,
  mapsEmbed,
  newIdempotencyKey,
  venuesApi,
  whatsappLink,
} from "@/lib/marketplace";
import { NvSpaceCard, spacePriceLabel } from "./Cards";
import Gallery from "./Gallery";
import MonthCalendar, { DAY_LABELS, DayStatus } from "./MonthCalendar";

function PackagePrice({ pkg }: { pkg: any }) {
  const pr = pkg.pricing || {};
  if (pr.is_quote) return <span className="nv-package-price">Sur devis</span>;
  return (
    <span className="nv-package-price">
      {pr.old_price ? <s style={{ color: "var(--nv-muted)", fontWeight: 500, marginRight: 6 }}>{fcfa(pr.old_price)}</s> : null}
      {fcfa(pr.price)}
      <small>{pkg.pricing_label}</small>
    </span>
  );
}

function PackageDetails({ pkg }: { pkg: any }) {
  const pr = pkg.pricing || {};
  return (
    <div style={{ fontSize: 14, marginTop: 8 }}>
      {pkg.description && <p className="nv-pre" style={{ marginBottom: 8 }}>{pkg.description}</p>}
      <p className="nv-muted" style={{ margin: "0 0 6px" }}>
        {[pkg.duration_label && `Durée : ${pkg.duration_label}`, pkg.capacity_label && `Capacité : ${pkg.capacity_label}`].filter(Boolean).join(" · ")}
      </p>
      {pkg.inclusions?.length > 0 && (
        <>
          <strong>Inclus</strong>
          <ul className="nv-list">
            {pkg.inclusions.map((i: any, k: number) => (
              <li key={k}>{[i.qty, i.unit, i.label].filter(Boolean).join(" ")}</li>
            ))}
          </ul>
        </>
      )}
      {pkg.mandatory_services?.length > 0 && (
        <>
          <strong>Services obligatoires (inclus dans le prix annoncé)</strong>
          <ul className="nv-list">
            {pkg.mandatory_services.map((s: any, k: number) => (
              <li key={k}>
                {s.label} — {fcfa(s.price)}
              </li>
            ))}
          </ul>
        </>
      )}
      {pkg.supplements?.length > 0 && (
        <>
          <strong>Suppléments à confirmer (non inclus)</strong>
          <ul className="nv-list">
            {pkg.supplements.map((s: any, k: number) => (
              <li key={k}>
                {s.label} — {s.mode === "quote" || s.price === null ? "sur devis" : `${fcfa(s.price)}${s.mode === "unit" && s.unit ? ` / ${s.unit}` : ""}`}
              </li>
            ))}
          </ul>
        </>
      )}
      {pkg.exclusions?.length > 0 && (
        <>
          <strong>Non compris</strong>
          <ul className="nv-list">
            {pkg.exclusions.map((s: string, k: number) => (
              <li key={k}>{s}</li>
            ))}
          </ul>
        </>
      )}
      {pkg.terms && <p className="nv-muted nv-pre" style={{ marginTop: 6 }}>{pkg.terms}</p>}
      {pr.promotion && (
        <p className="nv-alert nv-alert-success" style={{ marginTop: 8 }}>
          <strong>{pr.promotion.title}</strong>
          {pr.promotion.ends_at ? ` — jusqu’au ${frDate(pr.promotion.ends_at, { day: "numeric", month: "long" })}` : ""}
          {pr.promotion.conditions ? <><br />{pr.promotion.conditions}</> : null}
        </p>
      )}
    </div>
  );
}

const TERMS: [string, string][] = [
  ["deposit", "Acompte"],
  ["caution", "Caution"],
  ["hours", "Horaires"],
  ["cancellation", "Annulation"],
  ["overtime", "Dépassement horaire"],
  ["setup", "Montage / démontage"],
  ["restrictions", "Restrictions"],
];

export default function SpaceDetail({ slug }: { slug: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const { data, error, isLoading } = useSWR(["nv-space", slug], () => venuesApi.space(slug).then((r) => r.data), { revalidateOnFocus: false });
  const [pkgId, setPkgId] = useState<number | null>(null);
  const [compare, setCompare] = useState<number | null>(null);
  const [date, setDate] = useState<string>(sp?.get("date") || "");
  const [modal, setModal] = useState<null | "booking" | "custom">(null);

  useEffect(() => {
    if (data?.redirect) router.replace(`/salles/${data.redirect}`);
  }, [data, router]);

  const space = data?.space;
  const venue = data?.venue;
  const packages: any[] = space?.packages || [];
  useEffect(() => {
    if (packages.length && pkgId === null) {
      const fromUrl = Number(sp?.get("formule"));
      setPkgId(packages.find((p) => p.id === fromUrl)?.id ?? packages[0].id);
    }
  }, [packages, pkgId, sp]);

  const statuses = useMemo(() => {
    const out: Record<string, DayStatus> = {};
    for (const a of space?.availability || []) out[a.date] = a.status;
    return out;
  }, [space]);

  if (isLoading || data?.redirect) return <div className="nv-spinner" role="status" aria-label="Chargement" />;
  if (error || !space) {
    return (
      <main className="nv-scope nv-container nv-section">
        <div className="nv-empty">
          <p>Cette salle est introuvable ou n’est plus publiée.</p>
          <Link href="/salles" className="nv-btn nv-btn-violet">
            Voir les salles
          </Link>
        </div>
      </main>
    );
  }

  const pkg = packages.find((p) => p.id === pkgId) || null;
  const loc = space.location || {};
  const where = [loc.district, loc.city].filter(Boolean).join(", ");
  const directions = mapsDirections(loc.latitude, loc.longitude, loc.address ? `${loc.address}, ${loc.city || ""}` : null);
  const embed = mapsEmbed(loc.latitude, loc.longitude);
  const dateTxt = date ? frDate(date, { day: "numeric", month: "long", year: "numeric" }) : "[date à préciser]";
  const wa = whatsappLink(venue?.whatsapp || venue?.phone, `Bonjour, je souhaite des informations sur la salle ${space.name} vue sur NOLVA pour le ${dateTxt}.`);
  const minPrice = (() => {
    const priced = packages.filter((p) => !p.pricing?.is_quote && p.pricing?.price !== null);
    if (!priced.length) return packages.length ? { is_quote: true } : null;
    const best = priced.reduce((a, b) => (a.pricing.price <= b.pricing.price ? a : b));
    return { amount: best.pricing.price, unit: best.pricing_label, is_quote: false };
  })();
  const priceTxt = pkg ? (pkg.pricing?.is_quote ? "Sur devis" : `${fcfa(pkg.pricing.price)} ${pkg.pricing_label}`) : spacePriceLabel(minPrice);
  const eq = space.equipment || {};
  const terms = space.terms || {};
  const hasTerms = TERMS.some(([k]) => terms[k]);
  const availabilityTxt = date ? DAY_LABELS[statuses[date] || "unknown"] : "Disponibilité à confirmer";
  const canBook = packages.length > 0;

  const mainCta = (
    <button type="button" className="nv-btn nv-btn-gold" onClick={() => setModal(canBook ? "booking" : "custom")}>
      {canBook ? "Demander la réservation" : "Demander une offre personnalisée"}
    </button>
  );

  return (
    <main className="nv-scope nv-has-sticky" style={{ background: "#fff" }}>
      <div className="nv-container">
        <nav className="nv-breadcrumb" aria-label="Fil d’Ariane">
          <Link href="/salles">Salles</Link> ›{" "}
          {venue?.slug ? <Link href={`/etablissements/${venue.slug}`}>{venue.name}</Link> : venue?.name} › {space.name}
        </nav>
        <div className="nv-detail" style={{ paddingTop: 16, paddingBottom: 56 }}>
          <div>
            <Gallery media={space.media} title={space.name} />
            <header style={{ margin: "18px 0" }}>
              <div className="nv-flex" style={{ marginBottom: 6 }}>
                <span className="nv-badge">{space.space_type_label}</span>
                {space.is_outdoor && <span className="nv-badge">En plein air</span>}
                {venue?.is_verified && <span className="nv-badge nv-badge-gold">Vérifié par NOLVA</span>}
              </div>
              <h1 style={{ fontSize: "clamp(26px,3.4vw,36px)", fontWeight: 800, margin: "0 0 6px" }}>{space.name}</h1>
              <p className="nv-muted" style={{ margin: 0 }}>
                {venue?.slug ? (
                  <Link href={`/etablissements/${venue.slug}`} className="nv-link">
                    {venue.name}
                  </Link>
                ) : (
                  venue?.name
                )}
                {where ? ` · ${where}` : ""}
                {space.capacity_max ? ` · jusqu’à ${space.capacity_max} invités` : ""}
              </p>
              <p style={{ margin: "8px 0 0", fontWeight: 800, color: "var(--nv-violet)", fontSize: 18 }} className="d-lg-none">
                {spacePriceLabel(minPrice)}
              </p>
            </header>

            <section className="nv-block" aria-labelledby="s-desc">
              <h2 id="s-desc">Description</h2>
              <div className="nv-kv" style={{ marginBottom: 14 }}>
                {space.capacity_max && (
                  <div>
                    <span>Capacité maximale</span>
                    <strong>{space.capacity_max} pers.</strong>
                  </div>
                )}
                {space.capacity_banquet && (
                  <div>
                    <span>Banquet</span>
                    <strong>{space.capacity_banquet} pers.</strong>
                  </div>
                )}
                {space.capacity_theatre && (
                  <div>
                    <span>Théâtre</span>
                    <strong>{space.capacity_theatre} pers.</strong>
                  </div>
                )}
                {space.capacity_cocktail && (
                  <div>
                    <span>Cocktail</span>
                    <strong>{space.capacity_cocktail} pers.</strong>
                  </div>
                )}
                {space.surface_m2 && (
                  <div>
                    <span>Surface</span>
                    <strong>{space.surface_m2} m²</strong>
                  </div>
                )}
              </div>
              <p className="nv-muted" style={{ fontSize: 12 }}>Capacités déclarées par le gestionnaire.</p>
              {space.description && <p className="nv-pre">{space.description}</p>}
              {space.highlights?.length > 0 && (
                <ul className="nv-list" style={{ marginTop: 10 }}>
                  {space.highlights.map((h: string, i: number) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              )}
            </section>

            <section className="nv-block" aria-labelledby="s-eq">
              <h2 id="s-eq">Équipements et services</h2>
              <div className="nv-cols-3">
                <div>
                  <h3>Inclus</h3>
                  {eq.included?.length ? (
                    <ul className="nv-list">{eq.included.map((e: string) => <li key={e}>{e}</li>)}</ul>
                  ) : (
                    <p className="nv-muted">Non précisé</p>
                  )}
                </div>
                <div>
                  <h3>En supplément</h3>
                  {eq.extra?.length ? <ul className="nv-list">{eq.extra.map((e: string) => <li key={e}>{e}</li>)}</ul> : <p className="nv-muted">Aucun</p>}
                </div>
                <div>
                  <h3>Non disponibles</h3>
                  {eq.unavailable?.length ? <ul className="nv-list">{eq.unavailable.map((e: string) => <li key={e}>{e}</li>)}</ul> : <p className="nv-muted">Non précisé</p>}
                </div>
              </div>
            </section>

            <section className="nv-block" aria-labelledby="s-pkg" id="formules">
              <h2 id="s-pkg">Formules</h2>
              {packages.length === 0 ? (
                <p className="nv-muted">Aucune formule publiée : demandez une offre personnalisée au gestionnaire.</p>
              ) : (
                <div className="nv-packages" role="radiogroup" aria-label="Choisir une formule">
                  {packages.map((p) => (
                    <div key={p.id} className={`nv-package${pkgId === p.id ? " is-selected" : ""}`}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={pkgId === p.id}
                        onClick={() => setPkgId(p.id)}
                        style={{ all: "unset", display: "block", width: "100%", cursor: "pointer" }}
                      >
                        <div className="nv-package-head">
                          <h3>
                            {pkgId === p.id ? "● " : "○ "}
                            {p.name}
                          </h3>
                          <PackagePrice pkg={p} />
                        </div>
                      </button>
                      <PackageDetails pkg={p} />
                    </div>
                  ))}
                </div>
              )}
              {packages.length > 1 && (
                <div style={{ marginTop: 12 }}>
                  <label className="nv-label" htmlFor="cmp">
                    Comparer avec une autre formule
                  </label>
                  <select id="cmp" className="nv-select" value={compare ?? ""} onChange={(e) => setCompare(e.target.value ? Number(e.target.value) : null)}>
                    <option value="">— Choisir —</option>
                    {packages
                      .filter((p) => p.id !== pkgId)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                  {compare && pkg && (
                    <div className="nv-compare">
                      {[pkg, packages.find((p) => p.id === compare)].filter(Boolean).map((p: any) => (
                        <div key={p.id} className="nv-package">
                          <div className="nv-package-head">
                            <h3>{p.name}</h3>
                            <PackagePrice pkg={p} />
                          </div>
                          <PackageDetails pkg={p} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>

            <section className="nv-block" aria-labelledby="s-cal">
              <h2 id="s-cal">Calendrier</h2>
              <p className="nv-muted" style={{ marginTop: -4 }}>
                Choisir une date envoie une demande : la disponibilité doit être confirmée par le gestionnaire.
              </p>
              <MonthCalendar statuses={statuses} selected={date} onSelect={setDate} />
              {date && (
                <p style={{ marginTop: 10 }}>
                  <strong>{frDate(date, { weekday: "long", day: "numeric", month: "long" })}</strong> : {availabilityTxt}
                </p>
              )}
            </section>

            <section className="nv-block" aria-labelledby="s-map">
              <h2 id="s-map">Emplacement</h2>
              {loc.address || where ? <p>{[loc.address, where].filter(Boolean).join(", ")}</p> : <p className="nv-muted">Adresse à préciser</p>}
              {loc.access_notes && <p className="nv-muted">{loc.access_notes}</p>}
              {embed ? <iframe className="nv-map" src={embed} title={`Carte : ${space.name}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" /> : null}
              {directions ? (
                <a href={directions} target="_blank" rel="noopener noreferrer" className="nv-btn nv-btn-outline" style={{ marginTop: 10 }}>
                  Itinéraire
                </a>
              ) : (
                <p className="nv-muted">Adresse à préciser</p>
              )}
            </section>

            {hasTerms && (
              <section className="nv-block" aria-labelledby="s-terms">
                <h2 id="s-terms">Conditions de location</h2>
                <dl style={{ margin: 0 }}>
                  {TERMS.filter(([k]) => terms[k]).map(([k, l]) => (
                    <div key={k} style={{ marginBottom: 8 }}>
                      <dt style={{ fontWeight: 700 }}>{l}</dt>
                      <dd style={{ margin: 0 }} className="nv-pre">
                        {terms[k]}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            <section className="nv-block" aria-label="Demander">
              <div className="nv-flex">
                {mainCta}
                {canBook && (
                  <button type="button" className="nv-btn nv-btn-outline" onClick={() => setModal("custom")}>
                    Demander une offre personnalisée
                  </button>
                )}
                {wa && (
                  <a href={wa} target="_blank" rel="noopener noreferrer" className="nv-btn nv-whatsapp">
                    WhatsApp
                  </a>
                )}
              </div>
            </section>

            {data.other_spaces?.length > 0 && (
              <section style={{ marginTop: 32 }} aria-labelledby="s-others">
                <h2 id="s-others" style={{ fontSize: 22, fontWeight: 800 }}>
                  Autres salles de {venue?.name}
                </h2>
                <div className="nv-grid nv-grid-3" style={{ marginTop: 14 }}>
                  {data.other_spaces.map((s: any) => (
                    <NvSpaceCard key={s.id} space={s} />
                  ))}
                </div>
              </section>
            )}
          </div>

          <aside className="nv-aside nv-aside-desktop" aria-label="Réservation">
            <div className="nv-muted" style={{ fontSize: 13 }}>
              {pkg ? `Prix de la formule — ${pkg.name}` : "Prix indicatif"}
            </div>
            <div className="nv-price-big">{priceTxt}</div>
            {pkg?.pricing?.old_price ? <div className="nv-muted"><s>{fcfa(pkg.pricing.old_price)}</s></div> : null}
            {pkg?.supplements?.length > 0 && (
              <div className="nv-muted" style={{ fontSize: 13, marginTop: 4 }}>
                <strong>Suppléments à confirmer</strong> (non inclus, non additionnés) : {pkg.supplements.map((x: any) => x.label).join(", ")}
              </div>
            )}
            <div className="nv-field" style={{ marginTop: 12, marginBottom: 0 }}>
              <label htmlFor="aside-date">Date souhaitée</label>
              <input id="aside-date" type="date" className="nv-input" min={beninToday()} value={date} onChange={(e) => setDate(e.target.value)} />
              <small>{availabilityTxt}</small>
            </div>
            {mainCta}
            {canBook && (
              <button type="button" className="nv-btn nv-btn-outline" onClick={() => setModal("custom")}>
                Demander une offre personnalisée
              </button>
            )}
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" className="nv-btn nv-whatsapp">
                WhatsApp
              </a>
            )}
            {venue?.response_hours && <p className="nv-muted" style={{ fontSize: 12, marginTop: 10 }}>Réponse : {venue.response_hours}</p>}
          </aside>
        </div>
      </div>

      <div className="nv-sticky-cta">
        <div className="nv-sticky-price">
          {pkg ? `Prix de la formule · ${pkg.name}` : "Prix indicatif"}
          <strong>{priceTxt}</strong>
          {pkg?.supplements?.length > 0 && <span style={{ display: "block", fontSize: 11 }}>+ suppléments à confirmer</span>}
        </div>
        <button type="button" className="nv-btn nv-btn-gold" onClick={() => setModal(canBook ? "booking" : "custom")}>
          {canBook ? "Demander la réservation" : "Demander une offre"}
        </button>
      </div>

      {modal && (
        <RequestModal
          kind={modal}
          slug={space.slug}
          space={space}
          venue={venue}
          packages={packages}
          initialPackageId={pkgId}
          initialDate={date}
          onClose={() => setModal(null)}
        />
      )}
    </main>
  );
}

function RequestModal({
  kind,
  slug,
  space,
  venue,
  packages,
  initialPackageId,
  initialDate,
  onClose,
}: {
  kind: "booking" | "custom";
  slug: string;
  space: any;
  venue: any;
  packages: any[];
  initialPackageId: number | null;
  initialDate: string;
  onClose: () => void;
}) {
  const user: any = useSelector((s: RootState) => s.auth.user);
  const [step, setStep] = useState<"form" | "recap" | "done">("form");
  const [idem] = useState(newIdempotencyKey);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<any>(null);
  const [f, setF] = useState<any>({
    package_id: kind === "booking" ? initialPackageId : initialPackageId || "",
    event_date: initialDate,
    time_start: "",
    time_end: "",
    guests: "",
    event_type: "",
    client_name: [user?.firstName || user?.first_name, user?.lastName || user?.last_name].filter(Boolean).join(" "),
    client_phone: user?.phone || "",
    client_email: user?.email || "",
    message: "",
    custom_needs: "",
    consent: false,
    website: "",
  });
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }));
  const pkg = packages.find((p) => p.id === Number(f.package_id));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && step !== "done" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, step]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (kind === "booking" && !f.package_id) e.package_id = "Choisissez une formule.";
    if (!f.event_date) e.event_date = "Choisissez une date.";
    else if (f.event_date < beninToday()) e.event_date = "La date choisie est déjà passée.";
    if (!Number(f.guests) || Number(f.guests) < 1) e.guests = "Indiquez le nombre d’invités.";
    if (!f.event_type) e.event_type = "Précisez le type d’événement.";
    if (!f.client_name.trim()) e.client_name = "Indiquez votre nom.";
    if (f.client_phone.replace(/\D/g, "").length < 8) e.client_phone = "Numéro de téléphone invalide.";
    if (f.client_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.client_email)) e.client_email = "Adresse e-mail invalide.";
    if (kind === "custom" && !f.custom_needs.trim() && !f.message.trim()) e.custom_needs = "Décrivez la durée, le budget ou les services souhaités.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const send = async () => {
    if (!f.consent) {
      setErrors({ consent: "Vous devez accepter le traitement de votre demande." });
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const res = await venuesApi.request(slug, {
        ...f,
        kind,
        package_id: f.package_id ? Number(f.package_id) : null,
        guests: Number(f.guests),
        idempotency_key: idem,
      });
      setResult(res.data);
      setStep("done");
    } catch (e: any) {
      const fe = fieldErrors(e);
      setErrors(fe);
      setErr(apiError(e));
      if (Object.keys(fe).some((k) => k !== "consent")) setStep("form");
    } finally {
      setBusy(false);
    }
  };

  const fieldCls = (k: string) => `nv-field${errors[k] ? " has-error" : ""}`;
  const errEl = (k: string) => (errors[k] ? <span className="nv-error" id={`e-${k}`}>{errors[k]}</span> : null);

  return (
    <div className="nv-modal-backdrop nv-scope" onClick={() => step !== "done" && onClose()}>
      <div className="nv-modal" role="dialog" aria-modal="true" aria-labelledby="rq-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="nv-modal-close" onClick={onClose} aria-label="Fermer">
          ×
        </button>
        {step === "done" ? (
          <div>
            <h2 id="rq-title">Demande envoyée</h2>
            <p className="nv-alert nv-alert-success">Demande envoyée. Le gestionnaire doit encore confirmer la disponibilité.</p>
            <div className="nv-recap">
              <div>
                <span>Référence</span>
                <strong>{result?.reference}</strong>
              </div>
              <div>
                <span>Salle</span>
                <strong>{space.name}</strong>
              </div>
              <div>
                <span>Statut</span>
                <strong>Reçue</strong>
              </div>
            </div>
            <p className="nv-muted" style={{ fontSize: 14 }}>
              Conservez ce lien pour suivre votre demande et répondre à l’offre du gestionnaire.
            </p>
            <div className="nv-flex">
              <Link href={`/suivi/salle/${result?.reference}?token=${result?.token}`} className="nv-btn nv-btn-violet">
                Suivre ma demande
              </Link>
              <button type="button" className="nv-btn nv-btn-outline" onClick={onClose}>
                Fermer
              </button>
            </div>
          </div>
        ) : step === "recap" ? (
          <div>
            <h2 id="rq-title">Vérifiez votre demande</h2>
            <div className="nv-recap">
              <div>
                <span>Établissement</span>
                <strong>{venue?.name}</strong>
              </div>
              <div>
                <span>Salle</span>
                <strong>{space.name}</strong>
              </div>
              <div>
                <span>Formule</span>
                <strong>{pkg ? pkg.name : "Offre personnalisée"}</strong>
              </div>
              {pkg && (
                <div>
                  <span>Prix de la formule</span>
                  <strong>{pkg.pricing?.is_quote ? "Sur devis" : `${fcfa(pkg.pricing.price)} ${pkg.pricing_label}`}</strong>
                </div>
              )}
              {pkg?.supplements?.length > 0 && (
                <div>
                  <span>Suppléments</span>
                  <strong>À confirmer, non inclus</strong>
                </div>
              )}
              <div>
                <span>Date</span>
                <strong>
                  {frDate(f.event_date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                  {f.time_start ? ` · ${f.time_start}${f.time_end ? `–${f.time_end}` : ""}` : ""}
                </strong>
              </div>
              <div>
                <span>Invités</span>
                <strong>{f.guests}</strong>
              </div>
              <div>
                <span>Type d’événement</span>
                <strong>{f.event_type}</strong>
              </div>
              <div>
                <span>Vos coordonnées</span>
                <strong>
                  {f.client_name} · {f.client_phone}
                  {f.client_email ? ` · ${f.client_email}` : ""}
                </strong>
              </div>
            </div>
            <label className={`nv-check${errors.consent ? " has-error" : ""}`}>
              <input type="checkbox" checked={f.consent} onChange={(e) => set("consent", e.target.checked)} />
              <span>
                J’accepte que mes coordonnées soient transmises au gestionnaire de cette salle pour traiter ma demande (
                <Link href="/terms-condition" target="_blank" className="nv-link">
                  CGU
                </Link>{" "}
                et{" "}
                <Link href="/confidentialite" target="_blank" className="nv-link">
                  confidentialité
                </Link>
                ).
              </span>
            </label>
            {errEl("consent")}
            {err && <p className="nv-alert nv-alert-error" style={{ marginTop: 10 }}>{err}</p>}
            <p className="nv-muted" style={{ fontSize: 13, marginTop: 10 }}>
              Il s’agit d’une demande : aucune réservation ni paiement n’est confirmé à ce stade.
            </p>
            <div className="nv-wizard-foot">
              <button type="button" className="nv-btn nv-btn-outline" onClick={() => setStep("form")}>
                Modifier
              </button>
              <button type="button" className="nv-btn nv-btn-gold" onClick={send} disabled={busy}>
                {busy ? "Envoi…" : "Envoyer la demande"}
              </button>
            </div>
          </div>
        ) : (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (validate()) setStep("recap");
            }}
          >
            <h2 id="rq-title">{kind === "booking" ? "Demander la réservation" : "Demander une offre personnalisée"}</h2>
            <p className="nv-muted" style={{ marginTop: -6 }}>
              {venue?.name} · <strong>{space.name}</strong>
            </p>
            {err && <p className="nv-alert nv-alert-error">{err}</p>}
            {/* Pot de miel anti-robots (invisible) */}
            <input type="text" name="website" value={f.website} onChange={(e) => set("website", e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1 }} />
            {packages.length > 0 && (
              <div className={fieldCls("package_id")}>
                <label htmlFor="rq-pkg">Formule{kind === "custom" ? " (facultatif)" : ""}</label>
                <select id="rq-pkg" className="nv-select" value={f.package_id ?? ""} onChange={(e) => set("package_id", e.target.value ? Number(e.target.value) : "")}>
                  {kind === "custom" && <option value="">Aucune formule précise</option>}
                  {packages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.pricing?.is_quote ? "sur devis" : `${fcfa(p.pricing.price)} ${p.pricing_label}`}
                    </option>
                  ))}
                </select>
                {errEl("package_id")}
              </div>
            )}
            <div className="nv-row">
              <div className={fieldCls("event_date")}>
                <label htmlFor="rq-date">Date de l’événement</label>
                <input id="rq-date" type="date" className="nv-input" min={beninToday()} value={f.event_date} onChange={(e) => set("event_date", e.target.value)} />
                {errEl("event_date")}
              </div>
              <div className={fieldCls("guests")}>
                <label htmlFor="rq-guests">Nombre d’invités</label>
                <input id="rq-guests" type="number" min={1} inputMode="numeric" className="nv-input" value={f.guests} onChange={(e) => set("guests", e.target.value)} />
                {errEl("guests")}
                {space.capacity_max && Number(f.guests) > space.capacity_max && (
                  <small className="nv-error">Au-delà de la capacité déclarée ({space.capacity_max}).</small>
                )}
              </div>
            </div>
            <div className="nv-row">
              <div className="nv-field">
                <label htmlFor="rq-ts">Heure de début (facultatif)</label>
                <input id="rq-ts" type="time" className="nv-input" value={f.time_start} onChange={(e) => set("time_start", e.target.value)} />
              </div>
              <div className="nv-field">
                <label htmlFor="rq-te">Heure de fin (facultatif)</label>
                <input id="rq-te" type="time" className="nv-input" value={f.time_end} onChange={(e) => set("time_end", e.target.value)} />
              </div>
            </div>
            <div className={fieldCls("event_type")}>
              <label htmlFor="rq-type">Type d’événement</label>
              <select id="rq-type" className="nv-select" value={f.event_type} onChange={(e) => set("event_type", e.target.value)}>
                <option value="">— Choisir —</option>
                {EVENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              {errEl("event_type")}
            </div>
            {kind === "custom" && (
              <div className={fieldCls("custom_needs")}>
                <label htmlFor="rq-needs">Votre besoin (durée, budget, services souhaités)</label>
                <textarea id="rq-needs" className="nv-textarea" value={f.custom_needs} onChange={(e) => set("custom_needs", e.target.value)} maxLength={2000} />
                {errEl("custom_needs")}
              </div>
            )}
            <div className={fieldCls("client_name")}>
              <label htmlFor="rq-name">Nom complet</label>
              <input id="rq-name" className="nv-input" autoComplete="name" value={f.client_name} onChange={(e) => set("client_name", e.target.value)} />
              {errEl("client_name")}
            </div>
            <div className="nv-row">
              <div className={fieldCls("client_phone")}>
                <label htmlFor="rq-phone">Téléphone</label>
                <input id="rq-phone" type="tel" className="nv-input" autoComplete="tel" placeholder="+229 01 …" value={f.client_phone} onChange={(e) => set("client_phone", e.target.value)} />
                {errEl("client_phone")}
              </div>
              <div className={fieldCls("client_email")}>
                <label htmlFor="rq-email">E-mail (facultatif)</label>
                <input id="rq-email" type="email" className="nv-input" autoComplete="email" value={f.client_email} onChange={(e) => set("client_email", e.target.value)} />
                {errEl("client_email")}
              </div>
            </div>
            <div className="nv-field">
              <label htmlFor="rq-msg">Message (facultatif)</label>
              <textarea id="rq-msg" className="nv-textarea" value={f.message} onChange={(e) => set("message", e.target.value)} maxLength={2000} />
            </div>
            <div className="nv-wizard-foot">
              <button type="button" className="nv-btn nv-btn-outline" onClick={onClose}>
                Annuler
              </button>
              <button type="submit" className="nv-btn nv-btn-violet">
                Vérifier ma demande
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

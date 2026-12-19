"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { apiError, fcfa, frDate, mediaSrc, myAgencyApi } from "@/lib/marketplace";
import { useRequireAuth } from "../../useRequireAuth";
import { Toast } from "../fields";
import { AgencyInsights } from "../Insights";
import AgencyForm from "./AgencyForm";
import CatalogueTab, { PRODUCT_STATUS, useCategories } from "./CatalogueTab";
import ProductEditor from "./ProductEditor";
import PacksPromosTab from "./PacksPromosTab";
import RentalRequestsTab, { RENTAL_STATUS_CLASS } from "./RentalRequestsTab";
import { ClientsTab, PlanningTab, RentalSettingsTab, RentalStatsTab, StockTab } from "./OpsTabs";

const TABS: [string, string][] = [
  ["apercu", "Vue d’ensemble"],
  ["vitrine", "Ma vitrine"],
  ["catalogue", "Catalogue"],
  ["packs", "Packs & promotions"],
  ["demandes", "Demandes & devis"],
  ["planning", "Locations & planning"],
  ["stocks", "Stocks"],
  ["clients", "Clients"],
  ["statistiques", "Statistiques"],
  ["parametres", "Paramètres"],
];

const ICONS: Record<string, string> = {
  apercu: "fi-rr-apps",
  vitrine: "fi-rr-shop",
  catalogue: "fi-rr-box-alt",
  packs: "fi-rr-tags",
  demandes: "fi-rr-inbox",
  planning: "fi-rr-calendar",
  stocks: "fi-rr-boxes",
  clients: "fi-rr-users",
  statistiques: "fi-rr-chart-line-up",
  parametres: "fi-rr-settings",
};

const STEPS: [string, string][] = [
  ["A", "Identité professionnelle"],
  ["B", "Apparence de la vitrine"],
  ["C", "Premier article ou pack"],
  ["D", "Vérification et publication"],
];

export default function AgencyDashboard() {
  const ready = useRequireAuth();
  if (!ready) {
    return (
      <Shell>
        <p className="nv-muted">Chargement…</p>
      </Shell>
    );
  }
  return <Dashboard />;
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="nv-scope nv-bg-lavender" style={{ minHeight: "70vh" }}>
      <div className="nv-container nv-section" style={{ paddingTop: 28 }}>
        {children}
      </div>
    </div>
  );
}

function Dashboard() {
  const pathname = usePathname() || "/espace-location";
  const params = useSearchParams();
  const tab = TABS.some(([k]) => k === params.get("tab")) ? (params.get("tab") as string) : "apercu";
  const requestId = Number(params.get("id")) || null;

  const [agency, setAgency] = useState<any | undefined>(undefined);
  const [overview, setOverview] = useState<any | null>(null);
  const [days, setDays] = useState(30);
  const [wizard, setWizard] = useState<boolean | null>(null);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [editProduct, setEditProduct] = useState<number | "new" | null>(null);
  const [intent, setIntent] = useState<string | null>(null);

  const notify = useCallback((ok: boolean, text: string) => setToast({ ok, text }), []);
  const go = useCallback(
    (next: string, extra: Record<string, string | number | null> = {}) => {
      const sp = new URLSearchParams();
      if (next !== "apercu") sp.set("tab", next);
      for (const [k, v] of Object.entries(extra)) if (v !== null && v !== undefined) sp.set(k, String(v));
      window.history.replaceState(null, "", `${pathname}${sp.toString() ? `?${sp}` : ""}`);
      if (next !== "catalogue") setEditProduct(null);
    },
    [pathname]
  );

  const loadAgency = useCallback(async () => {
    const r = await myAgencyApi.get();
    setAgency(r.data.agency);
    return r.data.agency;
  }, []);
  const loadOverview = useCallback(() => myAgencyApi.dashboard({ days }).then((r) => setOverview(r.data)).catch(() => null), [days]);

  useEffect(() => {
    loadAgency()
      .then((a) => setWizard(!a || (a.role === "owner" && a.status !== "published" && !a.published_at)))
      .catch((e) => setLoadErr(apiError(e)));
  }, [loadAgency]);
  useEffect(() => {
    if (agency) loadOverview();
  }, [agency?.id, loadOverview]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = document.querySelector<HTMLElement>(".nv-dash-menu button.is-active");
    const menu = el?.parentElement;
    if (el && menu && menu.scrollWidth > menu.clientWidth) menu.scrollTo({ left: el.getBoundingClientRect().left - menu.getBoundingClientRect().left + menu.scrollLeft - 16, behavior: "smooth" });
  }, [tab, wizard]);

  if (loadErr) {
    return (
      <Shell>
        <p className="nv-alert nv-alert-error">{loadErr}</p>
      </Shell>
    );
  }
  if (agency === undefined || wizard === null) {
    return (
      <Shell>
        <p className="nv-muted">Chargement de votre espace…</p>
      </Shell>
    );
  }

  if (wizard) {
    return (
      <Shell>
        <Toast msg={toast} onClose={() => setToast(null)} />
        <Wizard
          agency={agency}
          setAgency={setAgency}
          notify={notify}
          onFinish={async () => {
            await loadAgency();
            setWizard(false);
            go("apercu");
          }}
        />
      </Shell>
    );
  }

  const reloadAll = async () => {
    await loadAgency();
    loadOverview();
  };
  const unread = overview?.unread || 0;

  return (
    <Shell>
      <Toast msg={toast} onClose={() => setToast(null)} />
      <div className="nv-dash-title">
        <div>
          <p className="nv-muted" style={{ margin: 0, fontSize: 13 }}>
            Mon agence de location
          </p>
          <h1>{agency.name}</h1>
        </div>
        <div className="nv-flex" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span className={`nv-badge ${agency.status === "published" ? "nv-badge-success" : "nv-badge-warn"}`}>{agency.status === "published" ? "Vitrine publiée" : "Brouillon"}</span>
          {agency.has_pending_changes && <span className="nv-badge nv-badge-gold">Modifications non publiées</span>}
          {agency.status === "published" && (
            <a className="nv-btn nv-btn-outline nv-btn-sm" href={`/prestataires/location/${agency.slug}`} target="_blank" rel="noreferrer">
              Ouvrir ma vitrine
            </a>
          )}
        </div>
      </div>
      <div className="nv-dash">
        <nav className="nv-dash-menu" aria-label="Menu de l’agence">
          {TABS.map(([k, label]) => (
            <button key={k} type="button" className={tab === k ? "is-active" : ""} aria-current={tab === k ? "page" : undefined} onClick={() => { setIntent(null); go(k); }}>
              <i className={`fi ${ICONS[k]}`} aria-hidden="true" />
              {label}
              {k === "demandes" && unread > 0 && <span className="nv-count">{unread}</span>}
            </button>
          ))}
        </nav>
        <section style={{ minWidth: 0 }}>
          {tab === "apercu" && (
            <Overview
              overview={overview}
              agency={agency}
              days={days}
              setDays={setDays}
              go={go}
              onAction={(a) => {
                setIntent(a);
                if (a === "product") {
                  go("catalogue");
                  setEditProduct("new");
                } else if (a === "pack") go("packs");
                else if (a === "block") go("planning");
              }}
            />
          )}
          {tab === "vitrine" && <VitrineTab agency={agency} setAgency={setAgency} notify={notify} reload={reloadAll} />}
          {tab === "catalogue" && <CatalogueTab notify={notify} editId={editProduct} setEditId={setEditProduct} onChanged={reloadAll} />}
          {tab === "packs" && <PacksPromosTab notify={notify} onChanged={loadOverview} openNewPack={intent === "pack"} />}
          {tab === "demandes" && <RentalRequestsTab notify={notify} openId={requestId} setOpenId={(id) => go("demandes", { id })} onChanged={loadOverview} />}
          {tab === "planning" && <PlanningTab notify={notify} onOpenRequest={(id) => go("demandes", { id })} openBlockForm={intent === "block"} />}
          {tab === "stocks" && <StockTab notify={notify} />}
          {tab === "clients" && <ClientsTab notify={notify} onOpenRequest={(id) => go("demandes", { id })} />}
          {tab === "statistiques" && <RentalStatsTab notify={notify} />}
          {tab === "parametres" && <RentalSettingsTab agency={agency} setAgency={setAgency} notify={notify} reload={reloadAll} />}
        </section>
      </div>
    </Shell>
  );
}

/* ─────────────────────────── Vue d'ensemble ─────────────────────────── */

const TODAY_BLOCKS: [string, string, string][] = [
  ["new_requests", "Nouvelles demandes", "Répondre"],
  ["quotes_waiting", "Devis sans réponse", "Relancer"],
  ["negotiating", "À négocier", "Ouvrir"],
  ["to_prepare", "Réservations à préparer", "Préparer"],
  ["deliveries", "Livraisons aujourd’hui / demain", "Ouvrir"],
  ["returns", "Retours attendus", "Ouvrir"],
];

function Overview({ overview, agency, days, setDays, go, onAction }: { overview: any; agency: any; days: number; setDays: (n: number) => void; go: (t: string, e?: any) => void; onAction: (a: string) => void }) {
  if (!overview) return <p className="nv-muted">Chargement…</p>;
  const t = overview.today || {};
  const total = TODAY_BLOCKS.reduce((n, [k]) => n + (t[k]?.length || 0), 0);
  return (
    <div>
      {agency.missing?.length > 0 && agency.status !== "published" && <div className="nv-alert nv-alert-warn">Pour publier votre vitrine : {agency.missing.join(", ")}.</div>}
      <div className="nv-block">
        <h2 style={{ marginTop: 0, fontSize: 20, fontWeight: 800 }}>Accès rapide</h2>
        <div className="nv-flex" style={{ gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="nv-btn nv-btn-gold" onClick={() => onAction("product")}>
            Ajouter un article
          </button>
          <button type="button" className="nv-btn nv-btn-violet" onClick={() => onAction("pack")}>
            Créer un pack
          </button>
          <button type="button" className="nv-btn nv-btn-violet" onClick={() => go("demandes")}>
            Répondre à une demande
          </button>
          <button type="button" className="nv-btn nv-btn-violet" onClick={() => onAction("block")}>
            Bloquer une date
          </button>
          {agency.status === "published" ? (
            <a className="nv-btn nv-btn-outline" href={`/prestataires/location/${agency.slug}`} target="_blank" rel="noreferrer">
              Ouvrir ma vitrine
            </a>
          ) : (
            <button type="button" className="nv-btn nv-btn-outline" onClick={() => go("vitrine")}>
              Préparer ma vitrine
            </button>
          )}
        </div>
      </div>

      <div className="nv-block">
        <h2 style={{ marginTop: 0, fontSize: 20, fontWeight: 800 }}>À traiter aujourd’hui {total > 0 && <span className="nv-badge nv-badge-gold">{total}</span>}</h2>
        {!total ? (
          <p className="nv-muted">Rien à traiter pour le moment.</p>
        ) : (
          TODAY_BLOCKS.filter(([k]) => t[k]?.length).map(([k, label, cta]) => (
            <div key={k} style={{ marginBottom: 12 }}>
              <h3 style={{ fontSize: 15, margin: "8px 0" }}>
                {label} ({t[k].length})
              </h3>
              <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {t[k].slice(0, 6).map((r: any) => (
                  <li key={r.id} className="nv-between" style={{ gap: 8, padding: "8px 0", borderBottom: "1px solid var(--nv-line)", flexWrap: "wrap" }}>
                    <span>
                      <strong>{r.reference}</strong> — {r.client_name}{" "}
                      <span className="nv-muted">
                        · {frDate(r.start_date, { day: "numeric", month: "short" })} → {frDate(r.end_date, { day: "numeric", month: "short" })}
                      </span>
                    </span>
                    <span className="nv-flex" style={{ gap: 6, alignItems: "center" }}>
                      <span className={`nv-badge ${RENTAL_STATUS_CLASS[r.status]}`}>{r.status_label}</span>
                      <button type="button" className="nv-btn nv-btn-violet nv-btn-sm" onClick={() => go("demandes", { id: r.id })}>
                        {cta}
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>

      {["owner", "reader"].includes(agency.role) && (
        <>
          <h2 style={{ margin: "22px 0 10px", fontSize: 20, fontWeight: 800 }}>Performances</h2>
          <AgencyInsights onRequests={() => go("demandes")} />
        </>
      )}

      <div className="nv-between" style={{ margin: "18px 0 8px", flexWrap: "wrap", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Activité commerciale</h2>
        <label className="nv-flex" style={{ gap: 6, alignItems: "center" }}>
          <span className="nv-muted">Période</span>
          <select className="nv-select" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Période">
            <option value={7}>7 jours</option>
            <option value={30}>30 jours</option>
            <option value={90}>90 jours</option>
          </select>
        </label>
      </div>
      <div className="nv-stats">
        <div className="nv-stat">
          <span>Demandes reçues</span>
          <strong>{overview.activity.requests_received}</strong>
        </div>
        <div className="nv-stat">
          <span>Devis envoyés</span>
          <strong>{overview.activity.quotes_sent}</strong>
        </div>
        <div className="nv-stat">
          <span>Devis acceptés</span>
          <strong>{overview.activity.quotes_accepted}</strong>
        </div>
        <div className="nv-stat">
          <span>Locations confirmées</span>
          <strong>{overview.activity.rentals_confirmed}</strong>
        </div>
      </div>

      <h2 style={{ margin: "18px 0 8px", fontSize: 20, fontWeight: 800 }}>Indicateurs financiers</h2>
      <p className="nv-hint" style={{ marginTop: 0 }}>Montants séparés par statut : ils ne sont jamais additionnés. Une demande ou un devis envoyé n’est pas une vente.</p>
      <div className="nv-stats">
        <div className="nv-stat">
          <span>Estimé — demandes en cours</span>
          <strong>{fcfa(overview.finance.estimated_open_requests) || "0 FCFA"}</strong>
        </div>
        <div className="nv-stat">
          <span>Devis acceptés</span>
          <strong>{fcfa(overview.finance.accepted_quotes) || "0 FCFA"}</strong>
        </div>
        <div className="nv-stat">
          <span>Réellement encaissé</span>
          <strong>{overview.finance.collected_recorded ? fcfa(overview.finance.collected) : "Non renseigné"}</strong>
        </div>
      </div>

      <h2 style={{ margin: "18px 0 8px", fontSize: 20, fontWeight: 800 }}>Catalogue</h2>
      <div className="nv-stats">
        <button type="button" className="nv-stat" onClick={() => go("catalogue")}>
          <span>Articles actifs</span>
          <strong>{overview.catalogue.active}</strong>
        </button>
        <button type="button" className="nv-stat" onClick={() => go("catalogue")}>
          <span>Brouillons</span>
          <strong>{overview.catalogue.drafts}</strong>
        </button>
        <button type="button" className="nv-stat" onClick={() => go("catalogue")}>
          <span>Masqués</span>
          <strong>{overview.catalogue.hidden}</strong>
        </button>
        <button type="button" className="nv-stat" onClick={() => go("stocks")}>
          <span>Alertes de stock</span>
          <strong>{overview.catalogue.stock_alerts.length}</strong>
        </button>
      </div>
      {overview.catalogue.stock_alerts.length > 0 && <p className="nv-alert nv-alert-warn" style={{ marginTop: 10 }}>Rupture : {overview.catalogue.stock_alerts.map((p: any) => p.name).join(", ")}</p>}
    </div>
  );
}

/* ─────────────────────────── Ma vitrine ─────────────────────────── */

function usePreviewExtra(agencyId?: number) {
  const { categories } = useCategories();
  const [products, setProducts] = useState<any[]>([]);
  const [packs, setPacks] = useState<any[]>([]);
  useEffect(() => {
    if (!agencyId) return;
    myAgencyApi.products({ status: "published", per_page: 50, sort: "name" }).then((r) => setProducts(r.data.data || [])).catch(() => null);
    myAgencyApi.packs().then((r) => setPacks(r.data.data || [])).catch(() => null);
  }, [agencyId]);
  return { categories, products, packs };
}

function VitrineTab({ agency, setAgency, notify, reload }: { agency: any; setAgency: (a: any) => void; notify: (ok: boolean, t: string) => void; reload: () => Promise<any> }) {
  const { categories, products, packs } = usePreviewExtra(agency?.id);
  const [missing, setMissing] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const published = agency.status === "published";
  const featuredIds: number[] = (agency.pending_changes?.featured_product_ids ? JSON.parse(agency.pending_changes.featured_product_ids) : agency.featured_product_ids) || [];
  const extra = useMemo(
    () => ({
      categories: categories.filter((c) => c.is_visible && c.product_count > 0).map((c) => ({ id: c.id, label: c.label, count: c.product_count })),
      featured: (featuredIds.length ? products.filter((p) => featuredIds.includes(p.id)) : products).slice(0, 8),
      packs: packs.filter((p) => p.status === "published"),
      products,
    }),
    [categories, products, packs, featuredIds]
  );

  const run = async (fn: () => Promise<any>, resetForm = false) => {
    setBusy(true);
    try {
      const r = await fn();
      notify(true, r.data.message);
      setMissing([]);
      await reload();
      if (resetForm) setFormKey((k) => k + 1);
    } catch (e: any) {
      if (Array.isArray(e?.response?.data?.missing)) setMissing(e.response.data.missing);
      notify(false, apiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="nv-between" style={{ marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Ma vitrine</h2>
        <div className="nv-flex" style={{ gap: 8, flexWrap: "wrap" }}>
          {published ? (
            <>
              <button type="button" className="nv-btn nv-btn-gold" disabled={busy || !agency.has_pending_changes} onClick={() => run(() => myAgencyApi.publishChanges())}>
                Publier les modifications
              </button>
              <button type="button" className="nv-btn nv-btn-outline" disabled={busy || !agency.has_pending_changes} onClick={() => window.confirm("Abandonner les modifications non publiées ?") && run(() => myAgencyApi.discardChanges(), true)}>
                Abandonner le brouillon
              </button>
              <button type="button" className="nv-btn nv-btn-ghost" disabled={busy || !agency.can_revert} onClick={() => window.confirm("Revenir à la version précédente de la vitrine ?") && run(() => myAgencyApi.revert(), true)}>
                Revenir à la version précédente
              </button>
            </>
          ) : (
            <button type="button" className="nv-btn nv-btn-gold" disabled={busy} onClick={() => run(() => myAgencyApi.publish())}>
              Publier ma vitrine
            </button>
          )}
        </div>
      </div>
      {published && (
        <p className={`nv-alert ${agency.has_pending_changes ? "nv-alert-warn" : "nv-alert-success"}`}>
          {agency.has_pending_changes ? "Des modifications sont enregistrées en brouillon : elles deviendront visibles après « Publier les modifications »." : "La vitrine publique est à jour."}
        </p>
      )}
      {missing.length > 0 && <div className="nv-alert nv-alert-warn">À compléter : {missing.join(", ")}</div>}
      <div className="nv-block">
        <AgencyForm key={formKey} agency={agency} onSaved={setAgency} previewExtra={extra} />
      </div>
    </div>
  );
}

/* ─────────────────────────── Assistant A–D ─────────────────────────── */

function Wizard({ agency, setAgency, notify, onFinish }: { agency: any; setAgency: (a: any) => void; notify: (ok: boolean, t: string) => void; onFinish: () => Promise<void> }) {
  const [step, setStep] = useState(() => Math.min(agency ? 4 : 1, Math.max(1, agency?.wizard_step || 1)));
  const [stepErr, setStepErr] = useState("");
  const { categories, reload: reloadCats } = useCategories();
  const [products, setProducts] = useState<any[]>([]);
  const [current, setCurrent] = useState<number | "new">("new");
  const [currentProduct, setCurrentProduct] = useState<any | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  const [published, setPublished] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadProducts = useCallback(() => myAgencyApi.products({ per_page: 50 }).then((r) => setProducts(r.data.data || [])).catch(() => null), []);
  useEffect(() => {
    if (agency?.id) {
      loadProducts();
      reloadCats();
    }
  }, [agency?.id, loadProducts, reloadCats]);
  useEffect(() => {
    if (typeof current === "number") myAgencyApi.product(current).then((r) => setCurrentProduct(r.data.product));
    else setCurrentProduct(null);
  }, [current]);

  const goTo = (n: number) => {
    setStepErr("");
    if (n > 1 && !agency) {
      setStepErr("Enregistrez d’abord votre identité professionnelle (bouton « Créer le brouillon de mon agence »).");
      return;
    }
    setStep(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (agency && n > (agency.wizard_step || 1)) myAgencyApi.save({ wizard_step: n }).then((r) => setAgency(r.data.agency)).catch(() => null);
  };

  const extra = useMemo(
    () => ({
      categories: categories.filter((c) => c.product_count > 0).map((c) => ({ id: c.id, label: c.label, count: c.product_count })),
      featured: products.filter((p) => p.status === "published"),
      packs: [],
      products,
    }),
    [categories, products]
  );

  const publish = async () => {
    setBusy(true);
    setMissing([]);
    const productIssues: string[] = [];
    try {
      // Publie d'abord les articles complets du parcours (les incomplets restent en brouillon)
      for (const p of products.filter((x) => x.status === "draft")) {
        try {
          await myAgencyApi.productStatus(p.id, "publish");
        } catch (e: any) {
          const m = e?.response?.data?.missing;
          if (Array.isArray(m)) productIssues.push(`« ${p.name} » : ${m.join(", ")}`);
        }
      }
      await loadProducts();
      const r = await myAgencyApi.publish();
      setPublished(`/prestataires/location/${r.data.slug}`);
      notify(true, "Vitrine publiée !");
      const fresh = await myAgencyApi.get();
      setAgency(fresh.data.agency);
    } catch (e: any) {
      const m = e?.response?.data?.missing;
      setMissing([...(Array.isArray(m) ? m : [apiError(e)]), ...productIssues]);
      const fresh = await myAgencyApi.get().catch(() => null);
      if (fresh) setAgency(fresh.data.agency);
    } finally {
      setBusy(false);
    }
  };

  if (published) {
    const url = typeof window !== "undefined" ? `${window.location.origin}${published}` : published;
    return (
      <div className="nv-block" style={{ textAlign: "center", padding: 32 }}>
        <h1 style={{ fontSize: 26 }}>Votre vitrine est en ligne 🎉</h1>
        <p>Partagez ce lien avec vos clients :</p>
        <p>
          <a className="nv-link" href={published} target="_blank" rel="noreferrer">
            {url}
          </a>
        </p>
        <div className="nv-flex" style={{ gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
          <button type="button" className="nv-btn nv-btn-outline" onClick={() => navigator.clipboard?.writeText(url).then(() => notify(true, "Lien copié"))}>
            Copier le lien
          </button>
          <button type="button" className="nv-btn nv-btn-gold" onClick={onFinish}>
            Ouvrir mon tableau de bord
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="nv-dash-title">
        <div>
          <p className="nv-muted" style={{ margin: 0, fontSize: 13 }}>
            Location de matériel sur NOLVA
          </p>
          <h1>Créer mon agence</h1>
        </div>
        {agency && (
          <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={onFinish}>
            Terminer plus tard → tableau de bord
          </button>
        )}
      </div>
      <div className="nv-progress" aria-hidden="true" style={{ marginBottom: 12 }}>
        <div style={{ width: `${(step / 4) * 100}%` }} />
      </div>
      <ol className="nv-wizard-steps" aria-label="Étapes" style={{ listStyle: "none", padding: 0 }}>
        {STEPS.map(([k, title], i) => {
          const n = i + 1;
          const cls = n === step ? "is-current" : n < step || n <= (agency?.wizard_step || 0) ? "is-done" : "";
          return (
            <li key={k} style={{ display: "contents" }}>
              <div className={cls} aria-current={n === step ? "step" : undefined} role="button" tabIndex={0} onClick={() => goTo(n)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && goTo(n)} style={{ cursor: "pointer" }}>
                Écran {k} <span>— {title}</span>
              </div>
            </li>
          );
        })}
      </ol>
      {stepErr && <p className="nv-alert nv-alert-error">{stepErr}</p>}

      <div className="nv-block">
        {step === 1 && (
          <>
            <h2 style={{ marginTop: 0 }}>Écran A — Identité professionnelle</h2>
            <p className="nv-hint">Votre compte NOLVA suffit : aucun second compte n’est nécessaire. Chaque champ est enregistré automatiquement.</p>
            <AgencyForm agency={agency} part="A" onSaved={setAgency} />
          </>
        )}
        {step === 2 && agency && (
          <>
            <h2 style={{ marginTop: 0 }}>Écran B — Apparence de la vitrine</h2>
            <AgencyForm agency={agency} part="B" onSaved={setAgency} previewExtra={extra} />
          </>
        )}
        {step === 3 && agency && (
          <>
            <h2 style={{ marginTop: 0 }}>Écran C — Premier article</h2>
            <p className="nv-hint">Nom, catégorie, photo, mode de tarification et description minimale. Vous pourrez enrichir le catalogue ensuite.</p>
            {products.length > 0 && (
              <div className="nv-flex" style={{ gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
                {products.map((p) => (
                  <button key={p.id} type="button" className={`nv-chip${current === p.id ? " is-active" : ""}`} onClick={() => setCurrent(p.id)}>
                    {p.name} · {PRODUCT_STATUS[p.status]?.[0]}
                  </button>
                ))}
              </div>
            )}
            {(current === "new" || currentProduct) && (
              <ProductEditor
                key={current}
                product={current === "new" ? null : currentProduct}
                categories={categories}
                onCategoriesChange={reloadCats}
                compact
                onSaved={async (id, msg) => {
                  notify(true, msg);
                  await loadProducts();
                  reloadCats();
                  if (current === id) {
                    const r = await myAgencyApi.product(id);
                    setCurrentProduct(r.data.product);
                  } else setCurrent(id);
                }}
              />
            )}
            {current !== "new" && (
              <button type="button" className="nv-btn nv-btn-outline" style={{ marginTop: 12 }} onClick={() => setCurrent("new")}>
                + Ajouter un autre article
              </button>
            )}
          </>
        )}
        {step === 4 && agency && (
          <>
            <h2 style={{ marginTop: 0 }}>Écran D — Vérification et publication</h2>
            <div className="nv-grid nv-grid-2" style={{ alignItems: "start" }}>
              <div className="nv-kv">
                <div>
                  <span>Nom commercial</span>
                  <strong>{agency.name}</strong>
                </div>
                <div>
                  <span>Téléphone / WhatsApp</span>
                  <strong>{agency.phone || "—"}</strong>
                </div>
                <div>
                  <span>E-mail</span>
                  <strong>{agency.email || "—"}</strong>
                </div>
                <div>
                  <span>Ville</span>
                  <strong>{[agency.district, agency.city].filter(Boolean).join(", ") || "—"}</strong>
                </div>
                <div>
                  <span>Spécialités</span>
                  <strong>{agency.specialty_labels?.join(", ") || "—"}</strong>
                </div>
              </div>
              <div>
                {agency.cover ? <img src={mediaSrc(agency.cover.thumb_url || agency.cover.url)} alt="Couverture" style={{ width: "100%", borderRadius: 12, aspectRatio: "16/9", objectFit: "cover" }} /> : <div className="nv-placeholder" style={{ aspectRatio: "16/9", borderRadius: 12 }}>Couverture facultative</div>}
                <h3>Articles</h3>
                {!products.length ? (
                  <p className="nv-muted">Aucun article.</p>
                ) : (
                  <ul className="nv-list">
                    {products.map((p) => (
                      <li key={p.id}>
                        {p.name} — <span className={`nv-badge ${PRODUCT_STATUS[p.status]?.[1]}`}>{PRODUCT_STATUS[p.status]?.[0]}</span> {p.photo_count ? "" : <span className="nv-muted">(sans photo)</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            {missing.length > 0 && (
              <div className="nv-alert nv-alert-warn" role="alert">
                <strong>Publication impossible pour l’instant :</strong>
                <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                  {missing.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="nv-wizard-foot">
              <button type="button" className="nv-btn nv-btn-outline" onClick={() => goTo(1)}>
                Modifier
              </button>
              <span className="nv-flex" style={{ gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="nv-btn nv-btn-ghost" onClick={onFinish}>
                  Enregistrer comme brouillon
                </button>
                <button type="button" className="nv-btn nv-btn-gold" onClick={publish} disabled={busy}>
                  {busy ? "Vérification…" : "Publier ma vitrine"}
                </button>
              </span>
            </div>
          </>
        )}
      </div>

      {step < 4 && (
        <div className="nv-wizard-foot">
          <button type="button" className="nv-btn nv-btn-outline" disabled={step === 1} onClick={() => goTo(step - 1)}>
            ← Précédent
          </button>
          <button type="button" className="nv-btn nv-btn-violet" onClick={() => goTo(step + 1)}>
            Suivant →
          </button>
        </div>
      )}
    </div>
  );
}

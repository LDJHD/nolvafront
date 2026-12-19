"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { apiError, frDate, myVenueApi } from "@/lib/marketplace";
import { useRequireAuth } from "../../useRequireAuth";
import { Toast } from "../fields";
import { VenueInsights } from "../Insights";
import VenueForm from "./VenueForm";
import SpaceEditor from "./SpaceEditor";
import { MissingList, PackagesTab, PublishBadge, SpacesTab, publishSpace } from "./SpacesTabs";
import AgendaTab from "./AgendaTab";
import RequestsTab from "./RequestsTab";
import { MessagesTab, PromotionsTab, SettingsTab, StatsTab } from "./MiscTabs";

const TABS: [string, string][] = [
  ["tableau", "Tableau de bord"],
  ["etablissement", "Établissement"],
  ["salles", "Mes salles"],
  ["formules", "Formules"],
  ["agenda", "Agenda"],
  ["demandes", "Demandes"],
  ["promotions", "Promotions"],
  ["messages", "Messages / notifications"],
  ["statistiques", "Statistiques"],
  ["parametres", "Paramètres"],
];

const ICONS: Record<string, string> = {
  tableau: "fi-rr-apps",
  etablissement: "fi-rr-building",
  salles: "fi-rr-home",
  formules: "fi-rr-tags",
  agenda: "fi-rr-calendar",
  demandes: "fi-rr-inbox",
  promotions: "fi-rr-badge-percent",
  messages: "fi-rr-bell",
  statistiques: "fi-rr-chart-line-up",
  parametres: "fi-rr-settings",
};

const STEPS: [string, string][] = [
  ["Mon établissement", "Nom, catégorie, contacts, logo"],
  ["Localisation", "Adresse, carte, accès"],
  ["Ma première salle", "Capacité, photos, équipements"],
  ["Mes formules", "Prix, inclus, agenda, publication"],
];

export default function VenueDashboard() {
  const ready = useRequireAuth();
  if (!ready) {
    return (
      <div className="nv-scope nv-bg-lavender" style={{ minHeight: "60vh" }}>
        <div className="nv-container" style={{ paddingTop: 40 }}>
          <p className="nv-muted">Chargement…</p>
        </div>
      </div>
    );
  }
  return <Dashboard />;
}

function Dashboard() {
  const pathname = usePathname() || "/espace-salles";
  const params = useSearchParams();
  const tab = TABS.some(([k]) => k === params.get("tab")) ? (params.get("tab") as string) : "tableau";
  const requestId = Number(params.get("id")) || null;

  const [venue, setVenue] = useState<any | undefined>(undefined);
  const [spaces, setSpaces] = useState<any[]>([]);
  const [overview, setOverview] = useState<any | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [wizard, setWizard] = useState<boolean | null>(null);
  const [editSpace, setEditSpace] = useState<number | "new" | null>(null);
  const [spaceFocus, setSpaceFocus] = useState<number | null>(null);

  const notify = useCallback((ok: boolean, text: string) => setToast({ ok, text }), []);

  const go = useCallback(
    (next: string, extra: Record<string, string | number | null> = {}) => {
      const sp = new URLSearchParams();
      if (next !== "tableau") sp.set("tab", next);
      for (const [k, v] of Object.entries(extra)) if (v !== null && v !== undefined) sp.set(k, String(v));
      // Navigation interne instantanée (sans aller-retour serveur) ; useSearchParams reste synchronisé
      window.history.replaceState(null, "", `${pathname}${sp.toString() ? `?${sp}` : ""}`);
      if (next !== "salles") setEditSpace(null);
    },
    [pathname]
  );

  const loadSpaces = useCallback(async () => {
    const r = await myVenueApi.spaces();
    setSpaces(r.data.data || []);
    return r.data.data;
  }, []);
  const loadOverview = useCallback(() => myVenueApi.dashboard().then((r) => setOverview(r.data)).catch(() => null), []);
  const loadVenue = useCallback(async () => {
    const r = await myVenueApi.get();
    setVenue(r.data.venue);
    return r.data.venue;
  }, []);
  const reloadAll = useCallback(async () => {
    await Promise.all([loadVenue(), loadSpaces(), loadOverview()]);
  }, [loadVenue, loadSpaces, loadOverview]);

  useEffect(() => {
    Promise.all([loadVenue(), loadSpaces()])
      .then(([v, sp]) => {
        // Assistant affiché tant que l'établissement n'a jamais été publié
        setWizard(!v || (v.publish_status === "draft" && !(sp || []).some((s: any) => s.publish_status === "published")));
        loadOverview();
      })
      .catch((e) => setLoadErr(apiError(e)));
  }, [loadVenue, loadSpaces, loadOverview]);

  useEffect(() => {
    // Sur mobile, le menu défile horizontalement : garder l'onglet actif visible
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
  if (venue === undefined || wizard === null) {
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
          venue={venue}
          spaces={spaces}
          setVenue={setVenue}
          reloadSpaces={loadSpaces}
          notify={notify}
          onFinish={async () => {
            await reloadAll();
            setWizard(false);
            go("tableau");
          }}
        />
      </Shell>
    );
  }

  const openRequests = overview?.indicators?.requests_new || 0;

  return (
    <Shell>
      <Toast msg={toast} onClose={() => setToast(null)} />
      <div className="nv-dash-title">
        <div>
          <p className="nv-muted" style={{ margin: 0, fontSize: 13 }}>
            Gestion de mes salles
          </p>
          <h1>{venue?.name}</h1>
        </div>
        <div className="nv-flex" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <PublishBadge status={venue?.publish_status} />
          {venue?.publish_status === "published" && (
            <a className="nv-btn nv-btn-outline nv-btn-sm" href={`/etablissements/${venue.slug}`} target="_blank" rel="noreferrer">
              Voir ma vitrine publique
            </a>
          )}
        </div>
      </div>
      <div className="nv-dash">
        <nav className="nv-dash-menu" aria-label="Menu de gestion">
          {TABS.map(([k, label]) => (
            <button key={k} type="button" className={tab === k ? "is-active" : ""} aria-current={tab === k ? "page" : undefined} onClick={() => go(k)}>
              <i className={`fi ${ICONS[k]}`} aria-hidden="true" />
              {label}
              {k === "demandes" && openRequests > 0 && <span className="nv-count">{openRequests}</span>}
            </button>
          ))}
        </nav>
        <section aria-live="polite" style={{ minWidth: 0 }}>
          {tab === "tableau" && (
            <Overview
              overview={overview}
              venue={venue}
              go={go}
              onAddSpace={() => {
                go("salles");
                setEditSpace("new");
              }}
              onEditSpace={(id) => {
                go("salles");
                setEditSpace(id);
              }}
              onAgenda={(id) => {
                setSpaceFocus(id);
                go("agenda");
              }}
              onRestartWizard={() => setWizard(true)}
            />
          )}
          {tab === "etablissement" && <EstablishmentTab venue={venue} setVenue={setVenue} notify={notify} reload={reloadAll} />}
          {tab === "salles" && (
            <SpacesTab
              spaces={spaces}
              reload={async () => {
                await loadSpaces();
                loadOverview();
              }}
              notify={notify}
              editId={editSpace}
              setEditId={setEditSpace}
              onPackages={(id) => {
                setSpaceFocus(id);
                go("formules");
              }}
            />
          )}
          {tab === "formules" && <PackagesTab spaces={spaces} reload={loadSpaces} notify={notify} spaceId={spaceFocus} setSpaceId={setSpaceFocus} />}
          {tab === "agenda" && <AgendaTab spaces={spaces} notify={notify} spaceId={spaceFocus} setSpaceId={setSpaceFocus} onOpenRequest={(id) => go("demandes", { id })} />}
          {tab === "demandes" && (
            <RequestsTab
              spaces={spaces}
              notify={notify}
              openId={requestId}
              setOpenId={(id) => go("demandes", { id })}
              onChanged={() => {
                loadOverview();
                loadSpaces();
              }}
            />
          )}
          {tab === "promotions" && <PromotionsTab spaces={spaces} notify={notify} onChanged={loadSpaces} />}
          {tab === "messages" && <MessagesTab notify={notify} onOpenRequest={(id) => go("demandes", { id })} />}
          {tab === "statistiques" && <StatsTab notify={notify} />}
          {tab === "parametres" && <SettingsTab venue={venue} notify={notify} reload={reloadAll} />}
        </section>
      </div>
    </Shell>
  );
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

/* ─────────────────────────── Accueil du tableau de bord ─────────────────────────── */

function Overview({
  overview,
  venue,
  go,
  onAddSpace,
  onEditSpace,
  onAgenda,
  onRestartWizard,
}: {
  overview: any;
  venue: any;
  go: (tab: string, extra?: Record<string, string | number | null>) => void;
  onAddSpace: () => void;
  onEditSpace: (id: number) => void;
  onAgenda: (id: number | null) => void;
  onRestartWizard: () => void;
}) {
  const ind = overview?.indicators;
  return (
    <div>
      {venue?.missing?.length > 0 && (
        <div className="nv-alert nv-alert-warn">
          Votre établissement n’est pas encore complet : {venue.missing.join(", ")}.{" "}
          <button type="button" className="nv-link" onClick={() => go("etablissement")}>
            Compléter
          </button>{" "}
          ·{" "}
          <button type="button" className="nv-link" onClick={onRestartWizard}>
            Reprendre l’assistant
          </button>
        </div>
      )}
      <VenueInsights onRequests={() => go("demandes")} />
      <h2 style={{ margin: "22px 0 10px", fontSize: 20, fontWeight: 800 }}>Situation actuelle</h2>
      <div className="nv-stats">
        <button type="button" className="nv-stat" onClick={() => go("salles")}>
          <span>Salles publiées</span>
          <strong>{ind?.spaces_published ?? "—"}</strong>
        </button>
        <button type="button" className="nv-stat" onClick={() => go("salles")}>
          <span>Salles en brouillon</span>
          <strong>{ind?.spaces_draft ?? "—"}</strong>
        </button>
        <button type="button" className="nv-stat" onClick={() => go("demandes")}>
          <span>Nouvelles demandes</span>
          <strong>{ind?.requests_new ?? "—"}</strong>
        </button>
        <button type="button" className="nv-stat" onClick={() => go("demandes")}>
          <span>Demandes à traiter</span>
          <strong>{ind?.requests_to_handle ?? "—"}</strong>
        </button>
        <button type="button" className="nv-stat" onClick={() => go("demandes")}>
          <span>Réservations confirmées</span>
          <strong>{ind?.bookings_confirmed ?? "—"}</strong>
        </button>
      </div>

      <div className="nv-block" style={{ marginTop: 18 }}>
        <h2 style={{ marginTop: 0, fontSize: 20, fontWeight: 800 }}>Accès rapide</h2>
        <div className="nv-flex" style={{ gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="nv-btn nv-btn-gold" onClick={onAddSpace}>
            Ajouter une salle
          </button>
          <button type="button" className="nv-btn nv-btn-violet" onClick={() => onAgenda(null)}>
            Bloquer une date
          </button>
          <button type="button" className="nv-btn nv-btn-violet" onClick={() => go("formules")}>
            Créer une formule
          </button>
          {venue?.publish_status === "published" ? (
            <a className="nv-btn nv-btn-outline" href={`/etablissements/${venue.slug}`} target="_blank" rel="noreferrer">
              Voir ma vitrine publique
            </a>
          ) : (
            <button type="button" className="nv-btn nv-btn-outline" onClick={() => go("parametres")}>
              Publier ma vitrine
            </button>
          )}
        </div>
      </div>

      <div className="nv-block">
        <h2 style={{ marginTop: 0, fontSize: 20, fontWeight: 800 }}>Actions urgentes</h2>
        {!overview ? (
          <p className="nv-muted">Chargement…</p>
        ) : !overview.urgent?.length ? (
          <p className="nv-muted">Rien d’urgent pour le moment.</p>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {overview.urgent.map((u: any) => (
              <li key={`${u.type}-${u.id}`} className="nv-between" style={{ gap: 8, padding: "10px 0", borderBottom: "1px solid var(--nv-line)", flexWrap: "wrap" }}>
                <div style={{ minWidth: 0 }}>
                  <span className={`nv-badge ${u.type === "request" ? "nv-badge-gold" : u.type === "space" ? "nv-badge-warn" : "nv-badge-violet"}`} style={{ marginRight: 8 }}>
                    {u.type === "request" ? "Demande" : u.type === "space" ? "Salle" : "Agenda"}
                  </span>
                  {u.label}
                  {u.date && <span className="nv-muted"> · événement le {frDate(u.date)}</span>}
                  {u.missing?.length > 0 && <div className="nv-muted" style={{ fontSize: 13 }}>Manque : {u.missing.join(", ")}</div>}
                </div>
                <button
                  type="button"
                  className="nv-btn nv-btn-outline nv-btn-sm"
                  onClick={() => (u.type === "request" ? go("demandes", { id: u.id }) : u.type === "space" ? onEditSpace(u.id) : onAgenda(u.id))}
                >
                  {u.type === "request" ? "Répondre" : u.type === "space" ? "Compléter" : "Mettre à jour"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="nv-hint">
        L’état financier (paiements en attente, disponibles, versés) apparaîtra ici lorsque les paiements NOLVA seront activés pour les salles. Aucun chiffre n’est affiché tant qu’il n’est pas réel.
      </p>
    </div>
  );
}

/* ─────────────────────────── Établissement ─────────────────────────── */

function EstablishmentTab({ venue, setVenue, notify, reload }: { venue: any; setVenue: (v: any) => void; notify: (ok: boolean, t: string) => void; reload: () => Promise<any> }) {
  const [missing, setMissing] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const published = venue?.publish_status === "published";
  return (
    <div>
      <div className="nv-between" style={{ marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Établissement</h2>
        <div className="nv-flex" style={{ gap: 8 }}>
          {published && venue.slug && (
            <a className="nv-btn nv-btn-outline nv-btn-sm" href={`/etablissements/${venue.slug}`} target="_blank" rel="noreferrer">
              Voir la vitrine
            </a>
          )}
          <button
            type="button"
            className={`nv-btn nv-btn-sm ${published ? "nv-btn-outline" : "nv-btn-gold"}`}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setMissing([]);
              try {
                const r = published ? await myVenueApi.unpublish() : await myVenueApi.publish();
                notify(true, r.data?.message || "Mise à jour effectuée");
                await reload();
              } catch (e: any) {
                if (Array.isArray(e?.response?.data?.missing)) setMissing(e.response.data.missing);
                notify(false, apiError(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {published ? "Masquer la vitrine" : "Publier la vitrine"}
          </button>
        </div>
      </div>
      <p className="nv-hint">Ces informations communes (contacts, adresse, services) sont reprises par toutes vos salles : inutile de les ressaisir.</p>
      <MissingList missing={missing.length ? missing : venue?.missing} />
      <div className="nv-block">
        <VenueForm venue={venue} onSaved={setVenue} />
      </div>
    </div>
  );
}

/* ─────────────────────────── Assistant en 4 écrans ─────────────────────────── */

function Wizard({
  venue,
  spaces,
  setVenue,
  reloadSpaces,
  notify,
  onFinish,
}: {
  venue: any;
  spaces: any[];
  setVenue: (v: any) => void;
  reloadSpaces: () => Promise<any>;
  notify: (ok: boolean, t: string) => void;
  onFinish: () => Promise<void>;
}) {
  const first = spaces.find((s) => s.publish_status !== "archived") || null;
  const maxStep = !venue ? 1 : !first ? Math.min(3, Math.max(2, venue.wizard_step || 1)) : 4;
  const [step, setStep] = useState<number>(() => Math.min(maxStep, Math.max(1, venue?.wizard_step || 1)));
  const [missing, setMissing] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [stepErr, setStepErr] = useState("");

  const goTo = async (n: number) => {
    setStepErr("");
    if (n > 1 && !venue) {
      setStepErr("Enregistrez d’abord le nom de votre établissement (bouton « Créer le brouillon »).");
      return;
    }
    if (n > 3 && !first) {
      setStepErr("Créez d’abord votre première salle.");
      return;
    }
    setStep(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
    // L'étape atteinte est mémorisée : l'assistant reprend ici après fermeture du navigateur
    if (venue && n > (venue.wizard_step || 1)) {
      myVenueApi
        .save({ wizard_step: n })
        .then((r) => setVenue(r.data.venue))
        .catch(() => null);
    }
  };

  const publish = async () => {
    if (!first) return;
    setBusy(true);
    const m = await publishSpace(first.id, notify);
    setBusy(false);
    if (m === null) {
      await onFinish();
      return;
    }
    const venueMissing = (venue?.missing || []).map((x: string) => `Établissement — ${x}`);
    setMissing([...(m || []), ...venueMissing]);
    await reloadSpaces();
  };

  return (
    <div>
      <div className="nv-dash-title">
        <div>
          <p className="nv-muted" style={{ margin: 0, fontSize: 13 }}>
            Présenter mes salles sur NOLVA
          </p>
          <h1>Créer ma vitrine</h1>
        </div>
        {venue && (
          <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={onFinish}>
            Terminer plus tard → tableau de bord
          </button>
        )}
      </div>
      <p className="nv-hint">Chaque champ est enregistré automatiquement en brouillon : vous pouvez revenir en arrière ou reprendre plus tard sans rien perdre. Rien n’est visible du public avant la publication.</p>
      <ol className="nv-wizard-steps" aria-label="Étapes" style={{ listStyle: "none", padding: 0 }}>
        {STEPS.map(([title, sub], i) => {
          const n = i + 1;
          const cls = n === step ? "is-current" : n < step || n <= (venue?.wizard_step || 0) ? "is-done" : "";
          return (
            <li key={title} style={{ display: "contents" }}>
              <div className={cls} aria-current={n === step ? "step" : undefined} role="button" tabIndex={0} onClick={() => goTo(n)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && goTo(n)} style={{ cursor: "pointer" }}>
                {n} — <span>{title}</span>
                <small>{sub}</small>
              </div>
            </li>
          );
        })}
      </ol>
      {stepErr && <p className="nv-alert nv-alert-error">{stepErr}</p>}

      <div className="nv-block">
        {step === 1 && (
          <>
            <h2 style={{ marginTop: 0 }}>1 — Mon établissement</h2>
            <VenueForm venue={venue} part={1} onSaved={setVenue} />
          </>
        )}
        {step === 2 && (
          <>
            <h2 style={{ marginTop: 0 }}>2 — Localisation</h2>
            <VenueForm venue={venue} part={2} onSaved={setVenue} />
          </>
        )}
        {step === 3 && (
          <>
            <h2 style={{ marginTop: 0 }}>3 — Ma première salle</h2>
            <p className="nv-hint">La salle reprend l’adresse et les contacts de l’établissement ; vous pourrez en ajouter d’autres ensuite depuis le tableau de bord.</p>
            <SpaceEditor key={first?.id || "new"} space={first} compact onSaved={() => reloadSpaces()} />
          </>
        )}
        {step === 4 && first && (
          <>
            <h2 style={{ marginTop: 0 }}>4 — Mes formules</h2>
            <p className="nv-hint">Ajoutez au moins une formule active : prix (ou « sur devis »), durée, ce qui est inclus et exclu, conditions.</p>
            <PackagesTab
              spaces={[first]}
              reload={async () => {
                setMissing(null);
                await reloadSpaces();
              }}
              notify={notify}
              spaceId={first.id}
              compact
            />
            <h3 style={{ marginTop: 28 }}>Agenda initial (facultatif)</h3>
            <AgendaTab spaces={[first]} notify={notify} spaceId={first.id} compact />
            <h3 style={{ marginTop: 28 }}>Vérifier et publier</h3>
            {missing && missing.length > 0 && <MissingList missing={missing} title="La salle reste en brouillon : complétez ces éléments" />}
            {!missing && first.missing?.length > 0 && <MissingList missing={first.missing} />}
            <p className="nv-hint">La fiche n’est visible du public qu’une fois complète. Vous pourrez publier d’autres salles plus tard.</p>
          </>
        )}
      </div>

      <div className="nv-wizard-foot">
        <button type="button" className="nv-btn nv-btn-outline" disabled={step === 1} onClick={() => goTo(step - 1)}>
          ← Précédent
        </button>
        {step < 4 ? (
          <button type="button" className="nv-btn nv-btn-violet" onClick={() => goTo(step + 1)}>
            Suivant →
          </button>
        ) : (
          <button type="button" className="nv-btn nv-btn-gold" onClick={publish} disabled={busy}>
            {busy ? "Vérification…" : "Vérifier et publier ma salle"}
          </button>
        )}
      </div>
    </div>
  );
}

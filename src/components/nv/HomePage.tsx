"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import useSWR from "swr";
import { RootState } from "@/store";
import { eventsApi, providersApi } from "@/lib/api";
import { venuesApi } from "@/lib/marketplace";
import { normalizeList } from "@/lib/nolvaData";
import { listenHomeClicks } from "@/lib/homeMetrics";
import { useProviderTypes } from "@/lib/useCatalog";
import HeroScene from "./HeroScene";
import { assetSrc, NvEventCard, NvLegacyVenueCard, NvProviderCard, NvSpaceCard } from "./Cards";

type Mode = "evenements" | "salles" | "prestataires";
const MODES: { key: Mode; label: string; placeholder: string }[] = [
  { key: "evenements", label: "Événements", placeholder: "Nom d’événement ou ville" },
  { key: "salles", label: "Salles", placeholder: "Nom de salle ou ville" },
  { key: "prestataires", label: "Prestataires", placeholder: "Métier ou ville" },
];

const HERO_PHOTO = "/assets/img/home/hero-evenement.webp";

/** Nombre de cartes : bureau = limite du document, mobile = trois au plus. */
function useIsMobile() {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return mobile;
}

function Hero() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("evenements");
  const [q, setQ] = useState("");
  const [photoOk, setPhotoOk] = useState(true);
  const current = MODES.find((m) => m.key === mode)!;
  // Tant que la photo n'est pas fournie : scène d'événement et vraies affiches publiées
  const { data: eventData } = useSWR("nv-home-events", () => eventsApi.list({ limit: 4 }).then((r) => r.data));
  const posters = normalizeList(eventData)
    .map((e: any) => assetSrc(e.image || e.cover_image))
    .filter(Boolean)
    .slice(0, 3);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    router.push(`/${mode}${term ? `?q=${encodeURIComponent(term)}` : ""}`);
  };

  return (
    <section className="nv-hero" aria-labelledby="nv-hero-title">
      <div className="nv-container">
        <div className="nv-hero-grid">
          <div className="nv-hero-copy">
            <p className="nv-hero-kicker">Tout l’événementiel, une seule plateforme.</p>
            <h1 id="nv-hero-title">Vivez et organisez vos événements au Bénin</h1>
            <p className="nv-hero-lead">
              Découvrez les sorties à venir, trouvez votre salle et choisissez les prestataires de votre événement.
            </p>
            <div className="nv-hero-ctas">
              <Link href="/evenements" className="nv-btn nv-btn-gold">
                EXPLORER LES ÉVÉNEMENTS
              </Link>
              <a href="#comment-ca-marche" className="nv-btn nv-btn-outline-light">
                COMMENT ÇA MARCHE
              </a>
            </div>

            <form className="nv-search" role="search" aria-label="Rechercher sur NOLVA" onSubmit={submit}>
              <div className="nv-search-modes" role="group" aria-label="Que recherchez-vous ?">
                {MODES.map((m) => (
                  <button key={m.key} type="button" aria-pressed={mode === m.key} onClick={() => setMode(m.key)}>
                    {m.label}
                  </button>
                ))}
              </div>
              <div className="nv-search-row">
                <label htmlFor="nv-hero-q" className="nv-sr-only">
                  {current.placeholder}
                </label>
                <input
                  id="nv-hero-q"
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={current.placeholder}
                  autoComplete="off"
                />
                <button type="submit" className="nv-btn nv-btn-violet">
                  Rechercher
                </button>
              </div>
            </form>

            <nav className="nv-hero-quick" aria-label="Accès rapides">
              <Link href="/evenements">
                <i className="fi fi-rr-calendar" aria-hidden="true" /> Événements
              </Link>
              <Link href="/salles">
                <i className="fi fi-rr-building" aria-hidden="true" /> Salles
              </Link>
              <Link href="/prestataires">
                <i className="fi fi-rr-briefcase" aria-hidden="true" /> Prestataires
              </Link>
            </nav>
          </div>
          <div className="nv-hero-photo" aria-hidden="true">
            <HeroScene />
            {!photoOk && posters.length > 0 && (
              <div className="nv-hero-posters">
                {posters.map((src: string) => (
                  <img key={src} src={src} alt="" />
                ))}
              </div>
            )}
            {photoOk && (
              <img
                src={HERO_PHOTO}
                alt=""
                fetchPriority="high"
                onError={() => setPhotoOk(false)}
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function SectionHead({ id, title, sub }: { id: string; title: string; sub?: string }) {
  return (
    <div className="nv-section-head">
      <div>
        <h2 id={id}>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
    </div>
  );
}

function Loading() {
  return <div className="nv-spinner" role="status" aria-label="Chargement" />;
}

function EventsSection({ mobile }: { mobile: boolean }) {
  const { data, error } = useSWR("nv-home-events", () => eventsApi.list({ limit: 4 }).then((r) => r.data));
  const events = normalizeList(data).slice(0, mobile ? 3 : 4);
  return (
    <section className="nv-section nv-bg-white" aria-labelledby="nv-home-events">
      <div className="nv-container">
        <SectionHead id="nv-home-events" title="Événements à venir" sub="Les prochaines dates à ne pas manquer." />
        {!data && !error ? (
          <Loading />
        ) : events.length ? (
          <div className="nv-grid nv-grid-4 nv-home-events">
            {events.map((e: any) => (
              <NvEventCard key={e.id} event={e} />
            ))}
          </div>
        ) : (
          <p className="nv-muted">Aucun événement à venir pour le moment.</p>
        )}
        <div className="nv-section-foot">
          <Link href="/evenements" className="nv-btn nv-btn-outline">
            Voir plus d’événements
          </Link>
        </div>
      </div>
    </section>
  );
}

function VenuesSection() {
  const { data, error } = useSWR("nv-home-spaces", async () => {
    const spaces = normalizeList((await venuesApi.spaces({ limit: 3 })).data);
    if (spaces.length) return { kind: "spaces", items: spaces };
    // En attendant les fiches par salle, montrer les profils de lieux existants sous leur libellé réel.
    const legacy = normalizeList((await providersApi.list({ type: "shooter", limit: 3 })).data);
    return { kind: "legacy", items: legacy };
  });
  const items = (data?.items || []).slice(0, 3);
  return (
    <section className="nv-section nv-bg-lavender" aria-labelledby="nv-home-venues">
      <div className="nv-container">
        <SectionHead id="nv-home-venues" title="Salles et lieux événementiels" sub="L’espace, la ville, la capacité et le prix lorsqu’ils sont disponibles." />
        {!data && !error ? (
          <Loading />
        ) : items.length ? (
          <div className="nv-grid nv-grid-3">
            {items.map((it: any) =>
              data?.kind === "spaces" ? <NvSpaceCard key={it.id} space={it} /> : <NvLegacyVenueCard key={it.id} provider={it} />
            )}
          </div>
        ) : (
          <p className="nv-muted">Les premières salles arrivent bientôt.</p>
        )}
        <div className="nv-section-foot">
          <Link href="/salles" className="nv-btn nv-btn-outline">
            Voir plus de salles
          </Link>
        </div>
      </div>
    </section>
  );
}

const HOW = [
  {
    title: "Trouvez votre prochain événement",
    text: "Parcourez les sorties à venir et achetez vos billets lorsque la billetterie est disponible sur NOLVA.",
    action: "Voir les événements",
    href: "/evenements",
  },
  {
    title: "Choisissez une salle",
    text: "Consultez les photos et tarifs disponibles, puis demandez une réservation au gestionnaire, qui confirme la disponibilité.",
    action: "Voir les salles",
    href: "/salles",
  },
  {
    title: "Trouvez vos prestataires",
    text: "Explorez les profils par métier et contactez les professionnels adaptés à votre événement.",
    action: "Voir les prestataires",
    href: "/prestataires",
  },
  {
    title: "Préparez votre événement",
    text: "Structurez vos idées et identifiez vos besoins avec l’assistance intelligente NOLVA.",
    action: "Découvrir l’assistance",
    href: "/evenements/publier",
  },
];

function HowSection() {
  return (
    <section id="comment-ca-marche" className="nv-section nv-bg-violet" aria-labelledby="nv-home-how">
      <div className="nv-container">
        <SectionHead id="nv-home-how" title="Comment ça marche ?" />
        <ol className="nv-how" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {HOW.map((h, i) => (
            <li key={h.title} className="nv-how-item">
              <span className="nv-how-num" aria-hidden="true">
                {i + 1}
              </span>
              <h3>{h.title}</h3>
              <p>{h.text}</p>
              <Link href={h.href}>{h.action}</Link>
            </li>
          ))}
        </ol>
        <div className="nv-section-foot">
          <Link href="/politique-nolva" className="nv-btn nv-btn-outline-light">
            Voir plus sur le fonctionnement
          </Link>
        </div>
      </div>
    </section>
  );
}

const QUICK_TRADES = [
  { label: "DJ", type: "dj" },
  { label: "Traiteur", type: "traiteur" },
  { label: "Photographe", type: "photographe" },
  { label: "Décorateur", type: "decorateur" },
  { label: "Location de matériel", href: "/prestataires/location" },
];

function ProvidersSection({ mobile }: { mobile: boolean }) {
  const { types } = useProviderTypes();
  const { data, error } = useSWR("nv-home-providers", () => providersApi.list({ limit: 12 }).then((r) => r.data));
  const providers = normalizeList(data)
    .filter((p: any) => String(p.type || "").toLowerCase() !== "shooter")
    .slice(0, mobile ? 3 : 4);
  return (
    <section className="nv-section nv-bg-white" aria-labelledby="nv-home-pros">
      <div className="nv-container">
        <SectionHead id="nv-home-pros" title="Prestataires événementiels" sub="Des profils par métier pour composer votre événement." />
        <div className="nv-chips" style={{ marginBottom: 20 }}>
          {QUICK_TRADES.map((t) => (
            <Link key={t.label} href={t.href || `/prestataires?type=${t.type}`} className="nv-chip">
              {t.label}
            </Link>
          ))}
        </div>
        {!data && !error ? (
          <Loading />
        ) : providers.length ? (
          <div className="nv-grid nv-grid-2">
            {providers.map((p: any) => (
              <NvProviderCard key={p.id} provider={p} typeCatalog={types} />
            ))}
          </div>
        ) : (
          <p className="nv-muted">Aucun prestataire à afficher pour le moment.</p>
        )}
        <div className="nv-section-foot">
          <Link href="/prestataires" className="nv-btn nv-btn-outline">
            Voir plus de prestataires
          </Link>
        </div>
      </div>
    </section>
  );
}

function ProBanner() {
  const isAuthenticated = useSelector((s: RootState) => s.auth.isAuthenticated);
  return (
    <section className="nv-section nv-bg-white" style={{ paddingTop: 0 }} aria-labelledby="nv-home-pro">
      <div className="nv-container">
        <div className="nv-pro-banner">
          <div>
            <p className="nv-hero-kicker" style={{ marginBottom: 8 }}>
              Pour les organisateurs et professionnels
            </p>
            <h2 id="nv-home-pro">Faites découvrir votre activité sur NOLVA</h2>
            <p>Publiez votre événement ou présentez vos services et votre salle à ceux qui préparent le leur.</p>
          </div>
          <div className="nv-pro-banner-actions">
            {isAuthenticated ? (
              <>
                <Link href="/espace-salles" className="nv-btn nv-btn-gold">
                  PRÉSENTER MA SALLE
                </Link>
                <Link href="/espace-location" className="nv-secondary">
                  Créer mon agence de location
                </Link>
              </>
            ) : (
              <>
                <Link href="/register" className="nv-btn nv-btn-gold">
                  CRÉER MON COMPTE
                </Link>
                <Link href="/login" className="nv-secondary">
                  Se connecter
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function NvHomePage() {
  const mobile = useIsMobile();
  useEffect(() => listenHomeClicks(), []);
  return (
    <main className="nv-scope">
      <Hero />
      <EventsSection mobile={mobile} />
      <VenuesSection />
      <HowSection />
      <ProvidersSection mobile={mobile} />
      <ProBanner />
    </main>
  );
}

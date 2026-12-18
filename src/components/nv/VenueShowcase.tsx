"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import useSWR from "swr";
import { mapsDirections, mapsEmbed, mediaSrc, venuesApi, whatsappLink } from "@/lib/marketplace";
import { NvSpaceCard } from "./Cards";

const DEFAULT_ORDER = ["salles", "presentation", "services", "adresse", "contact"];

/** Vitrine publique d'un établissement (mini-site cohérent avec NOLVA). */
export default function VenueShowcase({ slug }: { slug: string }) {
  const router = useRouter();
  const { data, error, isLoading } = useSWR(["nv-venue", slug], () => venuesApi.venue(slug).then((r) => r.data), { revalidateOnFocus: false });
  useEffect(() => {
    if (data?.redirect) router.replace(`/etablissements/${data.redirect}`);
  }, [data, router]);

  if (isLoading || data?.redirect) return <div className="nv-spinner" role="status" aria-label="Chargement" />;
  const v = data?.venue;
  if (error || !v) {
    return (
      <main className="nv-scope nv-container nv-section">
        <div className="nv-empty">
          <p>Cet établissement est introuvable ou n’est plus publié.</p>
          <Link href="/salles" className="nv-btn nv-btn-violet">
            Voir les salles
          </Link>
        </div>
      </main>
    );
  }
  const spaces: any[] = data.spaces || [];
  const where = [v.district, v.city].filter(Boolean).join(", ");
  const directions = mapsDirections(v.latitude, v.longitude, v.address ? `${v.address}, ${v.city || ""}` : null);
  const embed = mapsEmbed(v.latitude, v.longitude);
  const wa = whatsappLink(v.whatsapp || v.phone, `Bonjour, je souhaite des informations sur ${v.name} vu sur NOLVA.`);
  const order = [...(v.section_order || []).filter((s: string) => DEFAULT_ORDER.includes(s)), ...DEFAULT_ORDER].filter((s, i, a) => a.indexOf(s) === i);

  const sections: Record<string, ReactNode> = {
    salles: (
      <section key="salles" id="salles" className="nv-section" style={{ paddingTop: 32 }} aria-labelledby="v-salles">
        <div className="nv-section-head">
          <div>
            <h2 id="v-salles">Nos salles</h2>
            <p>Chaque salle a sa propre fiche, ses formules et son calendrier.</p>
          </div>
        </div>
        {spaces.length ? (
          <div className="nv-grid nv-grid-3">
            {spaces.map((s) => (
              <NvSpaceCard key={s.id} space={s} />
            ))}
          </div>
        ) : (
          <p className="nv-muted">Aucune salle publiée pour le moment.</p>
        )}
      </section>
    ),
    presentation:
      v.description || v.event_types?.length || v.general_rules ? (
        <section key="presentation" className="nv-block" aria-labelledby="v-pres">
          <h2 id="v-pres">Présentation</h2>
          {v.description && <p className="nv-pre">{v.description}</p>}
          {v.event_types?.length > 0 && (
            <>
              <h3 style={{ marginTop: 12 }}>Événements accueillis</h3>
              <div className="nv-flex">
                {v.event_types.map((t: string) => (
                  <span key={t} className="nv-badge">
                    {t}
                  </span>
                ))}
              </div>
            </>
          )}
          {v.general_rules && (
            <>
              <h3 style={{ marginTop: 12 }}>Règles générales</h3>
              <p className="nv-pre">{v.general_rules}</p>
            </>
          )}
        </section>
      ) : null,
    services: v.common_services?.length ? (
      <section key="services" className="nv-block" aria-labelledby="v-serv">
        <h2 id="v-serv">Services et équipements communs</h2>
        <ul className="nv-list">
          {v.common_services.map((s: string) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </section>
    ) : null,
    adresse: (
      <section key="adresse" className="nv-block" aria-labelledby="v-addr">
        <h2 id="v-addr">Adresse</h2>
        <p>{[v.address, where].filter(Boolean).join(", ") || "Adresse à préciser"}</p>
        {v.access_notes && <p className="nv-muted">{v.access_notes}</p>}
        {embed && <iframe className="nv-map" src={embed} title={`Carte : ${v.name}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />}
        {directions && (
          <a href={directions} target="_blank" rel="noopener noreferrer" className="nv-btn nv-btn-outline" style={{ marginTop: 10 }}>
            Itinéraire
          </a>
        )}
      </section>
    ),
    contact: (
      <section key="contact" id="contact" className="nv-block" aria-labelledby="v-contact">
        <h2 id="v-contact">Contact</h2>
        {v.manager_name && <p>Responsable : {v.manager_name}</p>}
        <div className="nv-flex">
          {v.phone && (
            <a href={`tel:${v.phone}`} className="nv-btn nv-btn-violet">
              Appeler {v.phone}
            </a>
          )}
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="nv-btn nv-whatsapp">
              WhatsApp
            </a>
          )}
        </div>
        {v.response_hours && <p className="nv-muted" style={{ marginTop: 10 }}>Horaires de réponse : {v.response_hours}</p>}
        {v.rental_terms && (
          <>
            <h3 style={{ marginTop: 16 }}>Informations contractuelles de location</h3>
            <p className="nv-pre nv-muted" style={{ fontSize: 14 }}>
              {v.rental_terms}
            </p>
          </>
        )}
      </section>
    ),
  };

  return (
    <main className="nv-scope" style={{ background: "var(--nv-lavender)" }}>
      <div className="nv-showcase-cover">
        {v.cover?.url ? <img src={mediaSrc(v.cover.url)} alt={`Couverture : ${v.name}`} /> : null}
        <div className="nv-container nv-showcase-id">
          <div className="nv-showcase-logo">{v.logo?.url ? <img src={mediaSrc(v.logo.url)} alt={`Logo ${v.name}`} /> : v.name.charAt(0)}</div>
          <div>
            <h1>{v.name}</h1>
            <p>
              {[v.category, where].filter(Boolean).join(" · ")}
              {v.is_verified ? " · Vérifié par NOLVA" : ""}
            </p>
          </div>
        </div>
      </div>
      <div className="nv-container" style={{ paddingBottom: 56 }}>
        <section className="nv-block" style={{ marginTop: 20 }} aria-label="En bref">
          {v.short_description && <p className="nv-pre" style={{ fontSize: 16 }}>{v.short_description}</p>}
          <div className="nv-flex">
            <a href="#salles" className="nv-btn nv-btn-gold">
              Voir nos salles
            </a>
            <a href="#contact" className="nv-btn nv-btn-outline">
              Contacter l’établissement
            </a>
          </div>
        </section>
        {order.map((k) => sections[k])}
      </div>
    </main>
  );
}

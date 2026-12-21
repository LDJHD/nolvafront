"use client";
import { useEffect, useState } from "react";
import Breadcrumb from "@/components/breadcrumb/Breadcrumb";
import Spinner from "@/components/button/Spinner";
import Link from "next/link";
import { useParams } from "next/navigation";
import { providersApi } from "@/lib/api";
import { useProviderTypes } from "@/lib/useCatalog";
import { getProviderTypeLabel } from "@/lib/providerUtils";
import PortfolioGallery from "@/components/common/PortfolioGallery";
import { offerPriceLabel, providerExperienceYears, toBooleanFlag } from "@/lib/providerDisplay";
import { useSelector } from "react-redux";
import { RootState } from "@/store";

// Parse un champ qui peut etre un array ou un JSON string
const safeParseArray = (val: any): string[] => {
  if (Array.isArray(val)) return val;
  if (typeof val === "string") {
    try { const parsed = JSON.parse(val); return Array.isArray(parsed) ? parsed : []; }
    catch { return []; }
  }
  return [];
};

const ProviderProfilePage = () => {
  const { id } = useParams();
  const [provider, setProvider] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);
  const { types: providerTypeCatalog } = useProviderTypes();

  useEffect(() => {
    if (!id) return;
    providersApi.show(id as string)
      .then((res) => setProvider(res.data))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
    providersApi.similar(id as string)
      .then((res) => setSuggestions(Array.isArray(res.data) ? res.data : res.data?.data || []))
      .catch(() => setSuggestions([]));
  }, [id]);

  if (loading) return <div className="text-center py-5"><Spinner /></div>;
  if (error || !provider) return (
    <div className="container py-5 text-center">
      <p>Prestataire introuvable.</p>
      <Link href="/prestataires" className="gi-btn-1">Retour aux prestataires</Link>
    </div>
  );

  // Support camelCase (backend) et snake_case
  const businessName = provider.businessName || provider.business_name || "Prestataire";
  const isVerified = toBooleanFlag(provider.isVerified ?? provider.is_verified);
  const isAvailable = toBooleanFlag(provider.isAvailable ?? provider.is_available);
  const experienceYears = providerExperienceYears(provider);
  const travelPossible = toBooleanFlag(provider.travelPossible ?? provider.travel_possible);
  const profilePhoto = provider.profilePhoto || provider.profile_photo;
  const ratingAvg = Number(provider.ratingAvg ?? provider.rating_avg ?? 0);
  const ratingCount = Number(provider.ratingCount ?? provider.rating_count ?? 0);
  const eventTypes = safeParseArray(provider.eventTypes || provider.event_types);
  const portfolioPhotos = (provider.photos || []).filter(
    (p: any) => p?.url && String(p.url).startsWith("data:image")
  );
  const availability = Array.isArray(provider.availabilities) ? provider.availabilities[0] : null;
  const weeklySchedule = availability?.weeklySchedule || availability?.weekly_schedule || [];

  const quotePath = (offre?: string) => `/demande-devis/prestataire/${provider.id}${offre ? `?offre=${encodeURIComponent(offre)}` : ""}`;
  const quoteHref = (offre?: string) => (isAuthenticated ? quotePath(offre) : `/login?redirect=${encodeURIComponent(quotePath(offre))}`);
  const offerMins = (provider.offers || []).map((o: any) => Number(o.priceMin ?? o.price_min ?? 0)).filter((n: number) => n > 0);
  const startingPrice = offerMins.length ? Math.min(...offerMins) : null;

  return (
    <>
      <Breadcrumb title={businessName} />

      {/* Header profil */}
      <section className="nolva-profile-header padding-tb-40">
        <div className="container">
          <div className="row align-items-center g-4">
            <div className="col-auto">
              <div className="nolva-provider-avatar" style={{ width: "100px", height: "100px", fontSize: "40px" }}>
                {provider.user?.avatar || profilePhoto ? (
                  <img src={provider.user?.avatar || profilePhoto} alt={businessName} />
                ) : (
                  <span className="nolva-provider-initials">
                    {businessName.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
            </div>
            <div className="col">
              <div className="d-flex align-items-center gap-2 mb-1">
                <h2 className="mb-0">{businessName}</h2>
                {isVerified && (
                  <span className="nolva-badge-verified" style={{ background: "rgba(5,150,105,0.1)", color: "#059669" }}>
                    <i className="fi fi-rr-shield-check"></i> Verifie
                  </span>
                )}
              </div>
              <p className="text-muted mb-2">
                <i className="fi fi-rr-briefcase me-1"></i>{" "}
                {getProviderTypeLabel(provider, providerTypeCatalog)}
                &nbsp;&bull;&nbsp;
                <i className="fi fi-rr-marker me-1"></i> {provider.city}
                {ratingCount > 0 && (
                  <>
                    &nbsp;&bull;&nbsp;
                    <i className="fi fi-rr-star me-1"></i> {ratingAvg.toFixed(1)} ({ratingCount} avis)
                  </>
                )}
                {experienceYears > 0 && (
                  <>&nbsp;&bull;&nbsp;<i className="fi fi-rr-star me-1"></i> {experienceYears} ans d&apos;experience</>
                )}
              </p>
              <span className={`nolva-status ${isAvailable ? "available" : "busy"}`}>
                {isAvailable ? "Disponible" : "Actuellement indisponible"}
              </span>
            </div>
            <div className="col-auto">
              {isAuthenticated ? (
                <Link href={`/demande-devis/prestataire/${provider.id}`} className="gi-btn-1">
                  <i className="fi fi-rr-paper-plane"></i> Demander un devis
                </Link>
              ) : (
                <Link href={`/login?redirect=${encodeURIComponent(`/demande-devis/prestataire/${provider.id}`)}`} className="gi-btn-1">
                  <i className="fi fi-rr-paper-plane"></i> Demander un devis
                </Link>
              )}
              {provider.site_slug && (
                <a href={`/site/${provider.site_slug}`} className="gi-btn-2 ms-2" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <i className="fi fi-rr-globe"></i> Voir son site
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Contenu principal */}
      <section className="padding-tb-40">
        <div className="container">
          <div className="row g-4">

            {/* Colonne gauche */}
            <div className="col-lg-8">

              {/* Description */}
              {provider.description && (
                <div className="gi-vendor-dashboard-card mb-4">
                  <div className="gi-vendor-card-header">
                    <h5>A propos</h5>
                  </div>
                  <div className="gi-vendor-card-body">
                    <p style={{ color: "#4b5966", lineHeight: "1.7" }}>{provider.description}</p>
                  </div>
                </div>
              )}

              {/* Offres */}
              {provider.offers && provider.offers.length > 0 && (
                <div className="gi-vendor-dashboard-card mb-4">
                  <div className="gi-vendor-card-header">
                    <h5>Offres et tarifs</h5>
                  </div>
                  <div className="gi-vendor-card-body">
                    <div className="row g-3">
                      {provider.offers.map((offer: any, i: number) => {
                        const priceLabel = offerPriceLabel(offer);
                        const included = safeParseArray(offer.included);

                        return (
                          <div key={i} className="col-md-6">
                            <div className="nolva-offer-card">
                              <h6 style={{ fontWeight: 800 }}>{offer.name}</h6>
                              {priceLabel && <p className="offer-price">{priceLabel}</p>}
                              {offer.duration && <p className="text-muted" style={{ fontSize: "13px" }}>Duree : {offer.duration}</p>}
                              {included.length > 0 && (
                                <ul style={{ fontSize: "13px", color: "#4b5966", paddingLeft: "16px" }}>
                                  {included.map((item: string, j: number) => (
                                    <li key={j}>{item}</li>
                                  ))}
                                </ul>
                              )}
                              {offer.name && (
                                <Link href={quoteHref(offer.name)} className="nolva-offer-quote-link" style={{ fontSize: "13px", fontWeight: 700, color: "#27143F", textDecoration: "underline" }}>
                                  Demander un devis pour cette offre
                                </Link>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {portfolioPhotos.length > 0 && (
                <PortfolioGallery photos={portfolioPhotos} />
              )}
            </div>

            {/* Colonne droite */}
            <div className="col-lg-4">

              {/* Infos */}
              <div className="gi-vendor-dashboard-card mb-4">
                <div className="gi-vendor-card-header">
                  <h5>Informations</h5>
                </div>
                <div className="gi-vendor-card-body">
                  <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                    {provider.specialty && (
                      <li className="mb-2"><i className="fi fi-rr-star me-2" style={{ color: "var(--nolva-red)" }}></i> Specialite : {provider.specialty}</li>
                    )}
                    {provider.city && (
                      <li className="mb-2"><i className="fi fi-rr-marker me-2" style={{ color: "var(--nolva-red)" }}></i> Ville : {provider.city}</li>
                    )}
                    {travelPossible && (
                      <li className="mb-2"><i className="fi fi-rr-plane me-2" style={{ color: "var(--nolva-red)" }}></i> Deplacement possible</li>
                    )}
                    {eventTypes.length > 0 && (
                      <li className="mb-2">
                        <i className="fi fi-rr-calendar me-2" style={{ color: "var(--nolva-red)" }}></i>
                        Types d&apos;evenements : {eventTypes.join(", ")}
                      </li>
                    )}
                  </ul>
                </div>
              </div>

              {/* Agenda */}
              <div className="gi-vendor-dashboard-card mb-4">
                <div className="gi-vendor-card-header">
                  <h5>Agenda</h5>
                </div>
                <div className="gi-vendor-card-body">
                  <div className="d-flex gap-2 mb-3">
                    <span className="nolva-agenda-state available">Disponible</span>
                    <span className="nolva-agenda-state pending">En attente</span>
                    <span className="nolva-agenda-state unavailable">Indisponible</span>
                  </div>
                  {weeklySchedule.length > 0 && (
                    <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                      {weeklySchedule.map((item: any) => (
                        <li key={item.day} className="mb-2 d-flex justify-content-between gap-2">
                          <span style={{ textTransform: "capitalize" }}>{item.day}</span>
                          <strong>
                            {item.is_available
                              ? `${item.start_time || "--:--"} - ${item.end_time || "--:--"}`
                              : "Indisponible"}
                          </strong>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {(provider.instagram || provider.facebook || provider.tiktok) && (
                <div className="gi-vendor-dashboard-card">
                  <div className="gi-vendor-card-header">
                    <h5>Reseaux sociaux</h5>
                  </div>
                  <div className="gi-vendor-card-body">
                    {provider.instagram && (
                      <a href={`https://instagram.com/${provider.instagram}`} target="_blank" rel="noopener noreferrer"
                        className="d-block mb-2 text-decoration-none" style={{ color: "var(--nolva-red)" }}>
                        <i className="fi fi-brands-instagram me-2"></i> @{provider.instagram}
                      </a>
                    )}
                    {provider.facebook && (
                      <a href={`https://facebook.com/${provider.facebook}`} target="_blank" rel="noopener noreferrer"
                        className="d-block mb-2 text-decoration-none" style={{ color: "var(--nolva-red)" }}>
                        <i className="fi fi-brands-facebook me-2"></i> {provider.facebook}
                      </a>
                    )}
                    {provider.tiktok && (
                      <a href={`https://tiktok.com/@${provider.tiktok}`} target="_blank" rel="noopener noreferrer"
                        className="d-block text-decoration-none" style={{ color: "var(--nolva-red)" }}>
                        <i className="fi fi-brands-tik-tok me-2"></i> @{provider.tiktok}
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Suggestions */}
      {suggestions.length > 0 && (
        <section className="padding-tb-40" style={{ background: "#f8f9fa" }}>
          <div className="container">
            <h4 className="mb-3">NOLVA vous propose aussi</h4>
            <div className="row g-3">
              {suggestions.map((s: any) => (
                <div key={s.id} className="col-md-4 col-sm-6">
                  <Link href={`/prestataires/${s.id}`} className="text-decoration-none">
                    <div className="gi-vendor-dashboard-card h-100">
                      <div className="gi-vendor-card-body">
                        <h6 style={{ fontWeight: 700 }}>{s.businessName || s.business_name}</h6>
                        <p className="text-muted small mb-1">{s.type} — {s.city}</p>
                        <span className={`nolva-status ${s.isAvailable || s.is_available ? "available" : "busy"}`}>
                          {s.isAvailable || s.is_available ? "Disponible" : "Indisponible"}
                        </span>
                      </div>
                    </div>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
      {/* Action principale fixée en bas de l'écran sur smartphone (refonte NOLVA) */}
      <div className="nv-scope">
        <div className="nv-has-sticky" aria-hidden="true" />
        <div className="nv-sticky-cta" role="region" aria-label="Action principale">
          <div className="nv-sticky-price">
            {provider.businessName}
            <strong>{startingPrice ? `Dès ${startingPrice.toLocaleString("fr-FR")} FCFA` : "Sur devis"}</strong>
          </div>
          <Link href={quoteHref()} className="nv-btn nv-btn-gold">
            Demander un devis
          </Link>
        </div>
      </div>
    </>
  );
};

export default ProviderProfilePage;

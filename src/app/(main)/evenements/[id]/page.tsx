"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Breadcrumb from "@/components/breadcrumb/Breadcrumb";
import Spinner from "@/components/button/Spinner";
import Link from "next/link";
import { useSelector } from "react-redux";
import { RootState } from "@/store";
import { paymentsApi, eventsApi } from "@/lib/api";
import EventLocationMap from "@/components/events/EventLocationMap";
import EventCountdown from "@/components/events/EventCountdown";
import { toast } from "react-toastify";

const EventDetailPage = () => {
  const { id } = useParams();
  const [event, setEvent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedTicketTypeId, setSelectedTicketTypeId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [buying, setBuying] = useState(false);
  const isAuthenticated = useSelector(
    (state: RootState) => state.auth.isAuthenticated
  );
  const user = useSelector((state: RootState) => state.auth.user);
  const [regForm, setRegForm] = useState({
    first_name: user?.firstName || "",
    last_name: user?.lastName || "",
    phone: user?.phone || "",
    email: user?.email || "",
    consent_contact: false,
  });
  const [regLoading, setRegLoading] = useState(false);
  const [regDone, setRegDone] = useState<string | null>(null);
  const [guestForm, setGuestForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    consent_contact: false,
  });
  const [guestBuying, setGuestBuying] = useState(false);

  useEffect(() => {
    // Pré-remplir les champs vides quand le compte est chargé (redux asynchrone)
    if (user && !regDone) {
      setRegForm((prev) => ({
        first_name: prev.first_name || user.firstName || "",
        last_name: prev.last_name || user.lastName || "",
        phone: prev.phone || user.phone || "",
        email: prev.email || user.email || "",
        consent_contact: prev.consent_contact,
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, regDone]);

  const handleBuyTicket = async () => {
    if (!event) return;
    setBuying(true);
    try {
      const ticketTypes = event.ticket_types || event.ticketTypes || [];
      const payload: {
        event_id: number;
        quantity: number;
        ticket_type_id?: number;
        type?: string;
      } = { event_id: event.id, quantity };
      if (ticketTypes.length > 0) {
        if (!selectedTicketTypeId) {
          toast.error("Choisissez un type de billet");
          setBuying(false);
          return;
        }
        payload.ticket_type_id = selectedTicketTypeId;
      } else {
        payload.type = "standard";
      }
      const res = await paymentsApi.buyTicket(payload);
      const data = res.data;
      if (data.paymentUrl) {
        // Redirection vers FedaPay
        window.location.href = data.paymentUrl;
      } else if (data.ticket) {
        // Ticket gratuit ou sandbox confirmé directement
        toast.success(data.message || "Billet obtenu !");
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Erreur lors de l'achat");
    } finally {
      setBuying(false);
    }
  };

  const handleGuestBuyTicket = async () => {
    if (!event) return;

    if (
      !guestForm.first_name.trim() ||
      !guestForm.last_name.trim() ||
      !guestForm.phone.trim()
    ) {
      toast.error("Renseignez votre nom, prénom et numéro de téléphone.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestForm.email.trim())) {
      toast.error("Renseignez une adresse email valide.");
      return;
    }

    setGuestBuying(true);
    try {
      const ticketTypes = event.ticket_types || event.ticketTypes || [];
      const payload: {
        event_id: number;
        quantity: number;
        ticket_type_id?: number;
        type?: string;
        first_name: string;
        last_name: string;
        email: string;
        phone: string;
        consent_contact: boolean;
      } = {
        event_id: event.id,
        quantity,
        first_name: guestForm.first_name.trim(),
        last_name: guestForm.last_name.trim(),
        email: guestForm.email.trim(),
        phone: guestForm.phone.trim(),
        consent_contact: guestForm.consent_contact,
      };

      if (ticketTypes.length > 0) {
        if (!selectedTicketTypeId) {
          toast.error("Choisissez un type de billet");
          setGuestBuying(false);
          return;
        }
        payload.ticket_type_id = selectedTicketTypeId;
      } else {
        payload.type = "standard";
      }

      const res = await paymentsApi.buyGuestTicket(payload);
      const data = res.data;
      if (data.paymentUrl) {
        window.location.href = data.paymentUrl;
      } else if (data.tickets && data.transactionRef && data.guestToken) {
        // Billet gratuit : on passe par la page de confirmation pour
        // déclencher le téléchargement automatique et l’affichage des QR codes.
        window.location.href = `/paiement/confirmation?type=ticket&ref=${encodeURIComponent(
          data.transactionRef
        )}&guest=1&token=${encodeURIComponent(data.guestToken)}`;
      } else if (data.tickets) {
        toast.success(data.message || "Billets obtenus !");
      }
    } catch (err: any) {
      toast.error(
        err.response?.data?.message || "Erreur lors de l'achat du billet"
      );
    } finally {
      setGuestBuying(false);
    }
  };

  const fetchEvent = (eventId: string | string[]) =>
    fetch(`/api/events/${eventId}`)
      .then((res) => {
        if (!res.ok) throw new Error("Not found");
        return res.json();
      })
      .then((data) => {
        setEvent(data);
        const types = data.ticket_types || data.ticketTypes || [];
        if (types.length > 0) {
          setSelectedTicketTypeId((prev) => {
            if (prev && types.some((t: any) => t.id === prev)) return prev;
            return types[0].id;
          });
        }
        return data;
      });

  useEffect(() => {
    if (!id) return;
    fetchEvent(id)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading)
    return (
      <div className="text-center py-5">
        <Spinner />
      </div>
    );

  if (error || !event)
    return (
      <div className="container py-5 text-center">
        <div style={{ fontSize: "64px", marginBottom: "16px" }}>
          <i className="fi fi-rr-calendar-exclamation"></i>
        </div>
        <h4>Evenement introuvable</h4>
        <p style={{ color: "#999", marginBottom: "20px" }}>
          Cet evenement n&apos;existe pas ou a ete supprime.
        </p>
        <Link href="/evenements" className="gi-btn-1">
          Voir tous les evenements
        </Link>
      </div>
    );

  const ticketTypes: {
    id: number;
    label: string;
    price: number;
    available?: number;
    quantity?: number;
    sold?: number;
  }[] = event.ticket_types || event.ticketTypes || [];

  const selectedType = ticketTypes.find((t) => t.id === selectedTicketTypeId);
  const unitPrice = selectedType
    ? Number(selectedType.price)
    : Number(event.ticketPrice || event.ticket_price || 0);
  const isFreeTicket = unitPrice <= 0;

  const isFreeEvent =
    ticketTypes.length > 0
      ? ticketTypes.every((t) => Number(t.price) <= 0)
      : Number(event.ticketPrice || event.ticket_price || 0) <= 0;

  const isReferencedEvent = Boolean(
    event.referenced ?? event.is_referenced ?? event.isReferenced
  );

  const handleRegisterFree = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event) return;
    if (!regForm.first_name.trim() || !regForm.last_name.trim() || !regForm.phone.trim()) {
      toast.error("Renseignez votre nom, prénom et numéro de téléphone.");
      return;
    }
    if (!regForm.email.trim()) {
      toast.error("Renseignez votre adresse email.");
      return;
    }
    setRegLoading(true);
    try {
      const res = await eventsApi.registerFree(event.id, {
        first_name: regForm.first_name.trim(),
        last_name: regForm.last_name.trim(),
        phone: regForm.phone.trim(),
        email: regForm.email.trim(),
        consent_contact: regForm.consent_contact,
      });
      setRegDone(res.data?.message || "Inscription confirmée !");
      // Rafraîchir l'événement : le compteur de places baisse à chaque
      // inscription et SOLD OUT s'affiche dès que la capacité est atteinte.
      await fetchEvent(event.id);
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Erreur lors de l'inscription");
    } finally {
      setRegLoading(false);
    }
  };

  const availableTickets =
    ticketTypes.length > 0
      ? selectedType
        ? selectedType.available === 999999
          ? 999
          : (selectedType.available ?? 0)
        : null
      : event.availableTickets ?? null;
  const ticketCount = Number(event.ticketCount || event.ticket_count || 0);
  const expectedParticipants = Number(
    event.expectedParticipants ?? event.expected_participants ?? 0
  );
  const registered = Number(event.registrationsCount ?? event.registrations_count ?? 0);
  const ticketsSoldCount = Number(event.ticketsSold ?? event.tickets_sold ?? 0);
  const ticketsAllSoldOut =
    ticketTypes.length > 0 &&
    ticketTypes.every(
      (t) => (t.quantity ?? 0) > 0 && (t.available ?? 0) <= 0
    );
  const isSoldOut =
    ticketsAllSoldOut ||
    Boolean(event.is_sold_out) ||
    (ticketCount > 0 && ticketsSoldCount >= ticketCount) ||
    (expectedParticipants > 0 && registered >= expectedParticipants);
  const eventDate = event.eventDate || event.event_date;
  const formattedDate = eventDate
    ? new Date(eventDate).toLocaleDateString("fr-FR", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "Date a confirmer";

  const formattedTime = eventDate
    ? new Date(eventDate).toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";
  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/evenements/${event.shareSlug || event.share_slug || event.id}`
      : "";
  const copyShareLink = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    toast.success("Lien de l'evenement copie");
  };

  return (
    <>
      <Breadcrumb title={event.title || "Evenement"} />

      {/* Hero evenement */}
      <section className="nolva-event-hero">
        <div className="container">
          <div className="row align-items-center g-4">
            {/* Image ou placeholder */}
            <div className="col-lg-6">
              <div className="nolva-event-hero-image">
                {event.image || event.cover_image ? (
                  <img
                    src={event.image || event.cover_image}
                    alt={event.title}
                  />
                ) : (
                  <div className="nolva-event-hero-placeholder">
                    <i className="fi fi-rr-calendar-star"></i>
                    <span>{event.title}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Infos */}
            <div className="col-lg-6">
              <div className="nolva-event-hero-info">
                <span className="nolva-event-status-badge">
                  {isReferencedEvent
                    ? "Référencé"
                    : event.status === "upcoming"
                      ? "A venir"
                      : event.status === "ongoing"
                        ? "En cours"
                        : event.status}
                </span>
                {isSoldOut && (
                  <div className="nolva-sold-out-banner">
                    <i className="fi fi-rr-ban"></i>
                    <span>SOLD OUT</span>
                  </div>
                )}
                <h1 className="nolva-event-hero-title">{event.title}</h1>
                <div className="mb-3">
                  <EventCountdown eventDate={event.event_date || event.eventDate} />
                </div>
                <button type="button" className="btn btn-outline-secondary btn-sm mb-3" onClick={copyShareLink}>
                  Copier le lien
                </button>

                <div className="nolva-event-hero-meta">
                  <div className="nolva-event-meta-item">
                    <i className="fi fi-rr-calendar"></i>
                    <div>
                      <strong>Date</strong>
                      <span>{formattedDate}</span>
                    </div>
                  </div>
                  {formattedTime && (
                    <div className="nolva-event-meta-item">
                      <i className="fi fi-rr-clock"></i>
                      <div>
                        <strong>Heure</strong>
                        <span>{formattedTime}</span>
                      </div>
                    </div>
                  )}
                  <div className="nolva-event-meta-item">
                    <i className="fi fi-rr-marker"></i>
                    <div>
                      <strong>Lieu</strong>
                      <span>
                        {event.location || event.city || "Benin"}
                      </span>
                    </div>
                  </div>
                  {event.organizer && (
                    <div className="nolva-event-meta-item">
                      <i className="fi fi-rr-user"></i>
                      <div>
                        <strong>Organisateur</strong>
                        <span>
                          {event.organizer.first_name ||
                            event.organizer.firstName}{" "}
                          {event.organizer.last_name ||
                            event.organizer.lastName}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Prix et billets */}
                <div className="nolva-event-ticket-box" id="billets" style={{ scrollMarginTop: 90 }}>
                  {isReferencedEvent ? (
                    <div
                      className="alert alert-light border mt-3 mb-2"
                      role="alert"
                      style={{ borderRadius: "8px" }}
                    >
                      <i className="fi fi-rr-info me-2"></i>
                      Cet événement est référencé sur NOLVA : il est présenté à titre
                      informatif. Les billets et les inscriptions ne sont pas disponibles
                      sur la plateforme.
                    </div>
                  ) : null}
                  {!isReferencedEvent && (
                    <div className="nolva-event-price-display">
                      <span className="label">
                        {ticketTypes.length > 1 ? "Tarifs" : "Prix du billet"}
                      </span>
                    <span className="price">
                      {ticketTypes.length > 0 ? (
                        ticketTypes.length === 1 ? (
                          Number(ticketTypes[0].price) > 0 ? (
                            `${Number(ticketTypes[0].price).toLocaleString("fr-FR")} FCFA`
                          ) : (
                            "Gratuit"
                          )
                        ) : (
                          <span style={{ fontSize: "14px" }}>
                            {ticketTypes
                              .map(
                                (t) =>
                                  Number(t.price) > 0
                                    ? `${t.label} : ${Number(t.price).toLocaleString("fr-FR")} FCFA`
                                    : `${t.label} : Gratuit`
                              )
                              .join(" · ")}
                          </span>
                        )
                      ) : event.ticketPrice || event.ticket_price ? (
                        `${Number(event.ticketPrice || event.ticket_price).toLocaleString("fr-FR")} FCFA`
                      ) : (
                        "Gratuit"
                      )}
                      </span>
                    </div>
                  )}
                  {!isReferencedEvent && availableTickets !== null && (
                    <div className="nolva-event-tickets-left">
                      <div className="progress-bar-wrapper">
                        <div
                          className="progress-bar-fill"
                          style={{
                            width: `${Math.min(
                              100,
                              (ticketCount > 0
                                ? (event.ticketsSold || event.tickets_sold || 0) / ticketCount
                                : expectedParticipants > 0
                                  ? registered / expectedParticipants
                                  : 0) * 100
                            )}%`,
                          }}
                        ></div>
                      </div>
                      <span
                        style={
                          availableTickets <= 0
                            ? { color: "var(--nolva-red)", fontWeight: 900, letterSpacing: "1px" }
                            : undefined
                        }
                      >
                        {availableTickets > 0
                          ? `${availableTickets} places restantes`
                          : "SOLD OUT"}
                      </span>
                    </div>
                  )}
                  {!isReferencedEvent && isFreeEvent ? (
                    isSoldOut ? (
                      <div
                        className="alert alert-warning mt-3 mb-2"
                        role="alert"
                        style={{ borderRadius: "8px" }}
                      >
                        <i className="fi fi-rr-ban me-2"></i>
                        Cet événement est complet : il n&apos;y a plus de places disponibles.
                      </div>
                    ) : availableTickets === 0 ? (
                      <>
                        <div
                          className="alert alert-success mt-3 mb-2"
                          role="alert"
                          style={{ borderRadius: "8px" }}
                        >
                          <i className="fi fi-rr-check-circle me-2"></i>
                          {regDone}
                        </div>
                        <button
                          type="button"
                          className="btn btn-outline-secondary w-100"
                          onClick={() => {
                            setRegDone(null);
                            setRegForm({
                              first_name: "",
                              last_name: "",
                              phone: "",
                              email: "",
                              consent_contact: false,
                            });
                          }}
                        >
                          Inscrire une autre personne
                        </button>
                      </>
                    ) : (
                      <form onSubmit={handleRegisterFree} className="mt-3">
                        <div className="row g-2">
                          <div className="col-6">
                            <label className="form-label fw-semibold" style={{ fontSize: "13px" }}>
                              Nom *
                            </label>
                            <input
                              type="text"
                              className="form-control"
                              placeholder="Votre nom"
                              value={regForm.last_name}
                              onChange={(e) =>
                                setRegForm({ ...regForm, last_name: e.target.value })
                              }
                              style={{ borderRadius: "8px", fontSize: "14px" }}
                            />
                          </div>
                          <div className="col-6">
                            <label className="form-label fw-semibold" style={{ fontSize: "13px" }}>
                              Prénom *
                            </label>
                            <input
                              type="text"
                              className="form-control"
                              placeholder="Votre prénom"
                              value={regForm.first_name}
                              onChange={(e) =>
                                setRegForm({ ...regForm, first_name: e.target.value })
                              }
                              style={{ borderRadius: "8px", fontSize: "14px" }}
                            />
                          </div>
                          <div className="col-12">
                            <label className="form-label fw-semibold" style={{ fontSize: "13px" }}>
                              Numéro de téléphone *
                            </label>
                            <input
                              type="tel"
                              className="form-control"
                              placeholder="Ex : +229 01 00 00 00 00"
                              value={regForm.phone}
                              onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                              style={{ borderRadius: "8px", fontSize: "14px" }}
                            />
                          </div>
                          <div className="col-12">
                            <label className="form-label fw-semibold" style={{ fontSize: "13px" }}>
                              Adresse email (gmail) *
                            </label>
                            <input
                              type="email"
                              className="form-control"
                              placeholder="Ex : votrenom@gmail.com"
                              value={regForm.email}
                              onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                              required
                              style={{ borderRadius: "8px", fontSize: "14px" }}
                            />
                            <p className="small text-muted mt-1 mb-0" style={{ fontSize: "12px" }}>
                              Le mail de confirmation avec l&apos;affiche et les détails de
                              l&apos;événement sera envoyé sur cette adresse.
                            </p>
                          </div>
                        </div>
                        <div className="form-check mt-3" style={{ fontSize: "13px" }}>
                          <input
                            className="form-check-input"
                            type="checkbox"
                            id="consent-contact-checkbox"
                            checked={regForm.consent_contact}
                            onChange={(e) =>
                              setRegForm({ ...regForm, consent_contact: e.target.checked })
                            }
                          />
                          <label
                            className="form-check-label"
                            htmlFor="consent-contact-checkbox"
                            style={{ fontSize: "13px" }}
                          >
                            J&apos;accepte que l&apos;organisateur reçoive mes coordonnées et me
                            contacte si possible.
                          </label>
                        </div>
                        <button
                          type="submit"
                          className="gi-btn-1 nolva-btn-reserve w-100 mt-3"
                          disabled={regLoading}
                        >
                          {regLoading ? (
                            <>
                              <Spinner /> Inscription...
                            </>
                          ) : (
                            <>
                              <i className="fi fi-rr-user-add"></i> S&apos;inscrire gratuitement
                            </>
                          )}
                        </button>
                        <p
                          className="small text-muted mt-2 mb-0"
                          style={{ fontSize: "12px" }}
                        >
                          <i className="fi fi-rr-shield-check" style={{ color: "#059669" }}></i>{" "}
                          {regForm.consent_contact
                            ? "L'organisateur recevra vos coordonnées et pourra vous contacter."
                            : "Un mail de confirmation vous sera envoyé avec l'affiche et les détails."}
                        </p>
                      </form>
                    )
                  ) : !isReferencedEvent && isSoldOut ? (
                    <div
                      className="alert alert-warning mt-3 mb-2"
                      role="alert"
                      style={{ borderRadius: "8px" }}
                    >
                      <i className="fi fi-rr-ban me-2"></i>
                      Cet événement est complet : il n&apos;y a plus de billets disponibles.
                    </div>
                  ) : !isReferencedEvent && availableTickets !== 0 ? (
                    <>
                      <div className="mt-3 mb-2">
                        {ticketTypes.length > 0 ? (
                          <>
                            <label className="form-label fw-semibold" style={{ fontSize: "13px" }}>
                              Type de billet *
                            </label>
                            <select
                              className="form-select mb-2"
                              value={selectedTicketTypeId ?? ""}
                              onChange={(e) =>
                                setSelectedTicketTypeId(Number(e.target.value) || null)
                              }
                              style={{ borderRadius: "8px", fontSize: "14px" }}
                            >
                              {ticketTypes.map((t) => (
                                <option key={t.id} value={t.id} disabled={(t.available ?? 0) === 0}>
                                  {t.label} — {Number(t.price).toLocaleString("fr-FR")} FCFA
                                  {(t.available ?? 0) > 0
                                    ? ` (${t.available} restants)`
                                    : " — SOLD OUT"}
                                </option>
                              ))}
                            </select>
                          </>
                        ) : null}
                        <label className="form-label fw-semibold" style={{ fontSize: "13px" }}>Quantité</label>
                        <input
                          type="number"
                          className="form-control"
                          min={1}
                          max={20}
                          value={quantity}
                          onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                          style={{ borderRadius: "8px", fontSize: "14px" }}
                        />
                      </div>

                      {!isAuthenticated && (
                        <div className="mt-3 mb-2">
                          <div
                            className="alert alert-light border mb-3"
                            role="alert"
                            style={{ borderRadius: "10px", fontSize: "13px" }}
                          >
                            <i className="fi fi-rr-info me-2" style={{ color: "var(--nolva-gold)" }}></i>
                            Pas besoin de compte : votre billet sera envoyé à l’adresse email
                            renseignée et téléchargé automatiquement après le paiement.
                          </div>
                          <div className="row g-2">
                            <div className="col-6">
                              <label className="form-label fw-semibold" style={{ fontSize: "13px" }}>
                                Nom *
                              </label>
                              <input
                                type="text"
                                className="form-control"
                                placeholder="Votre nom"
                                value={guestForm.last_name}
                                onChange={(e) =>
                                  setGuestForm({ ...guestForm, last_name: e.target.value })
                                }
                                style={{ borderRadius: "8px", fontSize: "14px" }}
                              />
                            </div>
                            <div className="col-6">
                              <label className="form-label fw-semibold" style={{ fontSize: "13px" }}>
                                Prénom *
                              </label>
                              <input
                                type="text"
                                className="form-control"
                                placeholder="Votre prénom"
                                value={guestForm.first_name}
                                onChange={(e) =>
                                  setGuestForm({ ...guestForm, first_name: e.target.value })
                                }
                                style={{ borderRadius: "8px", fontSize: "14px" }}
                              />
                            </div>
                            <div className="col-12">
                              <label className="form-label fw-semibold" style={{ fontSize: "13px" }}>
                                Adresse email *
                              </label>
                              <input
                                type="email"
                                className="form-control"
                                placeholder="Ex : votrenom@gmail.com"
                                value={guestForm.email}
                                onChange={(e) =>
                                  setGuestForm({ ...guestForm, email: e.target.value })
                                }
                                style={{ borderRadius: "8px", fontSize: "14px" }}
                              />
                            </div>
                            <div className="col-12">
                              <label className="form-label fw-semibold" style={{ fontSize: "13px" }}>
                                Numéro de téléphone *
                              </label>
                              <input
                                type="tel"
                                className="form-control"
                                placeholder="Ex : +229 01 00 00 00 00"
                                value={guestForm.phone}
                                onChange={(e) =>
                                  setGuestForm({ ...guestForm, phone: e.target.value })
                                }
                                style={{ borderRadius: "8px", fontSize: "14px" }}
                              />
                            </div>
                          </div>
                          <div className="form-check mt-3" style={{ fontSize: "12px" }}>
                            <input
                              className="form-check-input"
                              type="checkbox"
                              id="guest-consent-contact"
                              checked={guestForm.consent_contact}
                              onChange={(e) =>
                                setGuestForm({ ...guestForm, consent_contact: e.target.checked })
                              }
                            />
                            <label className="form-check-label" htmlFor="guest-consent-contact">
                              J’accepte que l’organisateur puisse me contacter au sujet de l’événement.
                            </label>
                          </div>
                        </div>
                      )}

                      {unitPrice > 0 ? (
                        <p style={{ fontSize: "13px", fontWeight: 600, margin: "8px 0" }}>
                          Total : {(unitPrice * quantity).toLocaleString("fr-FR")} FCFA
                          {selectedType?.label ? ` (${selectedType.label})` : ""}
                        </p>
                      ) : null}
                      {!isFreeTicket ? (
                        <p style={{ fontSize: "12px", color: "var(--nolva-gray)", margin: "8px 0" }}>
                          <i className="fi fi-rr-shield-check" style={{ color: "#059669" }}></i>{" "}
                          Paiement securise via NOLVA (FedaPay).{" "}
                          <Link href="/politique-nolva" style={{ fontSize: "12px" }}>
                            En savoir plus
                          </Link>
                        </p>
                      ) : null}
                      <button
                        className="gi-btn-1 nolva-btn-reserve w-100"
                        onClick={isAuthenticated ? handleBuyTicket : handleGuestBuyTicket}
                        disabled={isAuthenticated ? buying : guestBuying}
                      >
                        {(isAuthenticated ? buying : guestBuying) ? (
                          <><Spinner /> Traitement...</>
                        ) : (
                          <><i className="fi fi-rr-ticket"></i> {isFreeTicket ? "Obtenir un billet gratuit" : "Acheter un billet"}</>
                        )}
                      </button>
                      {!isAuthenticated && (
                        <p
                          className="small text-muted mt-2 mb-0 text-center"
                          style={{ fontSize: "12px" }}
                        >
                          Vous avez déjà un compte ?{" "}
                          <Link href="/login" style={{ color: "var(--nolva-gold-dark)", fontWeight: 600 }}>
                            Connectez-vous
                          </Link>{" "}
                          pour retrouver vos billets dans votre dashboard.
                        </p>
                      )}
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Description */}
      {event.description && (
        <section className="padding-tb-40">
          <div className="container">
            <div className="row">
              <div className="col-lg-8">
                <div className="gi-vendor-dashboard-card">
                  <div className="gi-vendor-card-header">
                    <h5>A propos de cet evenement</h5>
                  </div>
                  <div className="gi-vendor-card-body">
                    <p
                      style={{
                        color: "#4b5966",
                        lineHeight: "1.8",
                        fontSize: "15px",
                        whiteSpace: "pre-line",
                      }}
                    >
                      {event.description}
                    </p>
                  </div>
                </div>
              </div>
              <div className="col-lg-4">
                <div className="gi-vendor-dashboard-card">
                  <div className="gi-vendor-card-header">
                    <h5>Informations pratiques</h5>
                  </div>
                  <div className="gi-vendor-card-body">
                    <ul
                      style={{
                        listStyle: "none",
                        padding: 0,
                        margin: 0,
                      }}
                    >
                      <li className="mb-3">
                        <i
                          className="fi fi-rr-calendar me-2"
                          style={{ color: "var(--nolva-red)" }}
                        ></i>
                        <strong>Date :</strong> {formattedDate}
                      </li>
                      {formattedTime && (
                        <li className="mb-3">
                          <i
                            className="fi fi-rr-clock me-2"
                            style={{ color: "var(--nolva-red)" }}
                          ></i>
                          <strong>Heure :</strong> {formattedTime}
                        </li>
                      )}
                      <li className="mb-3">
                        <i
                          className="fi fi-rr-marker me-2"
                          style={{ color: "var(--nolva-red)" }}
                        ></i>
                        <strong>Lieu :</strong>{" "}
                        {event.location || "Non precise"}
                      </li>
                      <li className="mb-3">
                        <i
                          className="fi fi-rr-map me-2"
                          style={{ color: "var(--nolva-red)" }}
                        ></i>
                        <strong>Ville :</strong>{" "}
                        {event.city || "Non precisee"}
                      </li>
                    </ul>
                    <div className="mt-3">
                      <EventLocationMap
                        latitude={event.latitude}
                        longitude={event.longitude}
                        locationName={event.location}
                        canEdit={false}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
      {/* Action principale fixée en bas de l'écran sur smartphone (refonte NOLVA) */}
      <div className="nv-scope">
        <div className="nv-has-sticky" aria-hidden="true" />
        <div className="nv-sticky-cta" role="region" aria-label="Action principale">
          <div className="nv-sticky-price">
            {isReferencedEvent ? "Événement référencé" : isFreeEvent ? "Entrée" : "Billets"}
            <strong>
              {isReferencedEvent
                ? "Billetterie externe"
                : isSoldOut
                  ? "Complet"
                  : isFreeEvent
                    ? "Gratuit"
                    : `Dès ${Math.min(
                        ...(ticketTypes.length
                          ? ticketTypes.map((t) => Number(t.price)).filter((p) => p > 0)
                          : [Number(event.ticketPrice || event.ticket_price || 0)])
                      ).toLocaleString("fr-FR")} FCFA`}
            </strong>
          </div>
          <button
            type="button"
            className={`nv-btn ${isSoldOut && !isReferencedEvent ? "nv-btn-outline" : "nv-btn-gold"}`}
            disabled={isSoldOut && !isReferencedEvent}
            onClick={() => document.getElementById("billets")?.scrollIntoView({ behavior: "smooth", block: "start" })}
          >
            {isReferencedEvent
              ? "Infos billetterie"
              : isSoldOut
                ? "Complet"
                : isFreeEvent
                  ? "S’inscrire gratuitement"
                  : "Choisir mes billets"}
          </button>
        </div>
      </div>
    </>
  );
};

export default EventDetailPage;

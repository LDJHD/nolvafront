"use client";
import { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/store";
import { reservationsApi, quoteRequestsApi, eventsApi } from "@/lib/api";
import ReservationPaymentActions from "./ReservationPaymentActions";
import { downloadPaymentProof } from "@/lib/downloadPaymentProof";
import { downloadRegistrationsPdf } from "@/lib/downloadRegistrationsPdf";
import Link from "next/link";
import { ClientOverview, OrganizerStats } from "./UserOverview";
import { money } from "../dashkit/charts";
import { DashShell, useTab } from "../dashkit/kit";
import { clientNav, organizerNav } from "../dashkit/shell";
import { DataTable, RowMenu, fetchAll } from "../dashkit/table";
import { Col, Form, Modal, Row } from "react-bootstrap";
import { emptyTicketRow, type TicketDraft } from "@/lib/eventPublishGuide";
import EventLocationMap from "@/components/events/EventLocationMap";
import { useEventTypes } from "@/lib/useCatalog";

/** Statut du paiement d’un billet (refonte accueil, point 3 : « Après l’achat »). */
function ticketPaymentLabel(t: any): string {
  const paidAt = t.paidAt || t.paid_at;
  const amount = Number(t.amount || 0);
  if (t.status === "cancelled") return "Annulé";
  if (amount === 0) return "Gratuit";
  if (paidAt) return `Payé le ${new Date(paidAt).toLocaleDateString("fr-FR", { timeZone: "Africa/Porto-Novo" })}`;
  if (["valid", "upcoming", "used"].includes(t.status)) return "Payé";
  return "En attente de paiement";
}

const UserDashboard = ({ organizer = false }: { organizer?: boolean } = {}) => {
  const [reservations, setReservations] = useState<any[]>([]);
  const [quoteRequests, setQuoteRequests] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [myEvents, setMyEvents] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useTab(
    organizer ? ["organizer", "events"] : ["overview", "reservations", "quotes", "tickets", "events", "organizer"],
    organizer ? "organizer" : "overview"
  );
  const [totals, setTotals] = useState<Record<string, number>>({});
  const [change, setChange] = useState<{ event: any; kind: "move" | "cancel"; value: string; busy?: boolean; error?: string } | null>(null);
  const [resend, setResend] = useState<{ id: number; ok: boolean; msg: string } | null>(null);
  const [resending, setResending] = useState<number | null>(null);
  const resendTicket = async (t: any) => {
    setResending(t.id);
    setResend(null);
    try {
      const r = await eventsApi.resendTickets(t.id);
      setResend({ id: t.id, ok: true, msg: r.data?.message || "Billets renvoyés." });
    } catch (e: any) {
      setResend({ id: t.id, ok: false, msg: e?.response?.data?.message || "Renvoi impossible pour le moment." });
    } finally {
      setResending(null);
    }
  };
  const [loading, setLoading] = useState(true);
  const [editingEvent, setEditingEvent] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({
    event_type: "",
    title: "",
    description: "",
    event_date: "",
    city: "",
    location: "",
    latitude: null as number | null,
    longitude: null as number | null,
    image: "",
    expected_participants: "",
    is_free: true,
  });
  const [editTickets, setEditTickets] = useState<TicketDraft[]>([emptyTicketRow()]);
  const [savingEvent, setSavingEvent] = useState(false);
  const [scanEvent, setScanEvent] = useState<any | null>(null);
  const [scanQrCode, setScanQrCode] = useState("");
  const [scanResult, setScanResult] = useState<any | null>(null);
  const [scanning, setScanning] = useState(false);
  const [registrationsEvent, setRegistrationsEvent] = useState<any | null>(null);
  const [registrations, setRegistrations] = useState<any[]>([]);
  const [registrationsLoading, setRegistrationsLoading] = useState(false);
  const scanVideoRef = useRef<HTMLVideoElement | null>(null);
  const scanStreamRef = useRef<MediaStream | null>(null);
  const scanLoopRef = useRef<number | null>(null);
  const { types: eventTypes, loading: eventTypesLoading } = useEventTypes();

  const user = useSelector((state: RootState) => state.auth.user);
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);

  const fetchData = async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    try {
      const [resRes, qRes, tRes, eRes] = await Promise.allSettled([
        fetchAll(reservationsApi.myReservations),
        fetchAll(quoteRequestsApi.myRequests),
        fetchAll(eventsApi.myTickets),
        fetchAll(eventsApi.myEvents),
      ]);
      const take = (r: PromiseSettledResult<{ rows: any[]; total: number }>, set: (rows: any[]) => void) => {
        if (r.status !== "fulfilled") return 0;
        set(r.value.rows);
        return r.value.total;
      };
      setTotals({ reservations: take(resRes, setReservations), quotes: take(qRes, setQuoteRequests), tickets: take(tRes, setTickets), events: take(eRes, setMyEvents) });
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [isAuthenticated]);

  // Arrêt de la caméra au démontage. Passe par une référence : le premier rendu peut sortir
  // plus haut (utilisateur pas encore authentifié) avant la déclaration de stopQrCamera.
  const stopQrCameraRef = useRef<() => void>(() => {});
  useEffect(() => {
    return () => stopQrCameraRef.current();
  }, []);

  if (!isAuthenticated) {
    return (
      <div className="container py-5 text-center">
        <p>Connectez-vous pour accéder à votre espace. <Link href="/login">Se connecter</Link></p>
      </div>
    );
  }

  const statusLabel = (status: string) => {
    const map: any = {
      pending: "En attente",
      confirmed: "Confirmée",
      completed: "Terminée",
      cancelled: "Annulée",
      accepted: "Acceptée",
      rejected: "Refusée",
      declined: "Refusée",
      negotiating: "En discussion",
      paid: "Payée",
      upcoming: "À venir",
      ongoing: "En cours",
      disputed: "En litige",
    };
    return map[status] || status;
  };

  const paymentLabel = (status: string) => {
    const map: any = {
      pending: "En attente",
      unpaid: "Non payé",
      deposit_paid: "Acompte payé",
      fully_paid: "Payé (séquestre)",
      paid: "Payé",
      refunded: "Remboursé",
    };
    return map[status] || status;
  };

  const eventDateValue = (event: any) => event.eventDate || event.event_date;
  const isApprovedValue = (event: any) => Boolean(event.isApproved ?? event.is_approved);

  const eventValidationLabel = (event: any) => {
    if (event.status === "cancelled") return "Annulé";
    return isApprovedValue(event) ? "Validé" : "En attente de validation";
  };

  const formatLocalDateForApi = (local: string) => {
    if (!local || !local.includes("T")) return local;
    const [date, time] = local.split("T");
    return `${date} ${time.length === 5 ? `${time}:00` : time}`;
  };

  const eventShareUrl = (event: any) => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/evenements/${event.shareSlug || event.share_slug || event.id}`;
  };

  const copyEventLink = async (event: any) => {
    const url = eventShareUrl(event);
    if (!url) return;
    await navigator.clipboard.writeText(url);
    alert("Lien de l’événement copié.");
  };

  const toDateTimeLocalValue = (value: string) => {
    if (!value) return "";
    // La date renvoyée par l'API est déjà l'heure locale enregistrée (suffixe Z factice).
    // On la découpe directement SANS passer par Date/toISOString pour éviter tout décalage.
    const raw = value.includes(" ") ? value.replace(" ", "T") : value;
    const match = raw.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
    if (match) return `${match[1]}T${match[2]}`;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : value.slice(0, 16);
  };

  const fileToEventImage = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const max = 1200;
          let w = img.width;
          let h = img.height;
          if (w > max) {
            h = (h * max) / w;
            w = max;
          }
          canvas.width = w;
          canvas.height = h;
          canvas.getContext("2d")?.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        };
        img.onerror = reject;
        img.src = String(reader.result || "");
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const openEditEvent = (event: any) => {
    if (isApprovedValue(event)) {
      alert("Cet événement est déjà validé par l’administration.");
      return;
    }
    const tickets = event.ticketTypes || event.ticket_types || [];
    setEditingEvent(event);
    setEditForm({
      event_type: event.eventType || event.event_type || "",
      title: event.title || "",
      description: event.description || "",
      event_date: eventDateValue(event) ? toDateTimeLocalValue(eventDateValue(event)) : "",
      city: event.city || "",
      location: event.location || "",
      latitude: event.latitude ?? null,
      longitude: event.longitude ?? null,
      image: event.image || event.cover_image || "",
      expected_participants: event.expectedParticipants ?? event.expected_participants ?? "",
      is_free: tickets.length === 0 && Number(event.ticketPrice || event.ticket_price || 0) === 0,
    });
    setEditTickets(
      tickets.length > 0
        ? tickets.map((ticket: any) => ({
            label: ticket.label || "",
            price: String(ticket.price ?? ""),
            quantity: String(ticket.quantity ?? ""),
          }))
        : [{ label: "Standard", price: String(event.ticketPrice || event.ticket_price || 0), quantity: String(event.ticketCount || event.ticket_count || 0) }]
    );
  };

  const updateEditTicket = (index: number, field: keyof TicketDraft, value: string) => {
    setEditTickets((prev) => prev.map((ticket, i) => (i === index ? { ...ticket, [field]: value } : ticket)));
  };

  const submitEditEvent = async () => {
    if (!editingEvent) return;
    if (!editForm.title.trim() || !editForm.event_type || !editForm.event_date || !editForm.city.trim()) {
      alert("Complétez le type, le titre, la date et la ville.");
      return;
    }
    const ticketTypes = editForm.is_free
      ? []
      : editTickets
          .filter((ticket) => ticket.label.trim())
          .map((ticket) => ({
            label: ticket.label.trim(),
            price: Number(ticket.price) || 0,
            quantity: Number(ticket.quantity) || 0,
          }));
    if (!editForm.is_free && ticketTypes.length === 0) {
      alert("Ajoutez au moins un type de billet.");
      return;
    }
    setSavingEvent(true);
    try {
      await eventsApi.updateMine(editingEvent.id, {
        title: editForm.title.trim(),
        description: editForm.description.trim() || undefined,
        event_type: editForm.event_type,
        event_date: formatLocalDateForApi(editForm.event_date),
        city: editForm.city.trim(),
        location: editForm.location.trim() || undefined,
        latitude: editForm.latitude || undefined,
        longitude: editForm.longitude || undefined,
        image: editForm.image || undefined,
        ticket_types: ticketTypes,
        ticket_price: editForm.is_free ? 0 : undefined,
        ticket_count: editForm.is_free ? 0 : undefined,
        expected_participants: editForm.is_free
          ? Number(editForm.expected_participants) || 0
          : undefined,
      });
      setEditingEvent(null);
      await fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || "Impossible de modifier cet événement.");
    } finally {
      setSavingEvent(false);
    }
  };

  const handleEditEventImageChange = async (file?: File) => {
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      alert("Image trop volumineuse (max 3 Mo).");
      return;
    }
    try {
      const image = await fileToEventImage(file);
      setEditForm((prev) => ({ ...prev, image }));
    } catch (err: any) {
      alert(err.response?.data?.message || "Impossible de modifier la photo.");
    }
  };

  const submitChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!change) return;
    setChange({ ...change, busy: true, error: "" });
    try {
      if (change.kind === "move") await eventsApi.rescheduleMine(change.event.id, { event_date: formatLocalDateForApi(change.value) });
      else await eventsApi.cancelMine(change.event.id, { reason: change.value.trim() || undefined });
      setChange(null);
      await fetchData();
    } catch (err: any) {
      setChange({ ...change, busy: false, error: err.response?.data?.message || "Modification impossible pour le moment." });
    }
  };

  const untreatedCount = reservations.filter((r: any) => r.status === "pending").length;

  const downloadTicket = (ticket: any) => {
    const qrCode = ticket.qrCode || ticket.qr_code;
    const ticketCode = ticket.ticketCode || `NOLVA-TICKET-${String(ticket.id).padStart(6, "0")}`;
    downloadPaymentProof({
      title: "Ticket NOLVA",
      subtitle: ticket.event?.title || "Billet événement",
      fileName: ticketCode,
      qrCode,
      fields: [
        { label: "Ticket unique", value: ticketCode },
        { label: "Numéro de transaction", value: ticket.transactionReference || ticket.transaction_reference },
        { label: "Événement", value: ticket.event?.title },
        { label: "Type", value: ticket.type },
        { label: "Montant", value: ticket.amount ? `${Number(ticket.amount).toLocaleString("fr-FR")} FCFA` : null },
        { label: "Date de l’événement", value: ticket.event?.event_date ? new Date(ticket.event.event_date).toLocaleDateString("fr-FR") : null },
        { label: "Lieu", value: ticket.event?.location },
        { label: "QR code unique", value: qrCode },
        { label: "Statut", value: ticket.status },
      ],
    });
  };

  const downloadReservationProof = (reservation: any) => {
    const transaction = reservation.payment_transaction || reservation.paymentTransaction;
    downloadPaymentProof({
      title: "Justificatif de prestation NOLVA",
      subtitle: reservation.provider?.businessName || reservation.provider?.business_name || "Prestation",
      fileName: transaction?.proofCode || transaction?.proof_code || `prestation-${reservation.id}`,
      qrCode: transaction?.proofQrCode || transaction?.proof_qr_code,
      fields: [
        { label: "Justificatif unique", value: transaction?.proofCode || transaction?.proof_code },
        { label: "Numéro de transaction", value: transaction?.reference },
        { label: "Prestataire", value: reservation.provider?.businessName || reservation.provider?.business_name },
        { label: "Montant", value: (reservation.total_amount ?? reservation.totalAmount) ? `${Number(reservation.total_amount ?? reservation.totalAmount).toLocaleString("fr-FR")} FCFA` : null },
        { label: "Paiement", value: paymentLabel(reservation.payment_status || reservation.paymentStatus) },
        { label: "Statut", value: statusLabel(reservation.status) },
        { label: "QR code unique", value: transaction?.proofQrCode || transaction?.proof_qr_code },
      ],
    });
  };

  const escapeCell = (value: unknown) =>
    String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");

  const downloadEventSales = async (event: any) => {
    try {
      const res = await eventsApi.ticketSales(event.id);
      const sales = res.data?.sales || [];
      const htmlRows = sales
        .map((sale: any) => {
          const client = `${sale.client?.firstName || ""} ${sale.client?.lastName || ""}`.trim();
          return `<tr>
            <td>${escapeCell(sale.ticketCode)}</td>
            <td>${sale.qrCode ? `<img alt="QR" src="https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(sale.qrCode)}" width="90" height="90"><br><code>${escapeCell(sale.qrCode)}</code>` : ""}</td>
            <td>${escapeCell(sale.transactionReference)}</td>
            <td>${escapeCell(client)}</td>
            <td>${escapeCell(sale.type)}</td>
            <td>${escapeCell(sale.amount ? `${Number(sale.amount).toLocaleString("fr-FR")} FCFA` : "")}</td>
            <td>${escapeCell(sale.status)}</td>
          </tr>`;
        })
        .join("");
      const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Ventes ${escapeCell(event.title)}</title><body><h1>Historique tickets - ${escapeCell(event.title)}</h1><table border="1" cellpadding="8" cellspacing="0"><thead><tr><th>Ticket</th><th>QR code</th><th>Transaction</th><th>Client</th><th>Type</th><th>Montant</th><th>Statut</th></tr></thead><tbody>${htmlRows}</tbody></table></body></html>`;
      const blob = new Blob([html], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `ventes-tickets-${event.id}.html`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      alert("Impossible de télécharger l’historique des tickets.");
    }
  };

  const stopQrCamera = () => {
    if (scanLoopRef.current) {
      window.clearInterval(scanLoopRef.current);
      scanLoopRef.current = null;
    }
    scanStreamRef.current?.getTracks().forEach((track) => track.stop());
    scanStreamRef.current = null;
    setScanning(false);
  };
  stopQrCameraRef.current = stopQrCamera;

  const validateQrCode = async (qrCode: string) => {
    if (!scanEvent || !qrCode.trim()) return;
    stopQrCamera();
    try {
      const res = await eventsApi.scanTicket(scanEvent.id, { qr_code: qrCode.trim() });
      // 200 : premier contrôle -> ticket VALIDE pour l'événement
      setScanResult({ ok: true, alreadyUsed: false, ...res.data });
      setScanQrCode("");
    } catch (err: any) {
      const status = err.response?.status;
      const alreadyUsed =
        err.response?.data?.already_used === true ||
        status === 409 ||
        Boolean(err.response?.data?.ticket?.scannedAt);
      // 409 : ticket déjà contrôlé une première fois -> DÉJÀ UTILISÉ (expiré)
      setScanResult({
        ok: false,
        alreadyUsed,
        message:
          err.response?.data?.message ||
          (alreadyUsed
            ? "DÉJÀ UTILISÉ : ce ticket a déjà été validé pour cet événement."
            : "Ticket non valide pour cet événement."),
        ticket: err.response?.data?.ticket,
      });
    }
  };

  const openScanTicket = (event: any) => {
    setScanEvent(event);
    setScanQrCode("");
    setScanResult(null);
  };

  const isFreeEventValue = (event: any) => {
    const t = event.ticketTypes || event.ticket_types || [];
    return t.length > 0
      ? t.every((x: any) => Number(x.price ?? x.ticket_price ?? 0) <= 0)
      : Number(event.ticketPrice ?? event.ticket_price ?? 0) <= 0;
  };

  const openRegistrations = async (event: any) => {
    setRegistrationsEvent(event);
    setRegistrations([]);
    setRegistrationsLoading(true);
    try {
      const res = await eventsApi.eventRegistrations(event.id);
      setRegistrations(res.data?.registrations || res.data?.data || []);
    } catch (err: any) {
      console.error("Erreur chargement inscrits:", err?.response?.data || err?.message);
      setRegistrations([]);
    } finally {
      setRegistrationsLoading(false);
    }
  };

  const closeScanTicket = () => {
    stopQrCamera();
    setScanEvent(null);
    setScanQrCode("");
    setScanResult(null);
  };

  const startQrCamera = async () => {
    if (!scanEvent || scanning) return;
    const BarcodeDetectorCtor = (window as any).BarcodeDetector;
    if (!BarcodeDetectorCtor) {
      setScanResult({ ok: false, message: "Votre navigateur ne permet pas le scan automatique. Saisissez le code QR manuellement." });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      scanStreamRef.current = stream;
      setScanning(true);
      if (scanVideoRef.current) {
        scanVideoRef.current.srcObject = stream;
        await scanVideoRef.current.play();
      }
      const detector = new BarcodeDetectorCtor({ formats: ["qr_code"] });
      scanLoopRef.current = window.setInterval(async () => {
        if (!scanVideoRef.current) return;
        try {
          const codes = await detector.detect(scanVideoRef.current);
          const value = codes?.[0]?.rawValue;
          if (value) {
            await validateQrCode(value);
          }
        } catch {
          // Le scan continue jusqu'a detection ou arret manuel.
        }
      }, 700);
    } catch {
      stopQrCamera();
      setScanResult({ ok: false, message: "Camera indisponible. Saisissez le code QR manuellement." });
    }
  };

  const count = (k: string) => Number(totals[k] || 0);
  const titles: Record<string, [string, string]> = {
    overview: [`Bonjour ${user?.firstName || ""}`, "Vos sorties, vos demandes et vos dépenses."],
    tickets: ["Mes billets", "Présentez le code QR à l’entrée de l’événement."],
    reservations: ["Réservations", "Vos prestataires réservés : paiement, confirmation, avis et litiges."],
    quotes: ["Demandes de devis", "Vos échanges avec les prestataires."],
    events: ["Mes événements", "Publication, contrôle des billets, inscrits et ventes."],
    organizer: ["Ventes et audience", "Vues, billets et revenus de vos événements."],
  };
  const rowsOf = (rows: any[]) => (loading && !rows.length ? null : rows);
  const payOf = (r: any) => r.payment_status || r.paymentStatus;
  const providerOf = (r: any) => r.provider?.businessName || r.provider?.business_name || r.service_provider?.business_name || "Prestataire";
  const totalOf = (r: any) => Number(r.total_amount ?? r.totalAmount ?? 0);
  const depositOf = (r: any) => Number(r.deposit_amount ?? r.depositAmount ?? 0);
  const txOf = (r: any) => r.payment_transaction || r.paymentTransaction;
  const quotePrice = (q: any) => Number(q.proposedPrice ?? q.proposed_price ?? q.budget ?? 0);
  const typeLabel = (slug: string) => eventTypes.find((t) => t.slug === slug)?.label || slug || "Événement";
  const frDay = (v?: string | null) => (v ? new Date(v).toLocaleDateString("fr-FR") : "");

  return (
    <>
    <DashShell
      spaceKey={organizer ? "organizer" : "client"}
      nav={organizer ? organizerNav() : clientNav(untreatedCount)}
      active={activeTab}
      onSelect={setActiveTab}
      title={titles[activeTab][0]}
      sub={titles[activeTab][1]}
      actions={
        activeTab === "quotes" ? (
          <Link className="dk-btn is-main" href="/demande-devis">Nouvelle demande</Link>
        ) : ["events", "organizer"].includes(activeTab) ? (
          <Link className="dk-btn is-main" href="/evenements/creer">Publier un événement</Link>
        ) : activeTab === "tickets" ? (
          <Link className="dk-btn" href="/evenements">Trouver un événement</Link>
        ) : activeTab === "reservations" ? (
          <Link className="dk-btn" href="/prestataires">Trouver un prestataire</Link>
        ) : undefined
      }
    >
            {!organizer && activeTab === "overview" && <ClientOverview go={setActiveTab} pendingBookings={untreatedCount} />}
            {activeTab === "organizer" && <OrganizerStats go={setActiveTab} />}
            {activeTab === "reservations" && (
              <DataTable
                name="mes-reservations"
                rows={rowsOf(reservations)}
                total={count("reservations")}
                empty={<><p>Aucune réservation pour le moment.</p><Link href="/prestataires" className="dk-btn is-main">Trouver un prestataire</Link></>}
                filters={[
                  { key: "status", label: "Tous les statuts", options: ["pending", "confirmed", "completed", "cancelled", "disputed"].map((k) => [k, statusLabel(k)] as [string, string]), value: (r: any) => r.status },
                  { key: "pay", label: "Tous les paiements", options: ["unpaid", "deposit_paid", "fully_paid", "refunded"].map((k) => [k, paymentLabel(k)] as [string, string]), value: payOf },
                ]}
                columns={[
                  { key: "date", label: "Créée le", value: (r: any) => r.createdAt || r.created_at || "", text: (r: any) => frDay(r.createdAt || r.created_at) },
                  { key: "provider", label: "Prestataire", value: providerOf },
                  { key: "amount", label: "Montant", num: true, value: totalOf, render: (r: any) => money(totalOf(r)) },
                  { key: "deposit", label: "Acompte", num: true, value: depositOf, render: (r: any) => money(depositOf(r)) },
                  { key: "pay", label: "Paiement", value: (r: any) => paymentLabel(payOf(r)), render: (r: any) => <span className={`dk-tag is-${payOf(r)}`}>{paymentLabel(payOf(r))}</span> },
                  {
                    key: "status",
                    label: "Statut",
                    value: (r: any) => statusLabel(r.status),
                    render: (r: any) => (
                      <>
                        <span className={`dk-tag is-${r.status}`}>{statusLabel(r.status)}</span>
                        {payOf(r) === "fully_paid" && r.status === "confirmed" && <small className="dk-hint">Prestation à confirmer</small>}
                      </>
                    ),
                  },
                  { key: "pay-now", label: "", render: (r: any) => (payOf(r) === "unpaid" && r.status !== "cancelled" ? <ReservationPaymentActions reservation={r} onUpdated={fetchData} /> : null) },
                ]}
                detail={(r: any) => ({
                  title: providerOf(r),
                  sub: <span className={`dk-tag is-${r.status}`}>{statusLabel(r.status)}</span>,
                  fields: [
                    ["Montant", money(totalOf(r))],
                    ["Acompte", money(depositOf(r))],
                    ["Paiement", paymentLabel(payOf(r))],
                    ["Transaction", txOf(r)?.reference],
                    ["Créée le", frDay(r.createdAt || r.created_at)],
                  ],
                  footer: (
                    <>
                      <ReservationPaymentActions reservation={r} onUpdated={fetchData} />
                      {(txOf(r)?.proofCode || txOf(r)?.proof_code) && (
                        <button type="button" className="dk-btn" onClick={() => downloadReservationProof(r)}>
                          Télécharger le justificatif
                        </button>
                      )}
                    </>
                  ),
                })}
              />
            )}

            {activeTab === "quotes" && (
              <DataTable
                name="mes-devis"
                rows={rowsOf(quoteRequests)}
                total={count("quotes")}
                empty={<><p>Aucune demande de devis.</p><Link href="/demande-devis" className="dk-btn is-main">Faire une demande</Link></>}
                filters={[{ key: "status", label: "Tous les statuts", options: ["pending", "negotiating", "accepted", "paid", "declined"].map((k) => [k, statusLabel(k)] as [string, string]), value: (q: any) => q.status }]}
                columns={[
                  { key: "type", label: "Événement", value: (q: any) => typeLabel(q.eventType || q.event_type) },
                  { key: "date", label: "Date prévue", value: (q: any) => q.eventDate || q.event_date || "", text: (q: any) => frDay(q.eventDate || q.event_date) },
                  { key: "place", label: "Ville", value: (q: any) => q.location || "" },
                  { key: "price", label: "Montant", num: true, value: quotePrice, render: (q: any) => (quotePrice(q) ? money(quotePrice(q)) : "À définir") },
                  { key: "status", label: "Statut", value: (q: any) => statusLabel(q.status), render: (q: any) => <span className={`dk-tag is-${q.status}`}>{statusLabel(q.status)}</span> },
                  { key: "open", label: "", render: (q: any) => <Link href={`/devis/${q.id}`} className="dk-btn">Voir et discuter</Link> },
                ]}
              />
            )}

            {activeTab === "tickets" && (
              <>
                {resend && <p role="status" className={resend.ok ? "dk-ok" : "dk-alert"}>{resend.msg}</p>}
                <DataTable
                  name="mes-billets"
                  rows={rowsOf(tickets)}
                  total={count("tickets")}
                  empty={<><p>Aucun billet pour le moment.</p><Link href="/evenements" className="dk-btn is-main">Voir les événements</Link></>}
                  columns={[
                    { key: "event", label: "Événement", value: (t: any) => t.event?.title || "Événement", render: (t: any) => <strong>{t.event?.title || "Événement"}</strong> },
                    { key: "date", label: "Date", value: (t: any) => t.event?.event_date || "", text: (t: any) => frDay(t.event?.event_date) },
                    { key: "place", label: "Lieu", value: (t: any) => t.event?.location || "" },
                    { key: "qty", label: "Quantité", num: true, value: (t: any) => Number(t.quantity || 1) },
                    { key: "qr", label: "Code", value: (t: any) => t.qr_code || t.qrCode || "", render: (t: any) => (t.qr_code || t.qrCode ? <code>{t.qr_code || t.qrCode}</code> : "—") },
                    { key: "pay", label: "Paiement", value: ticketPaymentLabel },
                    {
                      key: "actions",
                      label: "",
                      render: (t: any) => (
                        <div className="dk-row-actions">
                          <button type="button" className="dk-btn" onClick={() => downloadTicket(t)}>
                            Télécharger
                          </button>
                          {["valid", "upcoming", "used"].includes(t.status) && (
                            <button type="button" className="dk-btn" disabled={resending === t.id} onClick={() => resendTicket(t)}>
                              {resending === t.id ? "Envoi…" : "Renvoyer par e-mail"}
                            </button>
                          )}
                        </div>
                      ),
                    },
                  ]}
                />
              </>
            )}

            {activeTab === "events" && (
              <DataTable
                name="mes-evenements"
                rows={rowsOf(myEvents)}
                total={count("events")}
                empty={<><p>Aucun événement créé pour le moment.</p><Link href="/evenements/creer" className="dk-btn is-main">Publier un événement</Link></>}
                filters={[{ key: "valid", label: "Toutes les validations", options: ["Validé", "En attente de validation", "Annulé"].map((k) => [k, k] as [string, string]), value: eventValidationLabel }]}
                columns={[
                  {
                    key: "title",
                    label: "Événement",
                    value: (e: any) => e.title,
                    render: (e: any) => (
                      <>
                        <strong>{e.title}</strong>
                        {(e.rejectionReason || e.rejection_reason) && <small className="dk-hint is-bad">Motif : {e.rejectionReason || e.rejection_reason}</small>}
                      </>
                    ),
                  },
                  { key: "date", label: "Date", value: (e: any) => eventDateValue(e) || "", text: (e: any) => frDay(eventDateValue(e)) },
                  { key: "city", label: "Ville", value: (e: any) => e.city || "" },
                  { key: "valid", label: "Validation", value: eventValidationLabel, render: (e: any) => <span className={`dk-tag is-${e.status === "cancelled" ? "cancelled" : isApprovedValue(e) ? "accepted" : "pending"}`}>{eventValidationLabel(e)}</span> },
                  { key: "status", label: "Statut", value: (e: any) => statusLabel(e.status) },
                  {
                    key: "actions",
                    label: "",
                    render: (event: any) => {
                      const live = event.status !== "completed" && event.status !== "cancelled";
                      return (
                        <div className="dk-row-actions">
                          <button type="button" className="dk-btn" onClick={() => openScanTicket(event)}>
                            Scanner
                          </button>
                          <RowMenu
                            label={`Actions sur ${event.title}`}
                            items={[
                              isApprovedValue(event) && event.status !== "cancelled" && { label: "Voir la page", icon: "fi-rr-eye", href: `/evenements/${event.id}` },
                              { label: "Copier le lien", icon: "fi-rr-link", onClick: () => void copyEventLink(event) },
                              isFreeEventValue(event) && event.status !== "cancelled" && { label: "Voir les inscrits", icon: "fi-rr-users", onClick: () => void openRegistrations(event) },
                              { label: "Télécharger les ventes", icon: "fi-rr-download", onClick: () => void downloadEventSales(event) },
                              live && !isApprovedValue(event) && { label: "Modifier", icon: "fi-rr-edit", onClick: () => openEditEvent(event) },
                              live && { label: "Reporter", icon: "fi-rr-calendar-clock", onClick: () => setChange({ event, kind: "move", value: toDateTimeLocalValue(eventDateValue(event) || "") }) },
                              live && { label: "Annuler l’événement", icon: "fi-rr-cross-circle", danger: true, onClick: () => setChange({ event, kind: "cancel", value: "" }) },
                            ]}
                          />
                        </div>
                      );
                    },
                  },
                ]}
              />
            )}
    </DashShell>

    <Modal show={Boolean(change)} onHide={() => setChange(null)} centered>
      <Form onSubmit={submitChange}>
        <Modal.Header closeButton>
          <Modal.Title>{change?.kind === "move" ? "Reporter l’événement" : "Annuler l’événement"}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p>
            <strong>{change?.event.title}</strong>
          </p>
          {change?.kind === "move" ? (
            <Form.Group controlId="change-date">
              <Form.Label>Nouvelle date et heure</Form.Label>
              <Form.Control type="datetime-local" required value={change.value} onChange={(e) => setChange({ ...change, value: e.target.value })} />
            </Form.Group>
          ) : (
            change && (
              <Form.Group controlId="change-reason">
                <Form.Label>Motif (facultatif)</Form.Label>
                <Form.Control as="textarea" rows={3} value={change.value} onChange={(e) => setChange({ ...change, value: e.target.value })} />
              </Form.Group>
            )
          )}
          {change?.error && <p className="dk-alert">{change.error}</p>}
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="dk-btn" onClick={() => setChange(null)}>
            Fermer
          </button>
          <button type="submit" className={`dk-btn ${change?.kind === "cancel" ? "is-danger" : "is-main"}`} disabled={change?.busy}>
            {change?.busy ? "Enregistrement…" : change?.kind === "move" ? "Reporter" : "Annuler l’événement"}
          </button>
        </Modal.Footer>
      </Form>
    </Modal>

    <Modal show={Boolean(editingEvent)} onHide={() => setEditingEvent(null)} size="lg" centered>
      <Modal.Header closeButton>
        <Modal.Title>Modifier l’événement</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Row className="g-3">
          <Col md={6}>
            <Form.Label>Type d’événement *</Form.Label>
            <Form.Select
              value={editForm.event_type}
              onChange={(e) => setEditForm({ ...editForm, event_type: e.target.value })}
              disabled={eventTypesLoading}
            >
              <option value="">Choisir un type</option>
              {eventTypes.map((type) => (
                <option key={type.slug} value={type.slug}>{type.label}</option>
              ))}
            </Form.Select>
          </Col>
          <Col md={6}>
            <Form.Label>Titre *</Form.Label>
            <Form.Control value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} />
          </Col>
          <Col md={12}>
            <Form.Label>Description</Form.Label>
            <Form.Control as="textarea" rows={5} value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} />
          </Col>
          <Col md={6}>
            <Form.Label>Date et heure *</Form.Label>
            <Form.Control type="datetime-local" value={editForm.event_date} onChange={(e) => setEditForm({ ...editForm, event_date: e.target.value })} />
          </Col>
          <Col md={6}>
            <Form.Label>Ville *</Form.Label>
            <Form.Control value={editForm.city} onChange={(e) => setEditForm({ ...editForm, city: e.target.value })} />
          </Col>
          <Col md={12}>
            <Form.Label>Lieu</Form.Label>
            <Form.Control value={editForm.location} onChange={(e) => setEditForm({ ...editForm, location: e.target.value })} />
          </Col>
          <Col md={12}>
            <EventLocationMap
              latitude={editForm.latitude as number | null}
              longitude={editForm.longitude as number | null}
              locationName={editForm.location}
              canEdit={true}
              onLocationUpdate={(lat, lng) => setEditForm({ ...editForm, latitude: lat, longitude: lng })}
            />
          </Col>
          <Col md={12}>
            <Form.Label>Photo de l&apos;evenement</Form.Label>
            <div className="d-flex flex-wrap align-items-center gap-3">
              {editForm.image ? (
                <img src={editForm.image} alt="Photo actuelle" style={{ width: 120, height: 80, objectFit: "cover", borderRadius: 6, border: "1px solid #eee" }} />
              ) : (
                <div style={{ width: 120, height: 80, border: "1px dashed #ccc", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", color: "#999", fontSize: 12 }}>
                  Aucune photo
                </div>
              )}
              <Form.Control
                type="file"
                accept="image/*"
                onChange={(e) => void handleEditEventImageChange((e.currentTarget as HTMLInputElement).files?.[0])}
                style={{ maxWidth: 360 }}
              />
            </div>
          </Col>
          <Col md={12}>
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-2">
              <h6 className="mb-0">Billets</h6>
              <Form.Check
                type="switch"
                id="edit-free-event"
                label="Evenement gratuit"
                checked={editForm.is_free}
                onChange={(e) => setEditForm({ ...editForm, is_free: e.target.checked })}
              />
            </div>
          </Col>
          {editForm.is_free && (
            <Col md={12}>
              <Form.Label>Nombre de participants attendus</Form.Label>
              <Form.Control
                type="number"
                min={0}
                value={editForm.expected_participants}
                onChange={(e) =>
                  setEditForm({ ...editForm, expected_participants: e.target.value })
                }
                placeholder="Ex : 150"
              />
              <Form.Text className="text-muted">
                Sera affiche sur la fiche publique (« X participants attendus »).
              </Form.Text>
            </Col>
          )}
          {!editForm.is_free && (
            <Col md={12}>
              {editTickets.map((ticket, index) => (
                <Row className="g-2 mb-2 align-items-end" key={index}>
                  <Col md={4}>
                    <Form.Label>Libelle</Form.Label>
                    <Form.Control value={ticket.label} onChange={(e) => updateEditTicket(index, "label", e.target.value)} />
                  </Col>
                  <Col md={3}>
                    <Form.Label>Prix (FCFA)</Form.Label>
                    <Form.Control type="number" min={0} value={ticket.price} onChange={(e) => updateEditTicket(index, "price", e.target.value)} />
                  </Col>
                  <Col md={3}>
                    <Form.Label>Places</Form.Label>
                    <Form.Control type="number" min={0} value={ticket.quantity} onChange={(e) => updateEditTicket(index, "quantity", e.target.value)} />
                  </Col>
                  <Col md={2}>
                    <button type="button" className="btn btn-outline-danger btn-sm w-100" disabled={editTickets.length <= 1} onClick={() => setEditTickets((prev) => prev.length <= 1 ? prev : prev.filter((_, i) => i !== index))}>
                      Retirer
                    </button>
                  </Col>
                </Row>
              ))}
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setEditTickets((prev) => [...prev, emptyTicketRow()])}>
                + Ajouter un type de billet
              </button>
            </Col>
          )}
        </Row>
      </Modal.Body>
      <Modal.Footer>
        <button type="button" className="btn btn-outline-secondary" onClick={() => setEditingEvent(null)}>Annuler</button>
        <button type="button" className="gi-btn-1" onClick={() => void submitEditEvent()} disabled={savingEvent}>
          {savingEvent ? "Enregistrement..." : "Enregistrer les modifications"}
        </button>
      </Modal.Footer>
    </Modal>

    <Modal show={Boolean(scanEvent)} onHide={closeScanTicket} centered>
      <Modal.Header closeButton>
        <Modal.Title>Scanner un ticket</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="small text-muted mb-3">{scanEvent?.title}</p>
        <div style={{ border: "1px solid #eee", borderRadius: 8, overflow: "hidden", background: "#111" }}>
          <video ref={scanVideoRef} playsInline muted style={{ width: "100%", maxHeight: 280, objectFit: "cover", display: scanning ? "block" : "none" }} />
          {!scanning && <div style={{ height: 180, display: "flex", alignItems: "center", justifyContent: "center", color: "#999" }}>Camera en attente</div>}
        </div>
        <div className="d-flex gap-2 mt-3">
          <button type="button" className="gi-btn-1" onClick={() => void startQrCamera()} disabled={scanning}>Scanner avec la camera</button>
          {scanning && <button type="button" className="btn btn-outline-secondary" onClick={stopQrCamera}>Arreter</button>}
        </div>
        <Form.Label className="mt-3">Code QR manuel</Form.Label>
        <div className="d-flex gap-2">
          <Form.Control value={scanQrCode} onChange={(e) => setScanQrCode(e.target.value)} placeholder="Coller ou saisir le code QR" />
          <button type="button" className="btn btn-outline-success" onClick={() => void validateQrCode(scanQrCode)}>Valider</button>
        </div>
        {scanResult && (
          <div
            className={`alert mt-3 ${
              scanResult.ok
                ? "alert-success"
                : scanResult.alreadyUsed
                  ? "alert-warning"
                  : "alert-danger"
            }`}
            style={
              scanResult.ok
                ? { border: "2px solid #059669", background: "#ecfdf5", color: "#065f46" }
                : scanResult.alreadyUsed
                  ? { border: "2px solid var(--nolva-red)", background: "#fdecec", color: "var(--nolva-red)" }
                  : undefined
            }
          >
            <strong style={{ fontSize: "18px", letterSpacing: "0.5px" }}>
              {scanResult.ok
                ? "✔ TICKET VALIDE"
                : scanResult.alreadyUsed
                  ? "⚠ DÉJÀ UTILISÉ (EXPIRÉ)"
                  : "✘ VALIDATION REFUSÉE"}
            </strong>
            <div className="mt-1">{scanResult.message}</div>
            {scanResult.ticket && (
              <div className="small mt-2">
                <div>Ticket : {scanResult.ticket.ticketCode}</div>
                {scanResult.ticket.client && <div>Client : {scanResult.ticket.client.firstName} {scanResult.ticket.client.lastName}</div>}
                {scanResult.ticket.scannedAt && (
                  <div>
                    {scanResult.ok
                      ? `Validé le : ${new Date(scanResult.ticket.scannedAt).toLocaleString("fr-FR")}`
                      : `Déjà validé le : ${new Date(scanResult.ticket.scannedAt).toLocaleString("fr-FR")}`}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal.Body>
    </Modal>

    <Modal show={Boolean(registrationsEvent)} onHide={() => setRegistrationsEvent(null)} size="lg" centered>
      <Modal.Header closeButton>
        <Modal.Title>Inscrits à l&apos;événement gratuit</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="small text-muted mb-3">{registrationsEvent?.title}</p>
        {registrationsLoading ? (
          <p>Chargement...</p>
        ) : registrations.length === 0 ? (
          <div style={{ padding: "30px", textAlign: "center", color: "#999" }}>
            Aucune inscription pour le moment.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table gi-vender-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Nom</th>
                  <th>Prénom</th>
                  <th>Numéro</th>
                  <th>Inscrit le</th>
                </tr>
              </thead>
              <tbody>
                {registrations.map((r: any, index: number) => (
                  <tr key={r.id}>
                    <td>{index + 1}</td>
                    <td>{r.lastName || r.last_name || "—"}</td>
                    <td>{r.firstName || r.first_name || "—"}</td>
                    <td>{r.phone || "—"}</td>
                    <td>
                      {r.createdAt || r.created_at
                        ? new Date(r.createdAt || r.created_at).toLocaleDateString("fr-FR")
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal.Body>
      <Modal.Footer>
        {registrations.length > 0 && (
          <button
            type="button"
            className="btn btn-outline-primary me-2"
            onClick={() => downloadRegistrationsPdf(registrationsEvent?.title || "evenement", registrations)}
          >
            <i className="fi fi-rr-download me-1"></i> Télécharger PDF
          </button>
        )}
        <button type="button" className="btn btn-outline-secondary" onClick={() => setRegistrationsEvent(null)}>
          Fermer
        </button>
      </Modal.Footer>
    </Modal>
    </>
  );
};

export default UserDashboard;

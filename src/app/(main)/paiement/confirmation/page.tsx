"use client";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Breadcrumb from "@/components/breadcrumb/Breadcrumb";
import Spinner from "@/components/button/Spinner";
import Link from "next/link";
import { paymentsApi } from "@/lib/api";
import { useSelector } from "react-redux";
import { RootState } from "@/store";
import { downloadPaymentProof, downloadTicketsProof } from "@/lib/downloadPaymentProof";

const PaymentConfirmationPage = () => {
  const searchParams = useSearchParams();
  const type = searchParams.get("type"); // "ticket" ou "reservation"
  const ref = searchParams.get("ref"); // transaction reference
  const sandbox = searchParams.get("sandbox");
  const guestToken = searchParams.get("token");
  const isGuest = searchParams.get("guest") === "1" && Boolean(guestToken);

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasStoredToken, setHasStoredToken] = useState<boolean | null>(null);
  const autoDownloaded = useRef(false);

  const isAuthenticated = useSelector(
    (state: RootState) => state.auth.isAuthenticated
  );
  const canConfirmPayment = isAuthenticated || hasStoredToken === true || isGuest;

  const downloadTickets = () => {
    if (!result) return;
    const list = result.tickets?.length
      ? result.tickets
      : result.ticket
        ? [result.ticket]
        : [];
    if (!list.length) return;

    downloadTicketsProof({
      eventTitle: result.event?.title || result.ticket?.event?.title,
      eventDate: result.event?.event_date
        ? new Date(result.event.event_date).toLocaleDateString("fr-FR")
        : null,
      location: result.event?.location || result.event?.city,
      buyerName: result.buyer
        ? `${result.buyer.firstName || ""} ${result.buyer.lastName || ""}`.trim()
        : null,
      transactionReference: result.transaction?.reference || ref,
      tickets: list,
      fileName: `billets-${result.transaction?.reference || ref || "nolva"}`,
    });
  };

  // Téléchargement automatique dès que le paiement est confirmé.
  useEffect(() => {
    if (!result || type !== "ticket") return;
    if (autoDownloaded.current) return;
    const list = result.tickets?.length
      ? result.tickets
      : result.ticket
        ? [result.ticket]
        : [];
    if (!list.length) return;

    autoDownloaded.current = true;
    const timer = window.setTimeout(() => downloadTickets(), 700);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, type]);

  useEffect(() => {
    setHasStoredToken(!!localStorage.getItem("nolva_token"));
  }, []);

  const downloadOrderForm = () => {
    if (!result) return;
    const transaction = result.transaction;
    const ticket = result.ticket;
    const qrCode = ticket?.qrCode || transaction?.proofQrCode || transaction?.proof_qr_code;
    downloadPaymentProof({
      title: "Bon de commande NOLVA",
      subtitle: type === "ticket" ? "Achat de billet" : "Reservation de prestation",
      fileName: transaction?.reference || ticket?.ticketCode || `bon-commande-${ref || "nolva"}`,
      qrCode,
      fields: [
        { label: "Reference", value: transaction?.reference || ref },
        { label: "Type", value: type === "ticket" ? "Billet evenement" : "Prestation" },
        { label: "Ticket", value: ticket?.ticketCode },
        { label: "Categorie", value: ticket?.type },
        {
          label: "Montant",
          value: transaction?.amount
            ? `${Number(transaction.amount).toLocaleString("fr-FR")} FCFA`
            : ticket?.amount
              ? `${Number(ticket.amount).toLocaleString("fr-FR")} FCFA`
              : null,
        },
        { label: "Statut", value: "Paiement confirme" },
        { label: "QR code unique", value: qrCode },
      ],
    });
  };

  useEffect(() => {
    if (hasStoredToken === null) {
      return;
    }

    if (!ref || !canConfirmPayment) {
      setLoading(false);
      return;
    }

    // FedaPay peut valider le paiement quelques secondes APRÈS le retour du navigateur.
    // On retente plusieurs fois avant d'afficher une erreur : sans cela, les billets ne
    // sont jamais créés et les places ne sont jamais décomptées côté événement.
    const maxAttempts = 5;
    let cancelled = false;

    const confirm = async () => {
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        if (cancelled) return;
        try {
          let res;
          if (type === "ticket") {
            res = isGuest
              ? await paymentsApi.confirmGuestTicket({
                  transaction_ref: ref,
                  guest_token: guestToken as string,
                })
              : await paymentsApi.confirmTicket({ transaction_ref: ref });
          } else {
            res = await paymentsApi.confirmReservation({ transaction_ref: ref });
          }
          if (cancelled) return;
          setResult(res.data);
          setLoading(false);
          return;
        } catch (err: any) {
          const message = err.response?.data?.message || "Erreur lors de la confirmation";
          const retriable =
            message.includes("non confirmé") ||
            message.includes("non confirmee") ||
            message.includes("Paiement non confirm");
          if (retriable && attempt < maxAttempts) {
            await new Promise((resolve) => setTimeout(resolve, 3000));
            continue;
          }
          if (!cancelled) {
            setError(message);
            setLoading(false);
          }
          return;
        }
      }
    };

    confirm();

    return () => {
      cancelled = true;
    };
  }, [ref, type, canConfirmPayment, hasStoredToken, isGuest, guestToken]);

  if (loading) {
    return (
      <>
        <Breadcrumb title="Confirmation de paiement" />
        <div className="text-center py-5">
          <Spinner />
          <p className="mt-3" style={{ color: "var(--nolva-gray)" }}>
            Verification de votre paiement en cours...
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <Breadcrumb title="Confirmation de paiement" />
      <section className="padding-tb-40">
        <div className="container">
          <div
            className="row justify-content-center"
            style={{ minHeight: "400px" }}
          >
            <div className="col-lg-6">
              <div className="gi-vendor-dashboard-card text-center">
                <div className="gi-vendor-card-body" style={{ padding: "40px" }}>
                  {error ? (
                    <>
                      <div
                        style={{
                          width: "80px",
                          height: "80px",
                          borderRadius: "50%",
                          background: "rgba(239,68,68,0.1)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          margin: "0 auto 20px",
                          fontSize: "36px",
                          color: "#ef4444",
                        }}
                      >
                        <i className="fi fi-rr-cross-circle"></i>
                      </div>
                      <h4 style={{ marginBottom: "12px" }}>Echec du paiement</h4>
                      <p style={{ color: "var(--nolva-gray)", marginBottom: "24px" }}>
                        {error}
                      </p>
                      <Link href="/evenements" className="gi-btn-2">
                        Retour aux evenements
                      </Link>
                    </>
                  ) : result ? (
                    <>
                      <div
                        style={{
                          width: "80px",
                          height: "80px",
                          borderRadius: "50%",
                          background: "rgba(5,150,105,0.1)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          margin: "0 auto 20px",
                          fontSize: "36px",
                          color: "#059669",
                        }}
                      >
                        <i className="fi fi-rr-check-circle"></i>
                      </div>
                      <h4 style={{ marginBottom: "12px" }}>
                        {result.message || "Paiement confirme !"}
                      </h4>

                      {isGuest && (
                        <div
                          className="alert alert-success"
                          role="alert"
                          style={{ borderRadius: "10px", fontSize: "13px", textAlign: "left" }}
                        >
                          <i className="fi fi-rr-envelope me-2"></i>
                          Vos billets ont été envoyés à{" "}
                          <strong>{result.buyer?.email || "l’adresse indiquée"}</strong>.
                          Le téléchargement a démarré automatiquement. Vous pouvez aussi
                          les retrouver à tout moment grâce au lien reçu par email.
                        </div>
                      )}

                      {/* Détails ticket */}
                      {result.ticket && (
                        <div
                          style={{
                            background: "var(--nolva-light)",
                            borderRadius: "12px",
                            padding: "20px",
                            marginBottom: "20px",
                            textAlign: "left",
                          }}
                        >
                          <p style={{ marginBottom: "8px" }}>
                            <strong>Type :</strong> {result.ticket.type}
                          </p>
                          <p style={{ marginBottom: "8px" }}>
                            <strong>Montant :</strong>{" "}
                            {Number(result.ticket.amount).toLocaleString()} FCFA
                          </p>
                          <p style={{ marginBottom: "8px" }}>
                            <strong>QR Code :</strong>{" "}
                            <code
                              style={{
                                fontSize: "12px",
                                background: "#fff",
                                padding: "4px 8px",
                                borderRadius: "4px",
                              }}
                            >
                              {result.ticket.qrCode}
                            </code>
                          </p>
                          <p style={{ marginBottom: "0" }}>
                            <strong>Statut :</strong>{" "}
                            <span
                              style={{
                                color: "#059669",
                                fontWeight: 600,
                              }}
                            >
                              Valide
                            </span>
                          </p>
                        </div>
                      )}

                      {/* Détails transaction */}
                      {result.transaction && (
                        <div
                          style={{
                            background: "var(--nolva-light)",
                            borderRadius: "12px",
                            padding: "20px",
                            marginBottom: "20px",
                            textAlign: "left",
                          }}
                        >
                          <p style={{ marginBottom: "8px" }}>
                            <strong>Reference :</strong>{" "}
                            {result.transaction.reference}
                          </p>
                          <p style={{ marginBottom: "8px" }}>
                            <strong>Montant :</strong>{" "}
                            {Number(
                              result.transaction.amount
                            ).toLocaleString()}{" "}
                            FCFA
                          </p>
                          <p style={{ marginBottom: "0", fontSize: "13px", color: "var(--nolva-gray)" }}>
                            <i className="fi fi-rr-shield-check" style={{ color: "#059669" }}></i>{" "}
                            Paiement securise via NOLVA
                          </p>
                        </div>
                      )}

                      <div className="d-flex gap-2 justify-content-center mt-3">
                        {type !== "ticket" && (
                          <button type="button" className="gi-btn-2" onClick={downloadOrderForm}>
                            Telecharger le bon de commande
                          </button>
                        )}
                        {type === "ticket" ? (
                          <>
                            <button type="button" className="gi-btn-1" onClick={downloadTickets}>
                              <i className="fi fi-rr-download"></i> Télécharger mes billets
                            </button>
                            <Link href="/evenements" className="gi-btn-2">
                              <i className="fi fi-rr-calendar"></i> Mes evenements
                            </Link>
                          </>
                        ) : (
                          <Link href="/prestataires" className="gi-btn-1">
                            <i className="fi fi-rr-briefcase"></i> Mes
                            reservations
                          </Link>
                        )}
                        <Link href="/home" className="gi-btn-2">
                          Accueil
                        </Link>
                      </div>
                    </>
                  ) : (
                    <>
                      <h4>Aucune transaction trouvee</h4>
                      <p style={{ color: "var(--nolva-gray)" }}>
                        {!canConfirmPayment
                          ? "Connectez-vous pour confirmer votre paiement."
                          : "Reference de transaction manquante."}
                      </p>
                      {!canConfirmPayment ? (
                        <Link href="/login" className="gi-btn-1">
                          Se connecter
                        </Link>
                      ) : (
                        <Link href="/home" className="gi-btn-2">
                          Retour a l&apos;accueil
                        </Link>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};

export default PaymentConfirmationPage;

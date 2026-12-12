"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import Breadcrumb from "@/components/breadcrumb/Breadcrumb";
import Spinner from "@/components/button/Spinner";
import { paymentsApi } from "@/lib/api";
import { downloadTicketsProof } from "@/lib/downloadPaymentProof";

const qrImageUrl = (value: string) =>
  `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(value)}`;

export default function PublicTicketPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const reference = String(params?.reference || "");
  const token = searchParams.get("token") || "";

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!reference || !token) {
      setError("Lien incomplet : référence ou token manquant.");
      setLoading(false);
      return;
    }

    paymentsApi
      .publicTicket(reference, token)
      .then((res) => setData(res.data))
      .catch((err) => {
        setError(
          err.response?.data?.message ||
            "Impossible de retrouver ces billets. Vérifiez le lien reçu par email."
        );
      })
      .finally(() => setLoading(false));
  }, [reference, token]);

  const download = () => {
    if (!data) return;
    downloadTicketsProof({
      eventTitle: data.event?.title,
      eventDate: data.event?.event_date
        ? new Date(data.event.event_date).toLocaleDateString("fr-FR")
        : null,
      location: data.event?.location || data.event?.city,
      buyerName: data.buyer
        ? `${data.buyer.firstName || ""} ${data.buyer.lastName || ""}`.trim()
        : null,
      transactionReference: data.transaction?.reference || reference,
      tickets: data.tickets || [],
      fileName: `billets-${data.transaction?.reference || reference}`,
    });
  };

  if (loading) {
    return (
      <>
        <Breadcrumb title="Mes billets" />
        <div className="text-center py-5">
          <Spinner />
          <p className="mt-3" style={{ color: "var(--nolva-gray)" }}>
            Chargement de vos billets...
          </p>
        </div>
      </>
    );
  }

  if (error || !data) {
    return (
      <>
        <Breadcrumb title="Mes billets" />
        <section className="padding-tb-40">
          <div className="container">
            <div className="row justify-content-center">
              <div className="col-lg-6">
                <div className="gi-vendor-dashboard-card text-center">
                  <div className="gi-vendor-card-body" style={{ padding: "40px" }}>
                    <div style={{ fontSize: "44px", color: "#ef4444", marginBottom: "12px" }}>
                      <i className="fi fi-rr-cross-circle"></i>
                    </div>
                    <h4>Billets introuvables</h4>
                    <p style={{ color: "var(--nolva-gray)" }}>{error}</p>
                    <Link href="/evenements" className="gi-btn-2">
                      Retour aux événements
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <Breadcrumb title="Mes billets" />
      <section className="padding-tb-40">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <div className="gi-vendor-dashboard-card">
                <div className="gi-vendor-card-header">
                  <h5>Vos billets</h5>
                </div>
                <div className="gi-vendor-card-body">
                  <h4 style={{ marginBottom: "6px" }}>{data.event?.title}</h4>
                  <p style={{ color: "var(--nolva-gray)", marginBottom: "18px" }}>
                    {data.event?.event_date
                      ? new Date(data.event.event_date).toLocaleDateString("fr-FR", {
                          weekday: "long",
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })
                      : ""}
                    {data.event?.location ? ` • ${data.event.location}` : ""}
                  </p>

                  <div className="alert alert-light border" style={{ borderRadius: "10px", fontSize: "13px" }}>
                    <i className="fi fi-rr-info me-2" style={{ color: "var(--nolva-gold)" }}></i>
                    Présentez le QR code de chaque billet à l’entrée. Ce lien est personnel :
                    ne le partagez pas.
                  </div>

                  {data.tickets?.map((ticket: any, index: number) => (
                    <div
                      key={ticket.id || index}
                      style={{
                        display: "flex",
                        gap: "20px",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        background: "var(--nolva-light)",
                        borderRadius: "12px",
                        padding: "16px",
                        marginBottom: "12px",
                      }}
                    >
                      <div>
                        <div style={{ fontSize: "12px", color: "#6b7280", textTransform: "uppercase", letterSpacing: "1px" }}>
                          Billet {index + 1}
                        </div>
                        <strong style={{ display: "block", margin: "4px 0" }}>
                          {ticket.ticketCode}
                        </strong>
                        <span style={{ fontSize: "13px", color: "var(--nolva-gray)" }}>
                          {ticket.type} •{" "}
                          {Number(ticket.amount) > 0
                            ? `${Number(ticket.amount).toLocaleString("fr-FR")} FCFA`
                            : "Gratuit"}
                        </span>
                      </div>
                      {ticket.qrCode && (
                        <div style={{ textAlign: "center" }}>
                          <img
                            src={qrImageUrl(ticket.qrCode)}
                            alt={`QR code ${ticket.ticketCode}`}
                            width={120}
                            height={120}
                            style={{ borderRadius: "8px", background: "#fff" }}
                          />
                          <code style={{ display: "block", fontSize: "10px", marginTop: "4px", maxWidth: "180px", wordBreak: "break-all" }}>
                            {ticket.qrCode}
                          </code>
                        </div>
                      )}
                    </div>
                  ))}

                  <div className="d-flex gap-2 flex-wrap mt-3">
                    <button type="button" className="gi-btn-1" onClick={download}>
                      <i className="fi fi-rr-download"></i> Télécharger mes billets
                    </button>
                    <Link href="/home" className="gi-btn-2">
                      Accueil
                    </Link>
                  </div>

                  <p className="small text-muted mt-3 mb-0" style={{ fontSize: "12px" }}>
                    Astuce : créez un compte NOLVA avec l’adresse email{" "}
                    <strong>{data.buyer?.email}</strong> pour retrouver automatiquement ces
                    billets dans votre tableau de bord.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

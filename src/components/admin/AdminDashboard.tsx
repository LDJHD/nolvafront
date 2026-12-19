"use client";
import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/store";
import Link from "next/link";
import { adminApi } from "@/lib/api";
import { statsApi } from "@/lib/stats";
import AdminCatalogTab from "./AdminCatalogTab";
import AdminDirectoryEvents from "./AdminDirectoryEvents";
import AdminDirectoryProviders from "./AdminDirectoryProviders";
import AdminDirectoryQuotes from "./AdminDirectoryQuotes";
import AdminQuoteActivities from "./AdminQuoteActivities";
import AdminPayoutsPanel from "./AdminPayoutsPanel";
import AdminUsersDirectory from "./AdminUsersDirectory";
import { showErrorToast, showSuccessToast } from "../toast-popup/Toastify";
import { Col, Form, Row } from "react-bootstrap";
import { AdminOverview, AdminTraffic } from "./AdminOverview";
import { DashShell, type NavGroup, useTab } from "../dashkit/kit";
import { Person } from "../dashkit/blocks";
import { AskDialog, DataTable, RowMenu, fetchAll } from "../dashkit/table";
import { PAYOUT_METHOD_OPTIONS, payoutDestinationHint } from "@/lib/payoutMethods";

type Tab =
  | "overview"
  | "traffic"
  | "transactions"
  | "disputes"
  | "commissions"
  | "payouts"
  | "events"
  | "members"
  | "providers"
  | "quotes"
  | "catalog";

const TITLES: Record<Tab, [string, string]> = {
  overview: ["Tableau de bord", "L’activité de NOLVA en un coup d’œil."],
  traffic: ["Fréquentation du site", "Nombre de visites par jour, par semaine ou sur la période de votre choix."],
  transactions: ["Transactions", "Tous les paiements passés sur la plateforme."],
  disputes: ["Litiges", "Paiements contestés à arbitrer."],
  commissions: ["Commissions", "Taux prélevés sur les billets et les prestations."],
  payouts: ["Reversements", "Sommes à envoyer aux prestataires."],
  events: ["Événements", "Validation et mise en avant."],
  members: ["Adhérents", "Participants et prestataires inscrits."],
  providers: ["Prestataires", "Vérification et suivi des profils."],
  quotes: ["Devis", "Demandes et échanges entre clients et prestataires."],
  catalog: ["Catalogue", "Types d’événements et métiers proposés."],
};

const statusLabels: Record<string, string> = {
  pending: "En attente",
  paid: "Payé (séquestre)",
  released: "Libéré",
  disputed: "Litige",
  refunded: "Remboursé",
  cancelled: "Annulé",
};

const fullName = (u: any) => `${u?.firstName || u?.first_name || ""} ${u?.lastName || u?.last_name || ""}`.trim() || "—";
const dayOf = (v?: string | null) => (v ? new Date(v).toLocaleDateString("fr-FR") : "");

const AdminDashboard = () => {
  const user = useSelector((state: RootState) => state.auth.user);
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);
  const [tab, go] = useTab(Object.keys(TITLES), "overview") as unknown as readonly [Tab, (t: string) => void];
  const setTab = (t: Tab) => go(t);
  const [todo, setTodo] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [txTotal, setTxTotal] = useState(0);
  const [commissions, setCommissions] = useState<any[]>([]);
  const [resolveRef, setResolveRef] = useState("");
  const [resolveAction, setResolveAction] = useState<"release" | "refund" | "split">("release");
  const [resolveNote, setResolveNote] = useState("");
  const [splitPct, setSplitPct] = useState(50);
  const [newCommission, setNewCommission] = useState({
    label: "",
    target_type: "ticket",
    target_value: "",
    rate: 12,
  });
  const [editingCommission, setEditingCommission] = useState<any | null>(null);
  const [deletingCommission, setDeletingCommission] = useState<any | null>(null);
  const [freezeRef, setFreezeRef] = useState<string | null>(null);
  const [repayMode, setRepayMode] = useState<"collect_client" | "payout_provider">("payout_provider");
  const [repayAmount, setRepayAmount] = useState("");
  const [repayMethod, setRepayMethod] = useState("bj_mtn");
  const [repayDestination, setRepayDestination] = useState("");
  const [repaying, setRepaying] = useState(false);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundMethod, setRefundMethod] = useState("bj_mtn");
  const [refundDestination, setRefundDestination] = useState("");
  const [contactingOrganizer, setContactingOrganizer] = useState(false);
  const [refundingClient, setRefundingClient] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const day = new Date().toISOString().slice(0, 10);
    try {
      const [txRes, commRes, todoRes] = await Promise.allSettled([
        fetchAll(adminApi.transactions, { limit: 100 }),
        adminApi.listCommissions(),
        statsApi.admin({ from: day, to: day }),
      ]);
      if (txRes.status === "fulfilled") {
        setTransactions(txRes.value.rows);
        setTxTotal(txRes.value.total);
      }
      if (commRes.status === "fulfilled") setCommissions(commRes.value.data || []);
      if (todoRes.status === "fulfilled") setTodo(todoRes.value.data.todo);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated && user?.role === "admin") {
      loadData();
    }
  }, [isAuthenticated, user?.role, loadData]);

  if (!isAuthenticated || user?.role !== "admin") {
    return (
      <div className="container py-5 text-center">
        <p>Accès réservé aux administrateurs NOLVA.</p>
        <Link href="/login" className="gi-btn-1">Se connecter</Link>
      </div>
    );
  }

  const disputed = transactions.filter((t) => t.status === "disputed");
  const selectedDispute = disputed.find((t) => t.reference === resolveRef);
  const formatMoney = (n: number) => Number(n || 0).toLocaleString("fr-FR") + " FCFA";

  const submitDisputeRepayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolveRef || !repayAmount) return;
    setRepaying(true);
    try {
      const res = await adminApi.disputeRepayment({
        transaction_ref: resolveRef,
        amount: Number(repayAmount),
        mode: repayMode,
        payout_method: repayMode === "payout_provider" ? repayMethod : undefined,
        payout_destination:
          repayMode === "payout_provider" ? repayDestination.trim() : undefined,
        note: resolveNote || undefined,
      });
      showSuccessToast(res.data?.message || "Opération FedaPay lancée");
      if (res.data?.paymentUrl) {
        window.open(res.data.paymentUrl, "_blank");
      }
      loadData();
    } catch (err: any) {
      showErrorToast(err.response?.data?.message || "Erreur");
    } finally {
      setRepaying(false);
    }
  };

  const contactRefundOrganizer = async () => {
    if (!resolveRef) return;
    setContactingOrganizer(true);
    try {
      await adminApi.contactRefundOrganizer({
        transaction_ref: resolveRef,
        note: resolveNote || undefined,
      });
      showSuccessToast("Organisateur prévenu pour confirmation");
    } catch (err: any) {
      showErrorToast(err.response?.data?.message || "Erreur");
    } finally {
      setContactingOrganizer(false);
    }
  };

  const submitClientRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolveRef || !refundDestination.trim()) return;
    setRefundingClient(true);
    try {
      await adminApi.refundClient({
        transaction_ref: resolveRef,
        amount: refundAmount ? Number(refundAmount) : undefined,
        payout_method: refundMethod,
        payout_destination: refundDestination.trim(),
        note: resolveNote || undefined,
      });
      showSuccessToast("Remboursement envoyé au client");
      setResolveRef("");
      setRefundAmount("");
      setRefundDestination("");
      loadData();
    } catch (err: any) {
      showErrorToast(err.response?.data?.message || "Erreur");
    } finally {
      setRefundingClient(false);
    }
  };

  const call = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn();
      showSuccessToast(done);
      void loadData();
      return true;
    } catch (err: any) {
      showErrorToast(err.response?.data?.message || "L’action n’a pas abouti.");
      return false;
    }
  };

  const handleResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolveRef) return;
    try {
      await adminApi.resolveDispute({
        transaction_ref: resolveRef,
        action: resolveAction,
        split_percentage: resolveAction === "split" ? splitPct : undefined,
        note: resolveNote,
      });
      showSuccessToast("Litige résolu");
      setResolveRef("");
      setResolveNote("");
      setRefundAmount("");
      setRefundDestination("");
      loadData();
    } catch (err: any) {
      showErrorToast(err.response?.data?.message || "Erreur");
    }
  };

  const handleCreateCommission = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.createCommission({
        label: newCommission.label,
        target_type: newCommission.target_type,
        target_value: newCommission.target_value || undefined,
        rate: newCommission.rate,
      });
      showSuccessToast("Commission créée");
      setNewCommission({ label: "", target_type: "ticket", target_value: "", rate: 12 });
      loadData();
    } catch (err: any) {
      showErrorToast(err.response?.data?.message || "Erreur");
    }
  };

  const nav: NavGroup[] = [
    {
      title: "Pilotage",
      items: [
        { key: "overview", label: "Tableau de bord", icon: "fi-rr-apps" },
        { key: "traffic", label: "Fréquentation", icon: "fi-rr-chart-line-up" },
      ],
    },
    {
      title: "Gestion",
      items: [
        { key: "events", label: "Événements", icon: "fi-rr-calendar", badge: todo?.events_pending },
        { key: "members", label: "Adhérents", icon: "fi-rr-users" },
        { key: "providers", label: "Prestataires", icon: "fi-rr-briefcase", badge: todo?.providers_pending },
        { key: "quotes", label: "Devis", icon: "fi-rr-inbox" },
        { key: "catalog", label: "Catalogue", icon: "fi-rr-list" },
      ],
    },
    {
      title: "Finances",
      items: [
        { key: "transactions", label: "Transactions", icon: "fi-rr-credit-card" },
        { key: "payouts", label: "Reversements", icon: "fi-rr-coins", badge: todo?.payouts_pending },
        { key: "disputes", label: "Litiges", icon: "fi-rr-exclamation", badge: todo?.disputes },
        { key: "commissions", label: "Commissions", icon: "fi-rr-percentage" },
      ],
    },
  ];

  return (
    <DashShell
      spaceKey="admin"
      nav={nav}
      active={tab}
      onSelect={go}
      title={TITLES[tab][0]}
      sub={TITLES[tab][1]}
    >
        {tab === "overview" && <AdminOverview go={go} transactions={transactions} />}
        {tab === "traffic" && <AdminTraffic />}
        {loading && ["transactions", "disputes", "commissions"].includes(tab) ? (
          <p className="dk-empty">Chargement…</p>
        ) : (
          <>
            {tab === "transactions" && (
              <DataTable
                name="nolva-transactions"
                rows={transactions}
                total={txTotal}
                empty={<p>Aucune transaction pour le moment.</p>}
                actions={
                  <button type="button" className="dk-btn" onClick={loadData}>
                    <i className="fi fi-rr-refresh" aria-hidden="true" /> Actualiser
                  </button>
                }
                filters={[
                  { key: "status", label: "Tous les statuts", options: Object.entries(statusLabels), value: (t: any) => t.status },
                  { key: "type", label: "Tous les types", options: [["ticket_purchase", "Billets"], ["provider_payment", "Prestations"]], value: (t: any) => t.type },
                ]}
                columns={[
                  { key: "date", label: "Date", value: (t: any) => t.createdAt || t.created_at || "", text: (t: any) => dayOf(t.createdAt || t.created_at) },
                  { key: "ref", label: "Référence", value: (t: any) => t.reference, render: (t: any) => <code>{t.reference}</code> },
                  { key: "client", label: "Client", value: (t: any) => fullName(t.user), render: (t: any) => <Person name={fullName(t.user)} /> },
                  { key: "type", label: "Type", value: (t: any) => (t.type === "ticket_purchase" ? "Billet" : "Prestation") },
                  { key: "amount", label: "Montant", num: true, value: (t: any) => Number(t.amount || 0), render: (t: any) => formatMoney(t.amount) },
                  { key: "commission", label: "Commission", num: true, value: (t: any) => Number(t.commission_amount ?? t.commissionAmount ?? 0), render: (t: any) => formatMoney(t.commission_amount ?? t.commissionAmount) },
                  { key: "status", label: "Statut", value: (t: any) => statusLabels[t.status] || t.status, render: (t: any) => <span className={`dk-tag is-${t.status}`}>{statusLabels[t.status] || t.status}</span> },
                  {
                    key: "actions",
                    label: "",
                    render: (t: any) => (
                      <RowMenu
                        label={`Actions sur ${t.reference}`}
                        items={[
                          t.type === "provider_payment" && t.status === "paid" && { label: "Faire le reversement", icon: "fi-rr-coins", onClick: () => setTab("payouts") },
                          t.type === "provider_payment" && t.status === "paid" && { label: "Écrire au prestataire", icon: "fi-rr-comment-alt", onClick: () => setTab("payouts") },
                          t.status === "paid" && { label: "Geler le paiement", icon: "fi-rr-lock", danger: true, onClick: () => { setFreezeRef(t.reference); } },
                          t.status === "disputed" && { label: "Traiter le litige", icon: "fi-rr-exclamation", onClick: () => { setResolveRef(t.reference); setRefundAmount(String(t.amount || "")); setTab("disputes"); } },
                        ]}
                      />
                    ),
                  },
                ]}
                detail={(t: any) => ({
                  title: formatMoney(t.amount),
                  sub: <span className={`dk-tag is-${t.status}`}>{statusLabels[t.status] || t.status}</span>,
                  fields: [
                    ["Référence", <code key="r">{t.reference}</code>],
                    ["Type", t.type === "ticket_purchase" ? "Achat de billet" : "Paiement d’une prestation"],
                    ["Client", fullName(t.user)],
                    ["E-mail", t.user?.email],
                    ["Commission NOLVA", formatMoney(t.commission_amount ?? t.commissionAmount)],
                    ["Net bénéficiaire", formatMoney(Number(t.amount || 0) - Number(t.commission_amount ?? t.commissionAmount ?? 0))],
                    ["Créée le", dayOf(t.createdAt || t.created_at)],
                    ["Payée le", dayOf(t.paidAt || t.paid_at)],
                    ["Motif du litige", t.disputeReason || t.dispute_reason],
                  ],
                })}
              />
            )}

            {tab === "disputes" && (
              <Row>
                <Col lg={7}>
                  <DataTable
                    name="nolva-litiges"
                    rows={disputed}
                    empty={<p>Aucun litige en cours.</p>}
                    columns={[
                      { key: "date", label: "Ouvert le", value: (t: any) => t.disputed_at || t.disputedAt || "", text: (t: any) => dayOf(t.disputed_at || t.disputedAt) || "—" },
                      { key: "client", label: "Client", value: (t: any) => fullName(t.user), render: (t: any) => <Person name={fullName(t.user)} /> },
                      { key: "amount", label: "Montant", num: true, value: (t: any) => Number(t.amount || 0), render: (t: any) => formatMoney(t.amount) },
                      { key: "why", label: "Motif", value: (t: any) => t.dispute_reason || t.disputeReason || "", render: (t: any) => t.dispute_reason || t.disputeReason || "Non précisé" },
                      {
                        key: "go",
                        label: "",
                        render: (t: any) => (
                          <button
                            type="button"
                            className="dk-btn is-main"
                            aria-pressed={resolveRef === t.reference}
                            onClick={() => {
                              setResolveRef(t.reference);
                              setRefundAmount(String(t.amount || ""));
                            }}
                          >
                            {resolveRef === t.reference ? "Sélectionné" : "Traiter"}
                          </button>
                        ),
                      },
                    ]}
                  />
                </Col>
                <Col lg={5}>
                  <div className="gi-vendor-dashboard-card">
                    <div className="gi-vendor-card-header"><h5>Résoudre un litige</h5></div>
                    <div className="gi-vendor-card-body">
                      <Form onSubmit={handleResolve}>
                        <Form.Group className="mb-2">
                          <Form.Label>Référence transaction</Form.Label>
                          <Form.Control
                            value={resolveRef}
                            onChange={(e) => setResolveRef(e.target.value)}
                            required
                          />
                        </Form.Group>
                        <Form.Group className="mb-2">
                          <Form.Label>Action</Form.Label>
                          <Form.Select
                            value={resolveAction}
                            onChange={(e) =>
                              setResolveAction(e.target.value as typeof resolveAction)
                            }
                          >
                            <option value="release">Libérer au bénéficiaire</option>
                            <option value="refund">Rembourser le client</option>
                            <option value="split">Partager le montant</option>
                          </Form.Select>
                        </Form.Group>
                        {resolveAction === "split" && (
                          <Form.Group className="mb-2">
                            <Form.Label>% au prestataire</Form.Label>
                            <Form.Control
                              type="number"
                              min={0}
                              max={100}
                              value={splitPct}
                              onChange={(e) => setSplitPct(Number(e.target.value))}
                            />
                          </Form.Group>
                        )}
                        <Form.Group className="mb-2">
                          <Form.Label>Note admin</Form.Label>
                          <Form.Control
                            as="textarea"
                            rows={2}
                            value={resolveNote}
                            onChange={(e) => setResolveNote(e.target.value)}
                          />
                        </Form.Group>
                        {selectedDispute?.type === "ticket_purchase" && (
                          <div className="alert alert-warning py-2 small mb-2">
                            Avant remboursement, l&apos;admin peut demander confirmation à
                            l&apos;organisateur que le client avait bien payé.
                          </div>
                        )}
                        {selectedDispute?.type === "ticket_purchase" && (
                          <button
                            type="button"
                            className="btn btn-outline-primary w-100 mb-2"
                            disabled={contactingOrganizer || !resolveRef}
                            onClick={contactRefundOrganizer}
                          >
                            {contactingOrganizer
                              ? "Envoi..."
                              : "Écrire à l’organisateur pour confirmation"}
                          </button>
                        )}
                        <button type="submit" className="gi-btn-1 w-100 mb-3">
                          Appliquer la décision
                        </button>
                      </Form>
                      <hr />
                      <h6 className="fw-semibold">Remboursement client</h6>
                      <p className="small text-muted">
                        Après validation, ce bouton vérifie le paiement et envoie le
                        remboursement via FedaPay.
                      </p>
                      <Form onSubmit={submitClientRefund} className="mb-3">
                        <Form.Group className="mb-2">
                          <Form.Label>Montant à rembourser (FCFA)</Form.Label>
                          <Form.Control
                            type="number"
                            min={1}
                            step={1}
                            value={refundAmount}
                            onChange={(e) => setRefundAmount(e.target.value)}
                            placeholder={selectedDispute ? String(selectedDispute.amount || "") : ""}
                          />
                        </Form.Group>
                        <Form.Group className="mb-2">
                          <Form.Label>Mode de remboursement</Form.Label>
                          <Form.Select
                            value={refundMethod}
                            onChange={(e) => setRefundMethod(e.target.value)}
                          >
                            {PAYOUT_METHOD_OPTIONS.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </Form.Select>
                        </Form.Group>
                        <Form.Group className="mb-2">
                          <Form.Label>Coordonnées du client</Form.Label>
                          <Form.Control
                            value={refundDestination}
                            onChange={(e) => setRefundDestination(e.target.value)}
                            placeholder={payoutDestinationHint(refundMethod)}
                            required
                          />
                        </Form.Group>
                        <button
                          type="submit"
                          className="gi-btn-1 w-100"
                          disabled={refundingClient || !resolveRef}
                        >
                          {refundingClient ? "Remboursement..." : "Valider et rembourser via FedaPay"}
                        </button>
                      </Form>
                      <hr />
                      <h6 className="fw-semibold">Paiement FedaPay après litige</h6>
                      <p className="small text-muted">
                        Choisissez librement le montant et le moyen (encaisser le client ou payer le
                        prestataire).
                      </p>
                      <Form onSubmit={submitDisputeRepayment}>
                        <Form.Group className="mb-2">
                          <Form.Label>Montant (FCFA)</Form.Label>
                          <Form.Control
                            type="number"
                            min={1}
                            step={1}
                            value={repayAmount}
                            onChange={(e) => setRepayAmount(e.target.value)}
                            required
                          />
                        </Form.Group>
                        <Form.Group className="mb-2">
                          <Form.Label>Opération</Form.Label>
                          <Form.Select
                            value={repayMode}
                            onChange={(e) =>
                              setRepayMode(e.target.value as typeof repayMode)
                            }
                          >
                            <option value="payout_provider">Payer le prestataire (reversement)</option>
                            <option value="collect_client">Faire payer le client (lien FedaPay)</option>
                          </Form.Select>
                        </Form.Group>
                        {repayMode === "payout_provider" && (
                          <>
                            <Form.Group className="mb-2">
                              <Form.Label>Mode de versement</Form.Label>
                              <Form.Select
                                value={repayMethod}
                                onChange={(e) => setRepayMethod(e.target.value)}
                              >
                                {PAYOUT_METHOD_OPTIONS.map((o) => (
                                  <option key={o.value} value={o.value}>
                                    {o.label}
                                  </option>
                                ))}
                              </Form.Select>
                            </Form.Group>
                            <Form.Group className="mb-2">
                              <Form.Label>Coordonnées</Form.Label>
                              <Form.Control
                                value={repayDestination}
                                onChange={(e) => setRepayDestination(e.target.value)}
                                placeholder={payoutDestinationHint(repayMethod)}
                                required
                              />
                            </Form.Group>
                          </>
                        )}
                        <button type="submit" className="gi-btn-2 w-100" disabled={repaying || !resolveRef}>
                          {repaying ? "Traitement..." : "Lancer via FedaPay"}
                        </button>
                      </Form>
                    </div>
                  </div>
                </Col>
              </Row>
            )}

            {tab === "commissions" && (
              <Row>
                <Col lg={7}>
                  <DataTable
                    name="nolva-commissions"
                    rows={commissions}
                    size={15}
                    empty={<p>Aucun taux enregistré.</p>}
                    filters={[{ key: "type", label: "Tous les types", options: [["ticket", "Billets"], ["provider", "Prestations"]], value: (c: any) => c.target_type || c.targetType }]}
                    columns={[
                      { key: "label", label: "Libellé", value: (c: any) => c.label, render: (c: any) => <strong>{c.label}</strong> },
                      { key: "type", label: "Type", value: (c: any) => ((c.target_type || c.targetType) === "ticket" ? "Billet" : "Prestation") },
                      { key: "target", label: "Cible", value: (c: any) => c.target_value || c.targetValue || "Par défaut" },
                      { key: "rate", label: "Taux", num: true, value: (c: any) => Number(c.rate), render: (c: any) => `${Number(c.rate).toLocaleString("fr-FR")} %` },
                      {
                        key: "actions",
                        label: "",
                        render: (c: any) => (
                          <RowMenu
                            label={`Actions sur ${c.label}`}
                            items={[
                              { label: "Modifier le taux", icon: "fi-rr-edit", onClick: () => setEditingCommission(c) },
                              !(c.is_default || c.isDefault) && { label: "Supprimer", icon: "fi-rr-trash", danger: true, onClick: () => setDeletingCommission(c) },
                            ]}
                          />
                        ),
                      },
                    ]}
                  />
                </Col>
                <Col lg={5}>
                  <div className="gi-vendor-dashboard-card">
                    <div className="gi-vendor-card-header"><h5>Nouvelle commission</h5></div>
                    <div className="gi-vendor-card-body">
                      <Form onSubmit={handleCreateCommission}>
                        <Form.Group className="mb-2">
                          <Form.Label>Libellé</Form.Label>
                          <Form.Control
                            value={newCommission.label}
                            onChange={(e) =>
                              setNewCommission({ ...newCommission, label: e.target.value })
                            }
                            required
                          />
                        </Form.Group>
                        <Form.Group className="mb-2">
                          <Form.Label>Type</Form.Label>
                          <Form.Select
                            value={newCommission.target_type}
                            onChange={(e) =>
                              setNewCommission({ ...newCommission, target_type: e.target.value })
                            }
                          >
                            <option value="ticket">Billet</option>
                            <option value="provider">Prestataire</option>
                          </Form.Select>
                        </Form.Group>
                        <Form.Group className="mb-2">
                          <Form.Label>Valeur cible (optionnel)</Form.Label>
                          <Form.Control
                            placeholder="ex: dj"
                            value={newCommission.target_value}
                            onChange={(e) =>
                              setNewCommission({ ...newCommission, target_value: e.target.value })
                            }
                          />
                        </Form.Group>
                        <Form.Group className="mb-3">
                          <Form.Label>Taux (%)</Form.Label>
                          <Form.Control
                            type="number"
                            min={0}
                            max={100}
                            value={newCommission.rate}
                            onChange={(e) =>
                              setNewCommission({ ...newCommission, rate: Number(e.target.value) })
                            }
                          />
                        </Form.Group>
                        <button type="submit" className="gi-btn-1 w-100">Créer</button>
                      </Form>
                    </div>
                  </div>
                </Col>
              </Row>
            )}

            {tab === "events" && <AdminDirectoryEvents onChange={loadData} />}

            {tab === "members" && <AdminUsersDirectory />}

            {tab === "providers" && <AdminDirectoryProviders />}

            {tab === "quotes" && (
              <>
                <AdminDirectoryQuotes />
                <AdminQuoteActivities />
              </>
            )}

            {tab === "catalog" && <AdminCatalogTab />}

            {tab === "payouts" && <AdminPayoutsPanel />}
          </>
        )}

        {freezeRef && (
          <AskDialog
            title="Geler le paiement"
            text={`Référence ${freezeRef}`}
            label="Motif, envoyé au client et au prestataire"
            type="textarea"
            placeholder="Expliquez la raison du gel des fonds"
            confirm="Geler et prévenir"
            danger
            check={(v) => (v.trim().length < 5 ? "Indiquez un motif d’au moins 5 caractères." : "")}
            onConfirm={(v) => call(() => adminApi.freezeTransaction({ transaction_ref: freezeRef, note: v.trim() }), "Paiement gelé, client et prestataire prévenus")}
            onClose={() => setFreezeRef(null)}
          />
        )}
        {editingCommission && (
          <AskDialog
            title="Modifier le taux"
            text={editingCommission.label}
            label="Taux en %"
            type="number"
            initial={String(Number(editingCommission.rate))}
            confirm="Enregistrer"
            check={(v) => (v.trim() !== "" && Number(v) >= 0 && Number(v) <= 100 ? "" : "Indiquez un taux entre 0 et 100.")}
            onConfirm={(v) => call(() => adminApi.updateCommission(editingCommission.id, { rate: Number(v) }), "Taux mis à jour")}
            onClose={() => setEditingCommission(null)}
          />
        )}
        {deletingCommission && (
          <AskDialog title="Supprimer ce taux ?" text={`« ${deletingCommission.label} » sera supprimé.`} confirm="Supprimer" danger onConfirm={() => call(() => adminApi.deleteCommission(deletingCommission.id), "Commission supprimée")} onClose={() => setDeletingCommission(null)} />
        )}
    </DashShell>
  );
};

export default AdminDashboard;

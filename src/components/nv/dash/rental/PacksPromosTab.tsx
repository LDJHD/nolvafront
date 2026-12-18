"use client";

import { useCallback, useEffect, useState } from "react";
import { apiError, fcfa, fieldErrors, frDate, myAgencyApi } from "@/lib/marketplace";
import MediaManager from "../MediaManager";
import { F, Modal, RowsEditor } from "../fields";
import { useCategories } from "./CatalogueTab";

type Notify = (ok: boolean, text: string) => void;

const PACK_STATUS: Record<string, [string, string]> = {
  published: ["Publié", "nv-badge-success"],
  draft: ["Brouillon", "nv-badge-warn"],
  hidden: ["Masqué", "nv-badge-muted"],
};

/** Recherche d'articles du catalogue (pagination serveur). */
function useProductSearch() {
  const [term, setTerm] = useState("");
  const [list, setList] = useState<any[]>([]);
  useEffect(() => {
    const t = setTimeout(() => {
      myAgencyApi
        .products({ search: term || undefined, per_page: 50, sort: "name" })
        .then((r) => setList(r.data.data || []))
        .catch(() => setList([]));
    }, 300);
    return () => clearTimeout(t);
  }, [term]);
  return { term, setTerm, list };
}

export default function PacksPromosTab({ notify, onChanged, openNewPack }: { notify: Notify; onChanged: () => void; openNewPack?: boolean }) {
  const [packs, setPacks] = useState<any[] | null>(null);
  const [editing, setEditing] = useState<any | null>(openNewPack ? { name: "", description: "", price: "", lines: [], services: [], excluded: "" } : null);
  const loadPacks = useCallback(() => myAgencyApi.packs().then((r) => setPacks(r.data.data || [])).catch((e) => notify(false, apiError(e))), [notify]);
  useEffect(() => {
    loadPacks();
  }, [loadPacks]);

  return (
    <div>
      <div className="nv-between" style={{ marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Packs</h2>
        <button type="button" className="nv-btn nv-btn-gold" onClick={() => setEditing({ name: "", description: "", price: "", lines: [], services: [], excluded: "" })}>
          + Créer un pack
        </button>
      </div>
      <p className="nv-hint">Un pack regroupe des articles identifiés de votre catalogue (ex. « Pack mariage 100 invités »). Sa disponibilité dépend de celle de chaque composant.</p>
      {packs === null ? (
        <p className="nv-muted">Chargement…</p>
      ) : !packs.length ? (
        <div className="nv-empty">
          <p>Aucun pack pour le moment.</p>
        </div>
      ) : (
        <div className="nv-table-wrap">
          <table className="nv-table nv-table-cards">
            <thead>
              <tr>
                <th>Pack</th>
                <th>Composition</th>
                <th>Prix</th>
                <th>Statut</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {packs.map((p) => (
                <tr key={p.id}>
                  <td data-label="Pack">
                    <strong>{p.name}</strong>
                  </td>
                  <td data-label="Composition">{p.lines.map((l: any) => `${l.qty} × ${l.label}`).join(", ")}</td>
                  <td data-label="Prix">{p.price !== null && p.price !== undefined ? fcfa(p.price) : "Sur devis"}</td>
                  <td data-label="Statut">
                    <span className={`nv-badge ${PACK_STATUS[p.status]?.[1] || "nv-badge-muted"}`}>{PACK_STATUS[p.status]?.[0] || p.status}</span>
                  </td>
                  <td data-label="Actions">
                    <div className="nv-flex" style={{ gap: 6, flexWrap: "wrap" }}>
                      <button type="button" className="nv-btn nv-btn-violet nv-btn-sm" onClick={() => setEditing({ ...p, price: p.price ?? "", excluded: p.excluded || "", description: p.description || "" })}>
                        Modifier
                      </button>
                      <button
                        type="button"
                        className={`nv-btn nv-btn-sm ${p.status === "published" ? "nv-btn-outline" : "nv-btn-gold"}`}
                        onClick={async () => {
                          try {
                            await myAgencyApi.updatePack(p.id, { status: p.status === "published" ? "hidden" : "published" });
                            notify(true, p.status === "published" ? "Pack masqué" : "Pack publié");
                            loadPacks();
                            onChanged();
                          } catch (e) {
                            notify(false, apiError(e));
                          }
                        }}
                      >
                        {p.status === "published" ? "Masquer" : "Publier"}
                      </button>
                      <button
                        type="button"
                        className="nv-btn nv-btn-danger nv-btn-sm"
                        onClick={async () => {
                          if (!window.confirm(`Supprimer le pack « ${p.name} » ? S’il figure dans une demande, il sera archivé.`)) return;
                          try {
                            const r = await myAgencyApi.deletePack(p.id);
                            notify(true, r.data.message);
                            loadPacks();
                          } catch (e) {
                            notify(false, apiError(e));
                          }
                        }}
                      >
                        Supprimer
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <PackEditor
          pack={editing}
          notify={notify}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            loadPacks();
            onChanged();
          }}
        />
      )}

      <RentalPromotions notify={notify} packs={packs || []} />
    </div>
  );
}

function PackEditor({ pack, notify, onClose, onSaved }: { pack: any; notify: Notify; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<any>({ ...pack, lines: (pack.lines || []).map((l: any) => ({ ...l })) });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const { term, setTerm, list } = useProductSearch();
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }));

  const addLine = (p: any) => {
    if (f.lines.some((l: any) => l.product_id === p.id && !l.variant_id)) return;
    set("lines", [...f.lines, { product_id: p.id, label: p.name, qty: Math.max(1, p.min_quantity || 1), variant_id: null }]);
  };

  const save = async (publish: boolean) => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = "Nom du pack obligatoire.";
    if (!f.lines.length) e.lines = "Ajoutez au moins un article identifié.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const data: any = {
      name: f.name,
      description: f.description,
      price: f.price === "" ? null : Number(f.price),
      excluded: f.excluded,
      services: f.services,
      lines: f.lines.map((l: any) => ({ product_id: l.product_id, variant_id: l.variant_id, qty: Number(l.qty) })),
    };
    try {
      if (f.id) await myAgencyApi.updatePack(f.id, { ...data, ...(publish ? { status: "published" } : {}) });
      else await myAgencyApi.createPack({ ...data, publish });
      notify(true, publish ? "Pack publié" : "Pack enregistré");
      onSaved();
    } catch (er) {
      setErrors(fieldErrors(er));
      notify(false, apiError(er));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={f.id ? `Modifier « ${pack.name} »` : "Nouveau pack"} onClose={onClose} wide>
      <F label="Nom du pack *" id="pk-name" error={errors.name}>
        <input id="pk-name" className="nv-input" maxLength={160} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Ex. Pack mariage 100 invités" />
      </F>
      <F label="Description" id="pk-desc">
        <textarea id="pk-desc" className="nv-textarea" rows={2} maxLength={600} value={f.description} onChange={(e) => set("description", e.target.value)} />
      </F>
      <fieldset style={{ border: 0, padding: 0, margin: "0 0 12px" }}>
        <legend className="nv-label">Composition *</legend>
        {errors.lines && <p className="nv-error">{errors.lines}</p>}
        {f.lines.map((l: any, i: number) => (
          <div key={`${l.product_id}-${i}`} className="nv-flex" style={{ gap: 8, alignItems: "center", marginBottom: 6 }}>
            <input type="number" min={1} className="nv-input" style={{ width: 90, flex: "0 0 90px" }} value={l.qty} onChange={(e) => set("lines", f.lines.map((x: any, j: number) => (j === i ? { ...x, qty: e.target.value } : x)))} aria-label={`Quantité ${l.label}`} />
            <span style={{ flex: 1 }}>× {l.label}</span>
            <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={() => set("lines", f.lines.filter((_: any, j: number) => j !== i))} aria-label={`Retirer ${l.label}`}>
              ✕
            </button>
          </div>
        ))}
        <input className="nv-input" placeholder="Rechercher un article à ajouter…" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Rechercher un article" />
        <div className="nv-flex" style={{ gap: 6, flexWrap: "wrap", marginTop: 6, maxHeight: 140, overflow: "auto" }}>
          {list.map((p) => (
            <button key={p.id} type="button" className="nv-chip" onClick={() => addLine(p)}>
              + {p.name}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="nv-row">
        <F label="Prix du pack (FCFA, vide = sur devis)" id="pk-price">
          <input id="pk-price" type="number" min={0} className="nv-input" value={f.price} onChange={(e) => set("price", e.target.value)} />
        </F>
        <F label="Non inclus" id="pk-excl">
          <input id="pk-excl" className="nv-input" maxLength={2000} value={f.excluded} onChange={(e) => set("excluded", e.target.value)} placeholder="Ex. Transport hors Cotonou" />
        </F>
      </div>
      <div style={{ marginBottom: 12 }}>
        <span className="nv-label">Services</span>
        <RowsEditor
          rows={f.services || []}
          onChange={(v) => set("services", v)}
          empty={{ label: "", mode: "included", price: null }}
          addLabel="Ajouter un service"
          columns={[
            { key: "label", label: "Service" },
            { key: "mode", label: "Type", type: "select", options: [["included", "Inclus"], ["option", "Option payante"]], width: "150px" },
            { key: "price", label: "Prix FCFA", type: "number", width: "130px" },
          ]}
        />
      </div>
      {f.id ? (
        <MediaManager
          ownerType="pack"
          ownerId={f.id}
          items={f.media || []}
          maxPhotos={1}
          onChange={() => myAgencyApi.packs().then((r) => set("media", (r.data.data || []).find((x: any) => x.id === f.id)?.media || []))}
          label="Photo du pack (1)"
        />
      ) : (
        <p className="nv-hint">Enregistrez le pack pour ajouter sa photo.</p>
      )}
      <div className="nv-wizard-foot">
        <button type="button" className="nv-btn nv-btn-outline" onClick={() => save(false)} disabled={busy}>
          Enregistrer en brouillon
        </button>
        <button type="button" className="nv-btn nv-btn-gold" onClick={() => save(true)} disabled={busy}>
          Enregistrer et publier
        </button>
      </div>
    </Modal>
  );
}

/* ─────────────────────────── Promotions ─────────────────────────── */

const emptyPromo = { title: "", target_type: "product", target_id: "", discount_type: "percent", discount_value: "", max_quantity: "", starts_at: "", ends_at: "", conditions: "", status: "active" };

function RentalPromotions({ notify, packs }: { notify: Notify; packs: any[] }) {
  const [rows, setRows] = useState<any[] | null>(null);
  const [editing, setEditing] = useState<any | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { categories } = useCategories();
  const { term, setTerm, list } = useProductSearch();
  const load = useCallback(() => myAgencyApi.promotions().then((r) => setRows(r.data.data || [])).catch((e) => notify(false, apiError(e))), [notify]);
  useEffect(() => {
    load();
  }, [load]);

  const targetName = (p: any) => {
    if (p.target_type === "category") return `Catégorie : ${categories.find((c) => c.id === p.target_id)?.label || p.target_id}`;
    if (p.target_type === "pack") return `Pack : ${packs.find((x) => x.id === p.target_id)?.name || p.target_id}`;
    return `Article : ${list.find((x) => x.id === p.target_id)?.name || `n° ${p.target_id}`}`;
  };

  const save = async () => {
    setErrors({});
    const data = {
      ...editing,
      target_id: Number(editing.target_id) || null,
      discount_value: Number(editing.discount_value) || null,
      max_quantity: editing.max_quantity === "" ? null : Number(editing.max_quantity),
      starts_at: editing.starts_at ? `${editing.starts_at} 00:00:00` : null,
      ends_at: editing.ends_at ? `${editing.ends_at} 23:59:59` : null,
    };
    try {
      const r = editing.id ? await myAgencyApi.updatePromotion(editing.id, data) : await myAgencyApi.createPromotion(data);
      notify(true, r.data.message);
      setEditing(null);
      load();
    } catch (e) {
      setErrors(fieldErrors(e));
      notify(false, apiError(e));
    }
  };

  return (
    <div style={{ marginTop: 32 }}>
      <div className="nv-between" style={{ marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Promotions</h2>
        <button type="button" className="nv-btn nv-btn-gold" onClick={() => setEditing({ ...emptyPromo })}>
          + Créer une promotion
        </button>
      </div>
      <p className="nv-hint">Remise en % (90 % max) ou prix spécial inférieur au tarif actuel, sur un article, une catégorie ou un pack, pour une période donnée.</p>
      {rows === null ? (
        <p className="nv-muted">Chargement…</p>
      ) : !rows.length ? (
        <div className="nv-empty">
          <p>Aucune promotion.</p>
        </div>
      ) : (
        <div className="nv-table-wrap">
          <table className="nv-table nv-table-cards">
            <thead>
              <tr>
                <th>Promotion</th>
                <th>Cible</th>
                <th>Remise</th>
                <th>Période</th>
                <th>État</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td data-label="Promotion">
                    <strong>{p.title}</strong>
                  </td>
                  <td data-label="Cible">{targetName(p)}</td>
                  <td data-label="Remise">{p.discount_type === "percent" ? `${p.discount_value} %` : `Prix spécial ${fcfa(p.discount_value)}`}</td>
                  <td data-label="Période">
                    {frDate(p.starts_at, { day: "numeric", month: "short" })} → {frDate(p.ends_at, { day: "numeric", month: "short", year: "numeric" })}
                  </td>
                  <td data-label="État">
                    <span className={`nv-badge ${p.state === "En cours" ? "nv-badge-success" : p.state === "Programmée" ? "nv-badge-violet" : "nv-badge-muted"}`}>{p.state}</span>
                  </td>
                  <td data-label="Actions">
                    <div className="nv-flex" style={{ gap: 6, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="nv-btn nv-btn-violet nv-btn-sm"
                        onClick={() => setEditing({ ...emptyPromo, ...p, target_id: String(p.target_id), discount_value: String(p.discount_value), max_quantity: p.max_quantity ?? "", starts_at: String(p.starts_at).slice(0, 10), ends_at: String(p.ends_at).slice(0, 10), conditions: p.conditions || "" })}
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        className="nv-btn nv-btn-outline nv-btn-sm"
                        onClick={async () => {
                          try {
                            await myAgencyApi.updatePromotion(p.id, { status: p.status === "active" ? "disabled" : "active" });
                            load();
                          } catch (e) {
                            notify(false, apiError(e));
                          }
                        }}
                      >
                        {p.status === "active" ? "Désactiver" : "Réactiver"}
                      </button>
                      <button
                        type="button"
                        className="nv-btn nv-btn-danger nv-btn-sm"
                        onClick={async () => {
                          if (!window.confirm(`Supprimer « ${p.title} » ?`)) return;
                          await myAgencyApi.deletePromotion(p.id).catch(() => null);
                          load();
                        }}
                      >
                        Supprimer
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <Modal title={editing.id ? "Modifier la promotion" : "Nouvelle promotion"} onClose={() => setEditing(null)} wide>
          <F label="Intitulé *" id="rp-title" error={errors.title}>
            <input id="rp-title" className="nv-input" maxLength={160} value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
          </F>
          <div className="nv-row">
            <F label="Appliquer à" id="rp-tt">
              <select id="rp-tt" className="nv-select" value={editing.target_type} onChange={(e) => setEditing({ ...editing, target_type: e.target.value, target_id: "" })}>
                <option value="product">Un article</option>
                <option value="category">Une catégorie</option>
                <option value="pack">Un pack</option>
              </select>
            </F>
            <F label="Cible *" id="rp-target" error={errors.target_id}>
              {editing.target_type === "product" && <input className="nv-input" placeholder="Filtrer les articles…" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Filtrer les articles" style={{ marginBottom: 6 }} />}
              <select id="rp-target" className="nv-select" value={editing.target_id} onChange={(e) => setEditing({ ...editing, target_id: e.target.value })}>
                <option value="">Choisir…</option>
                {(editing.target_type === "category" ? categories.map((c) => [c.id, c.label]) : editing.target_type === "pack" ? packs.map((p) => [p.id, p.name]) : list.map((p) => [p.id, p.name])).map(([id, l]: any) => (
                  <option key={id} value={id}>
                    {l}
                  </option>
                ))}
              </select>
            </F>
          </div>
          <div className="nv-row nv-row-3">
            <F label="Type de remise" id="rp-type">
              <select id="rp-type" className="nv-select" value={editing.discount_type} onChange={(e) => setEditing({ ...editing, discount_type: e.target.value })}>
                <option value="percent">Pourcentage</option>
                <option value="special_price">Prix spécial (FCFA)</option>
              </select>
            </F>
            <F label="Valeur *" id="rp-val" error={errors.discount_value}>
              <input id="rp-val" type="number" min={1} className="nv-input" value={editing.discount_value} onChange={(e) => setEditing({ ...editing, discount_value: e.target.value })} />
            </F>
            <F label="Quantité maximale (facultatif)" id="rp-max">
              <input id="rp-max" type="number" min={1} className="nv-input" value={editing.max_quantity} onChange={(e) => setEditing({ ...editing, max_quantity: e.target.value })} />
            </F>
          </div>
          <div className="nv-row">
            <F label="Début *" id="rp-start" error={errors.starts_at}>
              <input id="rp-start" type="date" className="nv-input" value={editing.starts_at} onChange={(e) => setEditing({ ...editing, starts_at: e.target.value })} />
            </F>
            <F label="Fin *" id="rp-end" error={errors.ends_at}>
              <input id="rp-end" type="date" className="nv-input" value={editing.ends_at} onChange={(e) => setEditing({ ...editing, ends_at: e.target.value })} />
            </F>
          </div>
          <F label="Conditions" id="rp-cond">
            <input id="rp-cond" className="nv-input" maxLength={400} value={editing.conditions} onChange={(e) => setEditing({ ...editing, conditions: e.target.value })} />
          </F>
          <div className="nv-wizard-foot">
            <button type="button" className="nv-btn nv-btn-ghost" onClick={() => setEditing(null)}>
              Annuler
            </button>
            <button type="button" className="nv-btn nv-btn-gold" onClick={save}>
              Enregistrer
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

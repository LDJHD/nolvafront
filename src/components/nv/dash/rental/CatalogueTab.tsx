"use client";

import { useCallback, useEffect, useState } from "react";
import { apiError, mediaSrc, myAgencyApi } from "@/lib/marketplace";
import { Modal } from "../fields";
import { priceText } from "../../rental/shared";
import ProductEditor from "./ProductEditor";

type Notify = (ok: boolean, text: string) => void;

export const PRODUCT_STATUS: Record<string, [string, string]> = {
  published: ["Publié", "nv-badge-success"],
  draft: ["Brouillon", "nv-badge-warn"],
  hidden: ["Masqué", "nv-badge-muted"],
  archived: ["Archivé", "nv-badge-muted"],
};

export function useCategories() {
  const [categories, setCategories] = useState<any[]>([]);
  const load = useCallback(() => myAgencyApi.categories().then((r) => setCategories(r.data.data || [])), []);
  useEffect(() => {
    load().catch(() => null);
  }, [load]);
  return { categories, reload: load };
}

export default function CatalogueTab({ notify, editId, setEditId, onChanged }: { notify: Notify; editId: number | "new" | null; setEditId: (id: number | "new" | null) => void; onChanged: () => void }) {
  const { categories, reload: reloadCats } = useCategories();
  const [params, setParams] = useState({ search: "", status: "", category_id: "", sort: "updated", per_page: 20, page: 1 });
  const [term, setTerm] = useState("");
  const [rows, setRows] = useState<any[] | null>(null);
  const [meta, setMeta] = useState<any>({ total: 0, last_page: 1 });
  const [busy, setBusy] = useState<number | null>(null);
  const [missing, setMissing] = useState<{ name: string; list: string[] } | null>(null);
  const [catsOpen, setCatsOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);

  const load = useCallback(async () => {
    try {
      const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== ""));
      const r = await myAgencyApi.products(clean);
      setRows(r.data.data || []);
      setMeta(r.data.meta || { total: 0, last_page: 1 });
    } catch (e) {
      notify(false, apiError(e));
      setRows([]);
    }
  }, [params, notify]);
  useEffect(() => {
    load();
  }, [load]);

  // Recherche avec léger délai de saisie
  useEffect(() => {
    const t = setTimeout(() => setParams((p) => (p.search === term ? p : { ...p, search: term, page: 1 })), 350);
    return () => clearTimeout(t);
  }, [term]);

  useEffect(() => {
    if (typeof editId === "number") myAgencyApi.product(editId).then((r) => setEditing(r.data.product)).catch((e) => notify(false, apiError(e)));
    else setEditing(null);
  }, [editId, notify]);

  const set = (k: string, v: any) => setParams((p) => ({ ...p, [k]: v, page: k === "page" ? v : 1 }));

  const run = async (p: any, fn: () => Promise<any>) => {
    setBusy(p.id);
    try {
      const r = await fn();
      notify(true, r.data?.message || "Mis à jour");
      await load();
      onChanged();
    } catch (e: any) {
      if (Array.isArray(e?.response?.data?.missing)) setMissing({ name: p.name, list: e.response.data.missing });
      notify(false, apiError(e));
    } finally {
      setBusy(null);
    }
  };

  if (editId !== null) {
    if (editId !== "new" && !editing) return <p className="nv-muted">Chargement…</p>;
    return (
      <div>
        <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={() => setEditId(null)}>
          ← Retour au catalogue
        </button>
        <div className="nv-between" style={{ margin: "12px 0", gap: 8, flexWrap: "wrap" }}>
          <h2 style={{ margin: 0 }}>{editing ? `Modifier « ${editing.name} »` : "Ajouter un article"}</h2>
          {editing && <span className={`nv-badge ${PRODUCT_STATUS[editing.status]?.[1]}`}>{PRODUCT_STATUS[editing.status]?.[0]}</span>}
        </div>
        {editing?.missing?.length > 0 && (
          <div className="nv-alert nv-alert-warn">Pour publier, il manque : {editing.missing.join(", ")}.</div>
        )}
        <div className="nv-block">
          <ProductEditor
            key={editing?.id || "new"}
            product={editing}
            categories={categories}
            onCategoriesChange={reloadCats}
            onSaved={async (id, msg) => {
              notify(true, msg);
              onChanged();
              if (editId === "new") setEditId(id);
              else {
                const r = await myAgencyApi.product(id);
                setEditing(r.data.product);
              }
            }}
          />
        </div>
        {editing && (
          <div className="nv-wizard-foot">
            <button
              type="button"
              className="nv-btn nv-btn-outline"
              onClick={() => setEditId("new")}
            >
              + Ajouter un autre article
            </button>
            {editing.status !== "published" ? (
              <button
                type="button"
                className="nv-btn nv-btn-gold"
                onClick={async () => {
                  try {
                    const r = await myAgencyApi.productStatus(editing.id, "publish");
                    notify(true, r.data.message);
                    const fresh = await myAgencyApi.product(editing.id);
                    setEditing(fresh.data.product);
                    onChanged();
                  } catch (e: any) {
                    notify(false, apiError(e));
                    const fresh = await myAgencyApi.product(editing.id);
                    setEditing(fresh.data.product);
                  }
                }}
              >
                Publier l’article
              </button>
            ) : (
              <span className="nv-badge nv-badge-success">Article publié</span>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="nv-between" style={{ marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Catalogue</h2>
        <div className="nv-flex" style={{ gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="nv-btn nv-btn-outline" onClick={() => setCatsOpen(true)}>
            Catégories ({categories.length})
          </button>
          <button type="button" className="nv-btn nv-btn-gold" onClick={() => setEditId("new")}>
            + Ajouter un article
          </button>
        </div>
      </div>
      <div className="nv-toolbar">
        <label className="nv-sr-only" htmlFor="ct-q">
          Rechercher
        </label>
        <input id="ct-q" className="nv-input" placeholder="Nom, référence, résumé…" value={term} onChange={(e) => setTerm(e.target.value)} />
        <label className="nv-sr-only" htmlFor="ct-st">
          Statut
        </label>
        <select id="ct-st" className="nv-select" value={params.status} onChange={(e) => set("status", e.target.value)}>
          <option value="">Tous (hors archivés)</option>
          <option value="published">Publiés</option>
          <option value="draft">Brouillons</option>
          <option value="hidden">Masqués</option>
          <option value="archived">Archivés</option>
        </select>
        <label className="nv-sr-only" htmlFor="ct-cat">
          Catégorie
        </label>
        <select id="ct-cat" className="nv-select" value={params.category_id} onChange={(e) => set("category_id", e.target.value)}>
          <option value="">Toutes les catégories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label} ({c.product_count})
            </option>
          ))}
        </select>
        <label className="nv-sr-only" htmlFor="ct-sort">
          Tri
        </label>
        <select id="ct-sort" className="nv-select" value={params.sort} onChange={(e) => set("sort", e.target.value)}>
          <option value="updated">Modifiés récemment</option>
          <option value="name">Nom (A → Z)</option>
          <option value="price">Prix croissant</option>
          <option value="stock">Stock croissant</option>
        </select>
        <label className="nv-sr-only" htmlFor="ct-pp">
          Lignes par page
        </label>
        <select id="ct-pp" className="nv-select" style={{ flex: "0 1 120px" }} value={params.per_page} onChange={(e) => set("per_page", Number(e.target.value))}>
          <option value={20}>20 / page</option>
          <option value={50}>50 / page</option>
        </select>
      </div>
      {rows === null ? (
        <p className="nv-muted">Chargement…</p>
      ) : !rows.length ? (
        <div className="nv-empty">
          <p>{params.search || params.status || params.category_id ? "Aucun article ne correspond à ces filtres." : "Votre catalogue est vide. Ajoutez votre premier article."}</p>
        </div>
      ) : (
        <>
          <p className="nv-muted" style={{ fontSize: 14 }}>
            {meta.total} article(s)
          </p>
          <div className="nv-table-wrap">
            <table className="nv-table nv-table-cards">
              <thead>
                <tr>
                  <th>Article</th>
                  <th>Catégorie</th>
                  <th>Tarif</th>
                  <th>Stock</th>
                  <th>Photos</th>
                  <th>Statut</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td data-label="Article">
                      <div className="nv-flex" style={{ gap: 10, alignItems: "center" }}>
                        {p.cover ? (
                          <img src={mediaSrc(p.cover.thumb_url || p.cover.url)} alt="" width={44} height={44} style={{ objectFit: "cover", borderRadius: 8, flex: "0 0 44px" }} />
                        ) : (
                          <span className="nv-badge nv-badge-muted">Sans photo</span>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <strong>{p.name}</strong>
                          {p.sku && <div className="nv-muted" style={{ fontSize: 12 }}>Réf. {p.sku}</div>}
                        </div>
                      </div>
                    </td>
                    <td data-label="Catégorie">{p.category_label || "—"}</td>
                    <td data-label="Tarif">{priceText(p.pricing, p.pricing_label)}</td>
                    <td data-label="Stock">{p.stock_qty ?? <span className="nv-muted">Sur confirmation</span>}</td>
                    <td data-label="Photos">{p.photo_count} / 8</td>
                    <td data-label="Statut">
                      <span className={`nv-badge ${PRODUCT_STATUS[p.status]?.[1]}`}>{PRODUCT_STATUS[p.status]?.[0]}</span>
                    </td>
                    <td data-label="Actions">
                      <div className="nv-flex" style={{ gap: 6, flexWrap: "wrap" }}>
                        <button type="button" className="nv-btn nv-btn-violet nv-btn-sm" onClick={() => setEditId(p.id)}>
                          Modifier
                        </button>
                        {p.status === "published" ? (
                          <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" disabled={busy === p.id} onClick={() => run(p, () => myAgencyApi.productStatus(p.id, "hide"))}>
                            Masquer
                          </button>
                        ) : (
                          <button type="button" className="nv-btn nv-btn-gold nv-btn-sm" disabled={busy === p.id} onClick={() => run(p, () => myAgencyApi.productStatus(p.id, "publish"))}>
                            Publier
                          </button>
                        )}
                        <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" disabled={busy === p.id} onClick={() => run(p, () => myAgencyApi.duplicateProduct(p.id))}>
                          Dupliquer
                        </button>
                        {p.status !== "archived" && (
                          <button
                            type="button"
                            className="nv-btn nv-btn-ghost nv-btn-sm"
                            disabled={busy === p.id}
                            onClick={() => window.confirm(`Archiver « ${p.name} » ? Il reste dans l’historique des devis.`) && run(p, () => myAgencyApi.productStatus(p.id, "archive"))}
                          >
                            Archiver
                          </button>
                        )}
                        <button
                          type="button"
                          className="nv-btn nv-btn-danger nv-btn-sm"
                          disabled={busy === p.id}
                          onClick={() => window.confirm(`Supprimer « ${p.name} » ? S’il figure déjà dans une demande, il sera archivé à la place.`) && run(p, () => myAgencyApi.deleteProduct(p.id))}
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
          {meta.last_page > 1 && (
            <nav className="nv-pagination" aria-label="Pages du catalogue">
              <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" disabled={params.page <= 1} onClick={() => set("page", params.page - 1)}>
                ‹ Précédente
              </button>
              <span>
                Page {params.page} / {meta.last_page}
              </span>
              <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" disabled={params.page >= meta.last_page} onClick={() => set("page", params.page + 1)}>
                Suivante ›
              </button>
            </nav>
          )}
        </>
      )}

      {missing && (
        <Modal title={`« ${missing.name} » reste en brouillon`} onClose={() => setMissing(null)}>
          <p>Pour publier cet article, complétez :</p>
          <ul>
            {missing.list.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </Modal>
      )}
      {catsOpen && <CategoriesModal categories={categories} reload={reloadCats} notify={notify} onClose={() => { setCatsOpen(false); load(); }} />}
    </div>
  );
}

function CategoriesModal({ categories, reload, notify, onClose }: { categories: any[]; reload: () => Promise<any>; notify: Notify; onClose: () => void }) {
  const [label, setLabel] = useState("");
  const [editing, setEditing] = useState<Record<number, string>>({});
  const [remap, setRemap] = useState<{ cat: any; to: string } | null>(null);

  const act = async (fn: () => Promise<any>) => {
    try {
      const r = await fn();
      notify(true, r.data?.message || "Enregistré");
      await reload();
      return true;
    } catch (e: any) {
      notify(false, apiError(e));
      return false;
    }
  };

  return (
    <Modal title="Catégories du catalogue" onClose={onClose} wide>
      <div className="nv-flex" style={{ gap: 8, marginBottom: 14 }}>
        <label className="nv-sr-only" htmlFor="cat-new">
          Nouvelle catégorie
        </label>
        <input id="cat-new" className="nv-input" placeholder="Nouvelle catégorie" value={label} onChange={(e) => setLabel(e.target.value)} />
        <button type="button" className="nv-btn nv-btn-violet" onClick={async () => label.trim() && (await act(() => myAgencyApi.createCategory({ label }))) && setLabel("")}>
          Ajouter
        </button>
      </div>
      {!categories.length ? (
        <p className="nv-muted">Aucune catégorie.</p>
      ) : (
        <ul className="nv-list" style={{ listStyle: "none", padding: 0 }}>
          {categories.map((c, i) => (
            <li key={c.id} className="nv-between" style={{ gap: 8, padding: "8px 0", borderBottom: "1px solid var(--nv-line)", flexWrap: "wrap" }}>
              {editing[c.id] !== undefined ? (
                <input className="nv-input" style={{ flex: 1 }} value={editing[c.id]} onChange={(e) => setEditing({ ...editing, [c.id]: e.target.value })} aria-label={`Renommer ${c.label}`} />
              ) : (
                <span>
                  <strong>{c.label}</strong> <span className="nv-muted">({c.product_count} article(s))</span> {!c.is_visible && <span className="nv-badge nv-badge-muted">Masquée</span>}
                </span>
              )}
              <span className="nv-flex" style={{ gap: 4, flexWrap: "wrap" }}>
                {editing[c.id] !== undefined ? (
                  <button
                    type="button"
                    className="nv-btn nv-btn-violet nv-btn-sm"
                    onClick={async () => {
                      if (await act(() => myAgencyApi.updateCategory(c.id, { label: editing[c.id] }))) {
                        const { [c.id]: _x, ...rest } = editing;
                        setEditing(rest);
                      }
                    }}
                  >
                    OK
                  </button>
                ) : (
                  <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={() => setEditing({ ...editing, [c.id]: c.label })}>
                    Renommer
                  </button>
                )}
                <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" aria-label="Monter" disabled={i === 0} onClick={() => act(() => Promise.all([myAgencyApi.updateCategory(c.id, { sort_order: i - 1 }), myAgencyApi.updateCategory(categories[i - 1].id, { sort_order: i })]).then((r) => r[0]))}>
                  ↑
                </button>
                <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={() => act(() => myAgencyApi.updateCategory(c.id, { is_visible: !c.is_visible }))}>
                  {c.is_visible ? "Masquer" : "Afficher"}
                </button>
                <button
                  type="button"
                  className="nv-btn nv-btn-danger nv-btn-sm"
                  onClick={() => {
                    if (c.product_count > 0) setRemap({ cat: c, to: "" });
                    else if (window.confirm(`Supprimer la catégorie « ${c.label} » ?`)) act(() => myAgencyApi.deleteCategory(c.id));
                  }}
                >
                  Supprimer
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {remap && (
        <div className="nv-alert nv-alert-warn" style={{ marginTop: 12 }}>
          <p style={{ margin: "0 0 8px" }}>
            « {remap.cat.label} » contient {remap.cat.product_count} article(s). Choisissez la catégorie qui les recevra :
          </p>
          <div className="nv-flex" style={{ gap: 8, flexWrap: "wrap" }}>
            <select className="nv-select" style={{ flex: 1 }} value={remap.to} onChange={(e) => setRemap({ ...remap, to: e.target.value })} aria-label="Catégorie de remplacement">
              <option value="">Choisir…</option>
              {categories
                .filter((x) => x.id !== remap.cat.id)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.label}
                  </option>
                ))}
            </select>
            <button type="button" className="nv-btn nv-btn-danger nv-btn-sm" disabled={!remap.to} onClick={async () => (await act(() => myAgencyApi.deleteCategory(remap.cat.id, Number(remap.to)))) && setRemap(null)}>
              Déplacer et supprimer
            </button>
            <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={() => setRemap(null)}>
              Annuler
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

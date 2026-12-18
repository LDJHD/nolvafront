"use client";

import { useMemo, useState } from "react";
import { SPACE_TYPES, apiError, fcfa, frDate, mediaSrc, myVenueApi } from "@/lib/marketplace";
import { Modal } from "../fields";
import { spacePriceLabel } from "../../Cards";
import SpaceEditor from "./SpaceEditor";
import PackageEditor from "./PackageEditor";

export const PUBLISH_LABEL: Record<string, [string, string]> = {
  published: ["Publiée", "nv-badge-success"],
  draft: ["Brouillon", "nv-badge-warn"],
  hidden: ["Masquée", "nv-badge-muted"],
  archived: ["Archivée", "nv-badge-muted"],
};

export function PublishBadge({ status }: { status: string }) {
  const [label, cls] = PUBLISH_LABEL[status] || [status, "nv-badge-muted"];
  return <span className={`nv-badge ${cls}`}>{label}</span>;
}

export function MissingList({ missing, title = "À compléter avant publication" }: { missing?: string[]; title?: string }) {
  if (!missing?.length) return null;
  return (
    <div className="nv-alert nv-alert-warn" role="alert">
      <strong>{title} :</strong>
      <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
        {missing.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
    </div>
  );
}

type Notify = (ok: boolean, text: string) => void;

/** Publication d'une salle : renvoie la liste des manques si le serveur refuse. */
export async function publishSpace(id: number, notify: Notify): Promise<string[] | null> {
  try {
    await myVenueApi.spaceStatus(id, "publish");
    notify(true, "Salle publiée : sa fiche est maintenant visible sur NOLVA.");
    return null;
  } catch (e: any) {
    const missing = e?.response?.data?.missing;
    notify(false, apiError(e));
    return Array.isArray(missing) ? missing : [];
  }
}

/* ─────────────────────────── Mes salles ─────────────────────────── */

export function SpacesTab({
  spaces,
  reload,
  notify,
  editId,
  setEditId,
  onPackages,
}: {
  spaces: any[];
  reload: () => Promise<any>;
  notify: Notify;
  editId: number | "new" | null;
  setEditId: (id: number | "new" | null) => void;
  onPackages: (spaceId: number) => void;
}) {
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [preview, setPreview] = useState<any | null>(null);
  const [missing, setMissing] = useState<Record<number, string[]>>({});
  const [busy, setBusy] = useState<number | null>(null);

  const list = useMemo(
    () =>
      spaces.filter((s) => (status ? s.publish_status === status : s.publish_status !== "archived") && (!q || s.name.toLowerCase().includes(q.toLowerCase()))),
    [spaces, status, q]
  );

  const run = async (s: any, fn: () => Promise<any>, ok: string) => {
    setBusy(s.id);
    try {
      const r = await fn();
      notify(true, r?.data?.message || ok);
      await reload();
    } catch (e) {
      notify(false, apiError(e));
    } finally {
      setBusy(null);
    }
  };

  if (editId !== null) {
    const space = editId === "new" ? null : spaces.find((s) => s.id === editId) || null;
    return (
      <div>
        <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" onClick={() => setEditId(null)}>
          ← Retour à mes salles
        </button>
        <div className="nv-between" style={{ margin: "12px 0" }}>
          <h2 style={{ margin: 0 }}>{space ? `Modifier « ${space.name} »` : "Ajouter une salle"}</h2>
          {space && <PublishBadge status={space.publish_status} />}
        </div>
        {space && <MissingList missing={missing[space.id] || space.missing} />}
        <div className="nv-block">
          <SpaceEditor
            key={editId}
            space={space}
            onSaved={async (s) => {
              await reload();
              if (editId === "new" && s?.id) {
                notify(true, "Salle créée en brouillon. Ajoutez photos et formules, puis publiez.");
                setEditId(s.id);
              }
            }}
          />
        </div>
        {space && (
          <div className="nv-wizard-foot">
            <button type="button" className="nv-btn nv-btn-outline" onClick={() => onPackages(space.id)}>
              Gérer les formules ({space.packages?.length || 0})
            </button>
            {space.publish_status === "published" ? (
              <a className="nv-btn nv-btn-outline" href={`/salles/${space.slug}`} target="_blank" rel="noreferrer">
                Voir la fiche publique
              </a>
            ) : (
              <button
                type="button"
                className="nv-btn nv-btn-gold"
                disabled={busy === space.id}
                onClick={async () => {
                  setBusy(space.id);
                  const m = await publishSpace(space.id, notify);
                  setMissing((x) => ({ ...x, [space.id]: m || [] }));
                  await reload();
                  setBusy(null);
                }}
              >
                Vérifier et publier
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="nv-between" style={{ marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Mes salles</h2>
        <button type="button" className="nv-btn nv-btn-gold" onClick={() => setEditId("new")}>
          + Ajouter une salle
        </button>
      </div>
      <div className="nv-toolbar">
        <label className="nv-sr-only" htmlFor="sp-q">
          Rechercher une salle
        </label>
        <input id="sp-q" className="nv-input" placeholder="Rechercher une salle" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="nv-sr-only" htmlFor="sp-st">
          Statut
        </label>
        <select id="sp-st" className="nv-select" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Toutes (hors archivées)</option>
          <option value="published">Publiées</option>
          <option value="draft">Brouillons</option>
          <option value="hidden">Masquées</option>
          <option value="archived">Archivées</option>
        </select>
      </div>
      {!list.length ? (
        <div className="nv-empty">
          <p>{spaces.length ? "Aucune salle ne correspond à ce filtre." : "Vous n’avez pas encore de salle. Ajoutez votre première salle pour la présenter sur NOLVA."}</p>
        </div>
      ) : (
        <div className="nv-table-wrap">
          <table className="nv-table nv-table-cards">
            <thead>
              <tr>
                <th>Salle</th>
                <th>Statut</th>
                <th>Photos</th>
                <th>Vidéo</th>
                <th>Formules actives</th>
                <th>Prochaines demandes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id}>
                  <td data-label="Salle">
                    <strong>{s.name}</strong>
                    <div className="nv-muted" style={{ fontSize: 13 }}>
                      {s.space_type_label}
                      {s.capacity_max ? ` · ${s.capacity_max} pers. max` : ""}
                    </div>
                  </td>
                  <td data-label="Statut">
                    <PublishBadge status={s.publish_status} />
                    {s.publish_status === "draft" && s.missing?.length > 0 && (
                      <div className="nv-muted" style={{ fontSize: 12 }}>
                        {s.missing.length} élément(s) manquant(s)
                      </div>
                    )}
                  </td>
                  <td data-label="Photos">{s.photo_count} / 12</td>
                  <td data-label="Vidéo">{s.has_video ? "Oui" : "Non"}</td>
                  <td data-label="Formules actives">{s.active_packages}</td>
                  <td data-label="Prochaines demandes">
                    {s.open_requests?.length ? (
                      <>
                        {s.open_requests.length} en cours
                        <div className="nv-muted" style={{ fontSize: 12 }}>
                          Prochaine : {frDate(s.open_requests[0].event_date)}
                        </div>
                      </>
                    ) : (
                      <span className="nv-muted">Aucune</span>
                    )}
                  </td>
                  <td data-label="Actions">
                    <div className="nv-flex" style={{ flexWrap: "wrap", gap: 6 }}>
                      <button type="button" className="nv-btn nv-btn-violet nv-btn-sm" onClick={() => setEditId(s.id)}>
                        Modifier
                      </button>
                      <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" onClick={() => setPreview(s)}>
                        Prévisualiser
                      </button>
                      <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" disabled={busy === s.id} onClick={() => run(s, () => myVenueApi.duplicateSpace(s.id), "Salle dupliquée en brouillon")}>
                        Dupliquer
                      </button>
                      {s.publish_status === "published" ? (
                        <button type="button" className="nv-btn nv-btn-outline nv-btn-sm" disabled={busy === s.id} onClick={() => run(s, () => myVenueApi.spaceStatus(s.id, "hide"), "Salle masquée")}>
                          Masquer
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="nv-btn nv-btn-gold nv-btn-sm"
                          disabled={busy === s.id}
                          onClick={async () => {
                            setBusy(s.id);
                            const m = await publishSpace(s.id, notify);
                            if (m) setPreview({ ...s, missing: m.length ? m : s.missing });
                            await reload();
                            setBusy(null);
                          }}
                        >
                          Publier
                        </button>
                      )}
                      {s.publish_status !== "archived" ? (
                        <button
                          type="button"
                          className="nv-btn nv-btn-ghost nv-btn-sm"
                          disabled={busy === s.id}
                          onClick={() => {
                            if (!window.confirm(`Archiver « ${s.name} » ? La fiche ne sera plus visible ; l’historique des demandes est conservé.`)) return;
                            run(s, () => myVenueApi.spaceStatus(s.id, "archive"), "Salle archivée");
                          }}
                        >
                          Archiver
                        </button>
                      ) : (
                        <button type="button" className="nv-btn nv-btn-ghost nv-btn-sm" disabled={busy === s.id} onClick={() => run(s, () => myVenueApi.spaceStatus(s.id, "draft"), "Salle restaurée en brouillon")}>
                          Restaurer
                        </button>
                      )}
                      <button
                        type="button"
                        className="nv-btn nv-btn-danger nv-btn-sm"
                        disabled={busy === s.id}
                        onClick={() => {
                          const msg = s.open_requests?.length
                            ? `« ${s.name} » est liée à des demandes : elle sera archivée au lieu d’être supprimée. Continuer ?`
                            : `Supprimer définitivement « ${s.name} » ?`;
                          if (!window.confirm(msg)) return;
                          run(s, () => myVenueApi.deleteSpace(s.id), "Salle supprimée");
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

      {preview && (
        <Modal title={`Aperçu — ${preview.name}`} onClose={() => setPreview(null)} wide>
          <SpacePreview space={preview} />
          <div className="nv-wizard-foot">
            <button type="button" className="nv-btn nv-btn-outline" onClick={() => { setEditId(preview.id); setPreview(null); }}>
              Modifier
            </button>
            {preview.publish_status === "published" && (
              <a className="nv-btn nv-btn-violet" href={`/salles/${preview.slug}`} target="_blank" rel="noreferrer">
                Ouvrir la fiche publique
              </a>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

/** Aperçu de la carte et des informations clés telles que le public les verra. */
function SpacePreview({ space }: { space: any }) {
  const cover = space.media?.find((m: any) => m.kind === "photo" && m.is_cover) || space.media?.find((m: any) => m.kind === "photo");
  const loc = space.location || {};
  return (
    <div>
      <MissingList missing={space.missing} title={space.publish_status === "published" ? "Points à améliorer" : "Cette salle reste en brouillon (non visible) tant que ces éléments manquent"} />
      <div className="nv-grid nv-grid-2" style={{ alignItems: "start" }}>
        <div className="nv-card">
          <div className="nv-space-photo">
            {cover ? <img src={mediaSrc(cover.thumb_url || cover.url)} alt={space.name} /> : <div className="nv-placeholder">Photo principale manquante</div>}
          </div>
          <div className="nv-card-body">
            <h3 className="nv-card-title">{space.name}</h3>
            <p className="nv-card-meta">
              {space.space_type_label || SPACE_TYPES[space.space_type]}
              {space.capacity_max ? ` · jusqu’à ${space.capacity_max} invités` : ""}
            </p>
            <p className="nv-card-meta">{[loc.district, loc.city].filter(Boolean).join(", ") || "Adresse à préciser"}</p>
            <p className="nv-card-price">{space.price_from ? spacePriceLabel(space.price_from) : "Aucune formule active"}</p>
          </div>
        </div>
        <div className="nv-kv">
          <div>
            <span>Statut</span>
            <strong>{PUBLISH_LABEL[space.publish_status]?.[0] || space.publish_status}</strong>
          </div>
          <div>
            <span>Photos</span>
            <strong>{space.photo_count} / 12</strong>
          </div>
          <div>
            <span>Vidéo</span>
            <strong>{space.has_video ? "Oui" : "Non"}</strong>
          </div>
          <div>
            <span>Formules actives</span>
            <strong>{space.active_packages}</strong>
          </div>
          <div>
            <span>Adresse</span>
            <strong>{loc.address || "Adresse à préciser"}</strong>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── Formules ─────────────────────────── */

export function packagePrice(p: any) {
  if (p.pricing_model === "quote" || p.amount === null || p.amount === undefined) return "Sur devis";
  return `${fcfa(p.amount)} · ${p.pricing_label}`;
}

export function PackagesTab({
  spaces,
  reload,
  notify,
  spaceId,
  setSpaceId,
  compact,
}: {
  spaces: any[];
  reload: () => Promise<any>;
  notify: Notify;
  spaceId: number | null;
  setSpaceId?: (id: number) => void;
  compact?: boolean;
}) {
  const usable = spaces.filter((s) => s.publish_status !== "archived");
  const current = usable.find((s) => s.id === spaceId) || usable[0];
  const [editing, setEditing] = useState<any | "new" | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  if (!usable.length) {
    return (
      <div className="nv-empty">
        <p>Ajoutez d’abord une salle : chaque formule appartient à une salle précise.</p>
      </div>
    );
  }

  return (
    <div>
      {!compact && (
        <div className="nv-between" style={{ marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
          <h2 style={{ margin: 0 }}>Formules</h2>
          <button type="button" className="nv-btn nv-btn-gold" onClick={() => setEditing("new")}>
            + Créer une formule
          </button>
        </div>
      )}
      {usable.length > 1 && setSpaceId && (
        <div className="nv-tabs" role="tablist" aria-label="Salle">
          {usable.map((s) => (
            <button key={s.id} type="button" role="tab" aria-selected={s.id === current.id} className={s.id === current.id ? "is-active" : ""} onClick={() => setSpaceId(s.id)}>
              {s.name}
            </button>
          ))}
        </div>
      )}
      {!current.packages?.length ? (
        <div className="nv-empty">
          <p>Aucune formule pour « {current.name} ». Une formule active avec prix (ou « sur devis ») et durée est nécessaire pour publier la salle.</p>
        </div>
      ) : (
        <div className="nv-table-wrap">
          <table className="nv-table nv-table-cards">
            <thead>
              <tr>
                <th>Formule</th>
                <th>Tarif</th>
                <th>Durée</th>
                <th>État</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {current.packages.map((p: any) => (
                <tr key={p.id}>
                  <td data-label="Formule">
                    <strong>{p.name}</strong>
                    {p.capacity_label && <div className="nv-muted" style={{ fontSize: 13 }}>{p.capacity_label}</div>}
                  </td>
                  <td data-label="Tarif">{packagePrice(p)}</td>
                  <td data-label="Durée">{p.duration_label || "—"}</td>
                  <td data-label="État">
                    {p.is_currently_active ? <span className="nv-badge nv-badge-success">Active</span> : <span className="nv-badge nv-badge-muted">{p.is_active ? "Hors période de validité" : "Inactive"}</span>}
                  </td>
                  <td data-label="Actions">
                    <div className="nv-flex" style={{ gap: 6, flexWrap: "wrap" }}>
                      <button type="button" className="nv-btn nv-btn-violet nv-btn-sm" onClick={() => setEditing(p)}>
                        Modifier
                      </button>
                      <button
                        type="button"
                        className="nv-btn nv-btn-danger nv-btn-sm"
                        disabled={busy === p.id}
                        onClick={async () => {
                          if (!window.confirm(`Supprimer la formule « ${p.name} » ? Si elle a déjà servi dans une demande, elle sera seulement désactivée.`)) return;
                          setBusy(p.id);
                          try {
                            const r = await myVenueApi.deletePackage(p.id);
                            notify(true, r.data?.message || "Formule supprimée");
                            await reload();
                          } catch (e) {
                            notify(false, apiError(e));
                          } finally {
                            setBusy(null);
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
      {compact && (
        <button type="button" className="nv-btn nv-btn-gold" style={{ marginTop: 12 }} onClick={() => setEditing("new")}>
          + Ajouter une formule
        </button>
      )}
      {editing && (
        <Modal title={editing === "new" ? `Nouvelle formule — ${current.name}` : `Modifier « ${editing.name} »`} onClose={() => setEditing(null)} wide>
          <PackageEditor
            spaceId={current.id}
            pkg={editing === "new" ? null : editing}
            onDone={async (msg) => {
              notify(true, msg);
              setEditing(null);
              await reload();
            }}
          />
        </Modal>
      )}
    </div>
  );
}

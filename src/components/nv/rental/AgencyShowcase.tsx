"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import useSWR from "swr";
import useSWRInfinite from "swr/infinite";
import { mediaSrc, rentalApi, whatsappLink } from "@/lib/marketplace";
import Gallery from "../Gallery";
import { AddedToast, CartFab, PackCard, ProductCard, useCart } from "./shared";

const SECTION_TITLES: Record<string, string> = {
  presentation: "Accueil",
  categories: "Catégories",
  catalogue: "Catalogue",
  packs: "Packs",
  realisations: "Réalisations",
  informations: "Informations",
  contact: "Contact",
};

/** Vitrine publique d'une agence de location : mini-site cohérent avec NOLVA. */
export default function AgencyShowcase({ slug, preview }: { slug: string; preview?: any }) {
  const router = useRouter();
  const { data, error, isLoading } = useSWR(preview ? null : ["nv-agency", slug], () => rentalApi.agency(slug).then((r) => r.data), { revalidateOnFocus: false });
  const d = preview || data;
  const { count } = useCart(slug);
  const [added, setAdded] = useState<string | null>(null);
  const [cat, setCat] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [sort, setSort] = useState("");

  useEffect(() => {
    if (data?.redirect) router.replace(`/prestataires/location/${data.redirect}`);
  }, [data, router]);

  const params = useMemo(() => ({ category: cat || undefined, search: term || undefined, sort: sort || undefined, limit: 12 }), [cat, term, sort]);
  const catalogue = useSWRInfinite(
    (i) => (d?.agency && !preview ? ["nv-agency-products", slug, JSON.stringify(params), i + 1] : null),
    ([, , , page]) => rentalApi.products(slug, { ...params, page }).then((r) => r.data),
    { revalidateFirstPage: false }
  );

  if (isLoading || data?.redirect) return <div className="nv-spinner" role="status" aria-label="Chargement" />;
  const a = d?.agency;
  if (error || !a) {
    return (
      <main className="nv-scope nv-container nv-section">
        <div className="nv-empty">
          <p>Cette agence est introuvable ou n’est plus publiée.</p>
          <Link href="/prestataires/location" className="nv-btn nv-btn-violet">
            Voir les agences de location
          </Link>
        </div>
      </main>
    );
  }

  const products = preview ? d.featured || [] : (catalogue.data || []).flatMap((p: any) => p?.data || []);
  const total = preview ? products.length : catalogue.data?.[0]?.meta?.total ?? null;
  const hasMore = total !== null && products.length < total;
  const categories: any[] = d.categories || [];
  const packs: any[] = d.packs || [];
  const gallery: any[] = a.gallery || [];
  const hasInfo = a.address || a.delivery_zones?.length || a.contact_hours || a.delivery_info || a.rental_terms || a.faq?.length;
  const filled: Record<string, boolean> = {
    presentation: Boolean(a.description || a.highlights?.length),
    categories: categories.length > 0,
    catalogue: true,
    packs: packs.length > 0,
    realisations: gallery.length > 0,
    informations: Boolean(hasInfo),
    contact: true,
  };
  const order: string[] = (a.sections || []).filter((s: any) => s.visible !== false && filled[s.key]).map((s: any) => s.key);
  for (const k of ["catalogue", "contact"]) if (!order.includes(k)) order.push(k);
  const wa = whatsappLink(a.whatsapp || a.phone, `Bonjour, je souhaite un devis de location de matériel auprès de ${a.name}, vu sur NOLVA.`);
  const requestHref = `/prestataires/location/${slug}/demande`;
  const onAdded = (n: string) => setAdded(n);
  const socials = Object.entries(a.socials || {}).filter(([, v]) => typeof v === "string" && /^https?:\/\//.test(v as string));

  const blocks: Record<string, ReactNode> = {
    presentation: (
      <section key="presentation" id="presentation" className="nv-block" aria-labelledby="a-pres">
        <h2 id="a-pres">Présentation</h2>
        {a.description && <p className="nv-pre">{a.description}</p>}
        {a.highlights?.length > 0 && (
          <ul className="nv-list">
            {a.highlights.map((h: string) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        )}
      </section>
    ),
    categories: (
      <section key="categories" id="categories" style={{ marginBottom: 18 }} aria-labelledby="a-cats">
        <h2 id="a-cats" style={{ fontSize: 20, fontWeight: 800 }}>
          Catégories
        </h2>
        <div className="nv-cat-shortcuts">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              className={cat === c.id ? "is-active" : undefined}
              onClick={() => {
                setCat(cat === c.id ? null : c.id);
                document.getElementById("catalogue")?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              {c.label} <span className="nv-muted">({c.count})</span>
            </button>
          ))}
        </div>
      </section>
    ),
    catalogue: (
      <section key="catalogue" id="catalogue" className="nv-block" aria-labelledby="a-cat">
        <div className="nv-between" style={{ marginBottom: 12 }}>
          <h2 id="a-cat" style={{ margin: 0 }}>
            Catalogue{total !== null ? ` (${total})` : ""}
          </h2>
        </div>
        {!preview && (
          <div className="nv-toolbar">
            <form
              style={{ display: "flex", gap: 8, flex: "1 1 260px" }}
              onSubmit={(e) => {
                e.preventDefault();
                setTerm(search.trim());
              }}
              role="search"
            >
              <label className="nv-sr-only" htmlFor="a-search">Rechercher un article</label>
              <input id="a-search" className="nv-input" type="search" placeholder="Rechercher un article" value={search} onChange={(e) => setSearch(e.target.value)} style={{ minHeight: 42 }} />
              <button type="submit" className="nv-btn nv-accent-btn nv-btn-sm">
                OK
              </button>
            </form>
            <label className="nv-sr-only" htmlFor="a-catsel">Catégorie</label>
            <select id="a-catsel" className="nv-select" value={cat ?? ""} onChange={(e) => setCat(e.target.value ? Number(e.target.value) : null)}>
              <option value="">Toutes les catégories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <label className="nv-sr-only" htmlFor="a-sort">Trier</label>
            <select id="a-sort" className="nv-select" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="">Plus récents</option>
              <option value="price_asc">Prix croissant</option>
              <option value="price_desc">Prix décroissant</option>
              <option value="name">Nom (A-Z)</option>
            </select>
          </div>
        )}
        {!preview && catalogue.isLoading ? (
          <div className="nv-spinner" role="status" aria-label="Chargement" />
        ) : products.length === 0 ? (
          <div className="nv-empty">
            <p>Aucun article ne correspond.</p>
            {(cat || term) && (
              <button type="button" className="nv-btn nv-btn-outline" onClick={() => { setCat(null); setTerm(""); setSearch(""); }}>
                Réinitialiser
              </button>
            )}
          </div>
        ) : (
          <div className="nv-grid nv-grid-3">
            {products.map((p: any) => (
              <ProductCard key={p.id} slug={slug} product={p} agencyName={a.name} onAdded={onAdded} />
            ))}
          </div>
        )}
        {hasMore && !preview && (
          <div className="nv-more">
            <button type="button" className="nv-btn nv-btn-outline" disabled={catalogue.isValidating} onClick={() => catalogue.setSize(catalogue.size + 1)}>
              {catalogue.isValidating ? "Chargement…" : "Afficher plus d’articles"}
            </button>
          </div>
        )}
      </section>
    ),
    packs: (
      <section key="packs" id="packs" className="nv-block" aria-labelledby="a-packs">
        <h2 id="a-packs">Packs</h2>
        <div className="nv-grid nv-grid-3">
          {packs.map((p) => (
            <PackCard key={p.id} slug={slug} pack={p} agencyName={a.name} onAdded={onAdded} />
          ))}
        </div>
      </section>
    ),
    realisations: (
      <section key="realisations" id="realisations" className="nv-block" aria-labelledby="a-real">
        <h2 id="a-real">Réalisations</h2>
        <Gallery media={gallery} title={`Réalisations de ${a.name}`} />
      </section>
    ),
    informations: (
      <section key="informations" id="informations" className="nv-block" aria-labelledby="a-info">
        <h2 id="a-info">Informations</h2>
        <div className="nv-kv" style={{ marginBottom: 12 }}>
          {a.address && (
            <div>
              <span>Adresse</span>
              <strong>{a.address}</strong>
            </div>
          )}
          {a.delivery_zones?.length > 0 && (
            <div>
              <span>Zones de livraison</span>
              <strong>{a.delivery_zones.join(", ")}</strong>
            </div>
          )}
          {a.contact_hours && (
            <div>
              <span>Horaires</span>
              <strong>{a.contact_hours}</strong>
            </div>
          )}
        </div>
        {a.maps_url && /^https?:\/\//.test(a.maps_url) && (
          <a href={a.maps_url} target="_blank" rel="noopener noreferrer" className="nv-btn nv-btn-outline nv-btn-sm" style={{ marginBottom: 12 }}>
            Itinéraire
          </a>
        )}
        {a.delivery_info && (
          <>
            <h3 id="livraison">Livraison et frais</h3>
            <p className="nv-pre">{a.delivery_info}</p>
          </>
        )}
        {a.rental_terms && (
          <>
            <h3>Modalités de location</h3>
            <p className="nv-pre">{a.rental_terms}</p>
          </>
        )}
        {a.faq?.length > 0 && (
          <div className="nv-faq">
            <h3>Questions fréquentes</h3>
            {a.faq.map((f: any, i: number) => (
              <details key={i}>
                <summary>{f.q || f.question}</summary>
                <p className="nv-pre" style={{ margin: "6px 0 0" }}>
                  {f.a || f.answer}
                </p>
              </details>
            ))}
          </div>
        )}
      </section>
    ),
    contact: (
      <section key="contact" id="contact" className="nv-block" aria-labelledby="a-contact">
        <h2 id="a-contact">Contact</h2>
        <div className="nv-flex">
          <Link href={requestHref} className="nv-btn nv-btn-gold">
            Demander un devis
          </Link>
          {a.phone && (
            <a href={`tel:${a.phone}`} className="nv-btn nv-btn-outline">
              Appeler {a.phone}
            </a>
          )}
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="nv-btn nv-whatsapp">
              Contacter l’agence sur WhatsApp
            </a>
          )}
        </div>
        {socials.length > 0 && (
          <p style={{ marginTop: 12 }}>
            {socials.map(([k, v]) => (
              <a key={k} href={v as string} target="_blank" rel="noopener noreferrer nofollow" className="nv-link" style={{ marginRight: 14, textTransform: "capitalize" }}>
                {k}
              </a>
            ))}
          </p>
        )}
      </section>
    ),
  };

  return (
    <main className="nv-scope" style={{ background: "var(--nv-lavender)", ["--nv-accent" as any]: a.accent_color || "#27143F" }}>
      <div className="nv-showcase-cover">
        {a.cover?.url ? <img src={mediaSrc(a.cover.url)} alt={`Couverture : ${a.name}`} /> : null}
        <div className="nv-container nv-showcase-id">
          <div className="nv-showcase-logo">{a.logo?.url ? <img src={mediaSrc(a.logo.url)} alt={`Logo ${a.name}`} /> : a.name.charAt(0)}</div>
          <div style={{ minWidth: 0 }}>
            <h1>{a.name}</h1>
            <p>{[[a.district, a.city].filter(Boolean).join(", "), (a.specialty_labels || []).slice(0, 3).join(" · ")].filter(Boolean).join(" — ")}</p>
          </div>
          <Link href={requestHref} className="nv-btn nv-btn-gold nv-hide-mobile">
            Demander un devis
          </Link>
        </div>
      </div>
      <div className="nv-subnav">
        <div className="nv-container">
          <nav aria-label={`Menu de ${a.name}`}>
            {order.map((k) => (
              <a key={k} href={`#${k}`}>
                {SECTION_TITLES[k]}
              </a>
            ))}
            {a.delivery_info && <a href="#livraison">Livraison</a>}
          </nav>
        </div>
      </div>
      <div className="nv-container nv-has-sticky" style={{ paddingTop: 20, paddingBottom: 56 }}>
        {a.short_description && (
          <section className="nv-block" aria-label="En bref">
            <p className="nv-pre" style={{ fontSize: 16 }}>{a.short_description}</p>
            <div className="nv-flex">
              {a.delivery_available && <span className="nv-badge">Livraison possible</span>}
              {a.installation_available && <span className="nv-badge">Montage / installation</span>}
            </div>
          </section>
        )}
        {order.map((k) => blocks[k])}
        <p className="nv-muted" style={{ fontSize: 12 }}>
          Les disponibilités et montants sont confirmés par l’agence dans son devis.
        </p>
      </div>
      {!preview && (
        <>
          <CartFab slug={slug} count={count} />
          <div className="nv-mobile-quick">
            <a href="#catalogue" className="nv-btn nv-btn-outline">
              Catalogue
            </a>
            <Link href={requestHref} className="nv-btn nv-btn-gold">
              Demander un devis{count ? ` (${count})` : ""}
            </Link>
          </div>
          <AddedToast name={added} slug={slug} onClose={() => setAdded(null)} />
        </>
      )}
    </main>
  );
}

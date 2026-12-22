"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { RootState } from "@/store";
import { logout } from "@/store/reducers/authSlice";
import NotificationBell from "@/components/notifications/NotificationBell";

export type NavItem = { key: string; label: string; icon: string; badge?: number; href?: string };
export type NavGroup = { title?: string; items: NavItem[] };

/* ─────────────── Espaces accessibles selon le compte ─────────────── */
type Space = { key: string; label: string; hint: string; icon: string; href: string };
const SPACES: Record<string, Space> = {
  admin: { key: "admin", label: "Administration", hint: "Piloter la plateforme", icon: "fi-rr-shield-check", href: "/admin" },
  provider: { key: "provider", label: "Espace prestataire", hint: "Demandes, réservations, revenus", icon: "fi-rr-briefcase", href: "/vendor-dashboard" },
  client: { key: "client", label: "Espace client", hint: "Billets, réservations, demandes", icon: "fi-rr-ticket", href: "/user-dashboard" },
  organizer: { key: "organizer", label: "Espace organisateur", hint: "Événements, ventes et audience", icon: "fi-rr-chart-line-up", href: "/espace-organisateur" },
  venue: { key: "venue", label: "Gestion de salles", hint: "Salles, agenda, demandes", icon: "fi-rr-building", href: "/espace-salles" },
  rental: { key: "rental", label: "Location de matériel", hint: "Catalogue, stocks, devis", icon: "fi-rr-box-alt", href: "/espace-location" },
};
const spacesOf = (role?: string) =>
  (role === "admin"
    ? ["admin", "client", "organizer"]
    : role === "provider"
      ? ["provider", "client", "organizer", "venue", "rental"]
      : ["client", "organizer", "venue", "rental"]
  ).map((k) => SPACES[k]);

/* ─────────────── Menus client et prestataire (partagés avec les pages du compte) ─────────────── */
export const clientNav = (pendingBookings = 0): NavGroup[] => [
  {
    title: "Mon espace",
    items: [
      { key: "overview", label: "Tableau de bord", icon: "fi-rr-apps" },
      { key: "tickets", label: "Mes billets", icon: "fi-rr-ticket" },
      { key: "reservations", label: "Réservations", icon: "fi-rr-calendar-check", badge: pendingBookings },
      { key: "quotes", label: "Demandes de devis", icon: "fi-rr-inbox" },
      { key: "requests", label: "Salles et matériel", icon: "fi-rr-building", href: "/mes-demandes" },
    ],
  },
  {
    title: "Organisateur",
    items: [
      { key: "organizer", label: "Ventes et audience", icon: "fi-rr-chart-line-up", href: "/espace-organisateur" },
      { key: "events", label: "Mes événements", icon: "fi-rr-calendar", href: "/espace-organisateur?tab=events" },
    ],
  },
  { title: "Professionnel", items: [{ key: "become", label: "Passer en compte prestataire", icon: "fi-rr-briefcase", href: "/devenir-prestataire" }] },
  ACCOUNT,
];
const ACCOUNT: NavGroup = {
  title: "Compte",
  items: [
    { key: "site", label: "Mon site vitrine", icon: "fi-rr-globe", href: "/mon-site" },
    { key: "notifications", label: "Notifications", icon: "fi-rr-bell", href: "/notifications" },
    { key: "account", label: "Mon profil", icon: "fi-rr-user", href: "/user-profile" },
  ],
};
/** Menu dédié à l'espace organisateur (événements, ventes et audience). */
export const organizerNav = (): NavGroup[] => [
  {
    title: "Organisateur",
    items: [
      { key: "organizer", label: "Ventes et audience", icon: "fi-rr-chart-line-up" },
      { key: "events", label: "Mes événements", icon: "fi-rr-calendar" },
    ],
  },
  {
    title: "Mes achats",
    items: [
      { key: "tickets", label: "Mes billets", icon: "fi-rr-ticket", href: "/user-dashboard?tab=tickets" },
      { key: "reservations", label: "Mes réservations", icon: "fi-rr-calendar-check", href: "/user-dashboard?tab=reservations" },
    ],
  },
  ACCOUNT,
];
export const providerNav = (todo = 0): NavGroup[] => [
  {
    title: "Activité",
    items: [
      { key: "overview", label: "Tableau de bord", icon: "fi-rr-apps" },
      { key: "quotes", label: "Demandes de devis", icon: "fi-rr-inbox", badge: todo },
      { key: "bookings", label: "Réservations", icon: "fi-rr-calendar-check" },
      { key: "income", label: "Revenus", icon: "fi-rr-coins" },
    ],
  },
  { title: "Vitrine", items: [{ key: "profile", label: "Fiche et offres", icon: "fi-rr-id-badge" }] },
  ACCOUNT,
];

/* ─────────────── Fermeture au clic extérieur ou à Échap ─────────────── */
export function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const fn = useRef(close);
  fn.current = close;
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && fn.current();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && fn.current();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return ref;
}

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

type Props = {
  /** Espace affiché : admin, provider, client, organizer, venue ou rental */
  spaceKey: string;
  name?: string;
  avatar?: string | null;
  nav: NavGroup[];
  active: string;
  onSelect?: (key: string) => void;
  title: string;
  sub?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
};

/** Structure de l'application de gestion : menu fixe, barre d'outils et zone de travail plein écran. */
export function DashShell({ spaceKey, name, avatar, nav: navIn, active, onSelect, title, sub, actions, children }: Props) {
  const user: any = useSelector((s: RootState) => s.auth.user);
  // « Passer en compte prestataire » : uniquement pour un compte client
  const nav = navIn
    .map((g) => ({ ...g, items: g.items.filter((i) => i.key !== "become" || user?.role === "user") }))
    .filter((g) => g.items.length);
  const dispatch = useDispatch();
  const router = useRouter();
  const space = SPACES[spaceKey] || SPACES.client;
  const spaces = spacesOf(user?.role);
  const person = `${user?.firstName || ""} ${user?.lastName || ""}`.trim() || "Mon compte";
  const label = name || person;
  const photo = avatar ?? user?.avatar;

  const [open, setOpen] = useState(false);
  const [mini, setMini] = useState(false);
  const [menu, setMenu] = useState<"" | "space" | "account" | "search">("");
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const spaceRef = useDismiss(menu === "space", () => setMenu(""));
  const accountRef = useDismiss(menu === "account", () => setMenu(""));
  const searchRef = useDismiss(menu === "search", () => setMenu(""));
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      setMini(localStorage.getItem("dk_mini") === "1");
    } catch {}
  }, []);
  const toggleMini = () => {
    setMini((m) => {
      try {
        localStorage.setItem("dk_mini", m ? "0" : "1");
      } catch {}
      return !m;
    });
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      } else if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const hrefOf = (i: NavItem) => i.href || (i.key === "overview" ? space.href : `${space.href}?tab=${i.key}`);
  const choose = (i: NavItem) => {
    setMenu("");
    setOpen(false);
    setQuery("");
    if (i.href || !onSelect) router.push(hrefOf(i));
    else onSelect(i.key);
  };

  const results = useMemo(() => {
    const all: (NavItem & { group: string })[] = [
      ...nav.flatMap((g) => g.items.map((i) => ({ ...i, group: space.label }))),
      ...spaces.filter((s) => s.key !== space.key).map((s) => ({ key: s.key, label: s.label, icon: s.icon, href: s.href, group: "Changer d’espace" })),
      { key: "site", label: "Voir le site public", icon: "fi-rr-world", href: "/", group: "Site" },
    ];
    const q = plain(query.trim());
    return q ? all.filter((i) => plain(i.label).includes(q)) : all;
  }, [nav, query, space, spaces]);

  const pending = nav.reduce((n, g) => n + g.items.reduce((m, i) => m + (i.badge || 0), 0), 0);
  const face = photo ? <img src={photo} alt="" /> : <span aria-hidden="true">{label.charAt(0).toUpperCase()}</span>;

  return (
    <div className={`dk nv-scope${open ? " is-open" : ""}${mini ? " is-mini" : ""}`}>
      <button type="button" className="dk-veil" aria-label="Fermer le menu" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)} />
      <aside className="dk-side">
        <Link href={space.href} className="dk-logo" aria-label="NOLVA, tableau de bord">
          <img src="/assets/img/logo/nolva-logo.png" alt="NOLVA" />
          <b aria-hidden="true">N</b>
        </Link>
        <div className="dk-space" ref={spaceRef}>
          <button type="button" aria-haspopup="menu" aria-expanded={menu === "space"} onClick={() => setMenu(menu === "space" ? "" : "space")} title={space.label}>
            <i className={`fi ${space.icon}`} aria-hidden="true" />
            <span>
              <strong>{space.label}</strong>
              <small>{label}</small>
            </span>
            <i className="fi fi-rr-angle-small-down" aria-hidden="true" />
          </button>
          {menu === "space" && (
            <div className="dk-pop" role="menu">
              <p>Changer d’espace</p>
              {spaces.map((s) => (
                <Link key={s.key} href={s.href} role="menuitem" aria-current={s.key === space.key ? "true" : undefined} onClick={() => setMenu("")}>
                  <i className={`fi ${s.icon}`} aria-hidden="true" />
                  <span>
                    {s.label}
                    <small>{s.hint}</small>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
        <nav aria-label={`Menu ${space.label}`}>
          {nav.map((g, gi) => (
            <div key={g.title || gi}>
              {g.title && <p>{g.title}</p>}
              {g.items.map((i) => {
                const inner = (
                  <>
                    <i className={`fi ${i.icon}`} aria-hidden="true" />
                    <span>{i.label}</span>
                    {!!i.badge && <b>{i.badge > 99 ? "99+" : i.badge}</b>}
                  </>
                );
                const props = { className: active === i.key ? "is-active" : undefined, "aria-current": active === i.key ? ("page" as const) : undefined, title: mini ? i.label : undefined };
                return i.href || !onSelect ? (
                  <Link key={i.key} href={hrefOf(i)} {...props}>
                    {inner}
                  </Link>
                ) : (
                  <button key={i.key} type="button" {...props} onClick={() => choose(i)}>
                    {inner}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="dk-side-foot">
          <Link href="/" title="Voir le site">
            <i className="fi fi-rr-world" aria-hidden="true" />
            <span>Voir le site</span>
          </Link>
          <button type="button" className="dk-mini-btn" onClick={toggleMini} aria-pressed={mini} title={mini ? "Agrandir le menu" : "Réduire le menu"}>
            <i className={`fi ${mini ? "fi-rr-angle-double-right" : "fi-rr-angle-double-left"}`} aria-hidden="true" />
            <span>Réduire le menu</span>
          </button>
        </div>
      </aside>

      <div className="dk-body">
        <header className="dk-top">
          <button type="button" className="dk-burger" aria-label="Ouvrir le menu" aria-expanded={open} onClick={() => setOpen(true)}>
            <i className="fi fi-rr-menu-burger" aria-hidden="true" />
            {pending > 0 && <b>{pending}</b>}
          </button>
          <p className="dk-crumb">
            <span>{space.label}</span>
            <i className="fi fi-rr-angle-small-right" aria-hidden="true" />
            <strong>{nav.flatMap((g) => g.items).find((i) => i.key === active)?.label || title}</strong>
          </p>
          <div className="dk-search" ref={searchRef} role="search">
            <i className="fi fi-rr-search" aria-hidden="true" />
            <input
              ref={input}
              value={query}
              placeholder="Aller à…"
              aria-label="Aller à un écran"
              role="combobox"
              aria-expanded={menu === "search"}
              aria-controls="dk-search-list"
              aria-activedescendant={menu === "search" && results[cursor] ? `dk-go-${cursor}` : undefined}
              onFocus={() => setMenu("search")}
              onChange={(e) => {
                setQuery(e.target.value);
                setCursor(0);
                setMenu("search");
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  setCursor((c) => (c + (e.key === "ArrowDown" ? 1 : results.length - 1)) % Math.max(1, results.length));
                } else if (e.key === "Enter" && results[cursor]) {
                  choose(results[cursor]);
                  input.current?.blur();
                }
              }}
            />
            <kbd>Ctrl K</kbd>
            {menu === "search" && (
              <div className="dk-pop" id="dk-search-list" role="listbox" aria-label="Écrans">
                {results.length ? (
                  results.map((r, i) => (
                    <button key={`${r.group}-${r.key}`} id={`dk-go-${i}`} type="button" role="option" aria-selected={i === cursor} tabIndex={-1} onMouseEnter={() => setCursor(i)} onClick={() => choose(r)}>
                      <i className={`fi ${r.icon}`} aria-hidden="true" />
                      <span>{r.label}</span>
                      <small>{r.group}</small>
                    </button>
                  ))
                ) : (
                  <p>Aucun écran ne correspond.</p>
                )}
              </div>
            )}
          </div>
          <NotificationBell />
          <div className="dk-me" ref={accountRef}>
            <button type="button" aria-haspopup="menu" aria-expanded={menu === "account"} onClick={() => setMenu(menu === "account" ? "" : "account")} aria-label="Mon compte">
              {face}
              <span>{person}</span>
              <i className="fi fi-rr-angle-small-down" aria-hidden="true" />
            </button>
            {menu === "account" && (
              <div className="dk-pop" role="menu">
                <p>{user?.email}</p>
                <Link href="/user-profile" role="menuitem" onClick={() => setMenu("")}>
                  <i className="fi fi-rr-user" aria-hidden="true" /> Mon profil
                </Link>
                <Link href="/notifications" role="menuitem" onClick={() => setMenu("")}>
                  <i className="fi fi-rr-bell" aria-hidden="true" /> Notifications
                </Link>
                <Link href="/" role="menuitem">
                  <i className="fi fi-rr-world" aria-hidden="true" /> Voir le site
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    dispatch(logout());
                    router.push("/login");
                  }}
                >
                  <i className="fi fi-rr-sign-out-alt" aria-hidden="true" /> Déconnexion
                </button>
              </div>
            )}
          </div>
        </header>
        <main className="dk-main">
          <div className="dk-head">
            <div className="dk-head-text">
              <h1>{title}</h1>
              {sub && <p>{sub}</p>}
            </div>
            {actions && <div className="dk-head-actions">{actions}</div>}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

/** Pages du compte (profil, notifications, demandes, suivi d'un devis) dans la même application. */
export function AccountShell({ active, title, sub, children }: { active: string; title: string; sub?: string; children: ReactNode }) {
  const role = useSelector((s: RootState) => (s.auth.user as any)?.role);
  const admin: NavGroup[] = [{ title: "Pilotage", items: [{ key: "overview", label: "Tableau de bord", icon: "fi-rr-apps" }] }, ACCOUNT];
  return (
    <DashShell spaceKey={role === "admin" ? "admin" : role === "provider" ? "provider" : "client"} nav={role === "admin" ? admin : role === "provider" ? providerNav() : clientNav()} active={active} title={title} sub={sub}>
      {children}
    </DashShell>
  );
}

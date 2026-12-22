"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/store";
import { initFromStorage, logout } from "@/store/reducers/authSlice";
import { accountDisplayName } from "@/lib/accountDisplay";
import { roleHome, roleHomeLabel } from "@/lib/roleHome";
import NotificationBell from "@/components/notifications/NotificationBell";
import BottomNavMobile from "@/components/model/BottomNavMobile";

const NAV = [
  { href: "/evenements", label: "Événements", match: ["/evenements", "/billets"] },
  { href: "/salles", label: "Salles", match: ["/salles", "/lieux", "/etablissements"] },
  { href: "/prestataires", label: "Prestataires", match: ["/prestataires"] },
];

/**
 * En-tête de la refonte : Logo | Événements, Salles, Prestataires | accès compte.
 * Sur mobile : logo + icône de compte, la navigation est dans la barre du bas.
 * Pas de recherche dans l'en-tête : elle se trouve dans le bandeau d'accueil.
 */
export default function NvHeader() {
  const dispatch = useDispatch();
  const router = useRouter();
  const pathname = usePathname() || "/";
  const isAuthenticated = useSelector((s: RootState) => s.auth.isAuthenticated);
  const user: any = useSelector((s: RootState) => s.auth.user);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dispatch(initFromStorage());
  }, [dispatch]);

  useEffect(() => {
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!accountOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setAccountOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [accountOpen]);

  const displayName = accountDisplayName(user);
  const initial = (displayName || "N").trim().charAt(0).toUpperCase();
  const role = user?.role;
  const homeHref = roleHome(role);
  const plainUser = !role || role === "user";

  const handleLogout = () => {
    setAccountOpen(false);
    dispatch(logout());
    router.push("/");
  };

  const isActive = (match: string[]) => match.some((m) => pathname === m || pathname.startsWith(m + "/"));

  return (
    <>
      <div className="nv-header nv-scope">
        <div className="nv-container nv-header-inner">
          <Link href="/" className="nv-header-logo" aria-label="NOLVA — Accueil">
            <img src="/assets/img/logo/nolva-logo.png" alt="NOLVA" />
          </Link>

          <nav className="nv-header-nav" aria-label="Navigation principale">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={isActive(item.match) ? "is-active" : undefined}
                aria-current={isActive(item.match) ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="nv-header-actions">
            {isAuthenticated ? (
              <>
                <Link href={homeHref} className="nv-btn nv-btn-outline nv-hide-mobile">
                  Mon espace
                </Link>
                <NotificationBell />
                <div className="nv-account" ref={accountRef}>
                  <button
                    type="button"
                    className="nv-account-btn"
                    aria-haspopup="menu"
                    aria-expanded={accountOpen}
                    onClick={() => setAccountOpen((v) => !v)}
                  >
                    <span className="nv-account-avatar" aria-hidden="true">
                      {initial}
                    </span>
                    <span className="nv-account-name">Mon compte</span>
                    <span className="nv-sr-only">Ouvrir le menu du compte</span>
                  </button>
                  {accountOpen && (
                    <div className="nv-account-menu" role="menu">
                      <div className="nv-account-head">
                        <strong>{displayName}</strong>
                        {user?.email || user?.phone || ""}
                      </div>
                      <Link href={homeHref} role="menuitem">
                        <i className={`fi ${role === "admin" ? "fi-rr-settings" : "fi-rr-apps"}`} aria-hidden="true" /> {roleHomeLabel(role)}
                      </Link>
                      {!plainUser && (
                        <Link href="/user-dashboard" role="menuitem">
                          <i className="fi fi-rr-ticket" aria-hidden="true" /> Espace client
                        </Link>
                      )}
                      <Link href="/espace-organisateur" role="menuitem">
                        <i className="fi fi-rr-chart-line-up" aria-hidden="true" /> Espace organisateur
                      </Link>
                      {!plainUser && (
                        <>
                          <Link href="/user-dashboard?tab=tickets" role="menuitem">
                            <i className="fi fi-rr-ticket" aria-hidden="true" /> Mes billets
                          </Link>
                          <Link href="/user-dashboard?tab=reservations" role="menuitem">
                            <i className="fi fi-rr-calendar" aria-hidden="true" /> Mes réservations
                          </Link>
                        </>
                      )}
                      <Link href="/mes-demandes" role="menuitem">
                        <i className="fi fi-rr-inbox" aria-hidden="true" /> Mes demandes
                      </Link>
                      <Link href="/user-profile" role="menuitem">
                        <i className="fi fi-rr-user" aria-hidden="true" /> Mon profil
                      </Link>
                      <Link href="/mon-site" role="menuitem">
                        <i className="fi fi-rr-globe" aria-hidden="true" /> Mon site vitrine
                      </Link>
                      {role === "user" && (
                        <Link href="/devenir-prestataire" role="menuitem" className="nv-account-cta">
                          <i className="fi fi-rr-briefcase" aria-hidden="true" /> Passer en compte prestataire
                        </Link>
                      )}
                      <hr />
                      <Link href="/espace-salles" role="menuitem">
                        <i className="fi fi-rr-building" aria-hidden="true" /> Gérer mes salles
                      </Link>
                      <Link href="/espace-location" role="menuitem">
                        <i className="fi fi-rr-box-alt" aria-hidden="true" /> Mon agence de location
                      </Link>
                      <hr />
                      <button type="button" role="menuitem" onClick={handleLogout}>
                        <i className="fi fi-rr-sign-out-alt" aria-hidden="true" /> Déconnexion
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link href="/login" className="nv-header-login nv-hide-mobile">
                  Se connecter
                </Link>
                <Link href="/register" className="nv-btn nv-btn-outline nv-hide-mobile">
                  Créer mon compte
                </Link>
                <Link href="/login" className="nv-login-icon" aria-label="Se connecter" title="Se connecter">
                  <i className="fi fi-rr-user" aria-hidden="true" />
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
      <BottomNavMobile />
    </>
  );
}

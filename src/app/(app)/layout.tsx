"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { RootState } from "@/store";
import { initFromStorage } from "@/store/reducers/authSlice";
import { useRequireAuth } from "@/components/nv/useRequireAuth";
import VisitTracker from "@/components/dashkit/VisitTracker";
import Toastify from "@/components/toast-popup/Toastify";
import "@/styles/nolva-marketplace.css";
import "@/styles/nolva-dashboard.css";

/** Application de gestion NOLVA : indépendante du site public. */
export default function AppLayout({ children }: { children: ReactNode }) {
  const ready = useRequireAuth();
  const dispatch = useDispatch();
  const signedIn = useSelector((s: RootState) => s.auth.isAuthenticated);
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    dispatch(initFromStorage());
    setChecked(true);
    document.body.classList.add("dk-app");
    return () => document.body.classList.remove("dk-app");
  }, [dispatch]);
  return (
    <>
      {/* Styles des écrans de gestion existants */}
      <link rel="stylesheet" href="/assets/css/demo-1.css" precedence="default" />
      <link rel="stylesheet" href="/assets/css/nolva.css" precedence="default" />
      {ready && signedIn ? (
        children
      ) : (
        <div className="dk-splash" role="status">
          <img src="/assets/img/logo/nolva-logo-blanc.png" alt="NOLVA" />
          {ready && checked ? <Link href="/login">Votre session a expiré. Se connecter</Link> : <span>Ouverture de votre espace…</span>}
        </div>
      )}
      <VisitTracker />
      <Toastify />
    </>
  );
}

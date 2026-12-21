"use client";

import { Provider } from "react-redux";
import { store, persistor } from "./index";
import React, { useEffect } from "react";
import { PersistGate } from "redux-persist/integration/react"; // Import PersistGate
import { useDispatch } from "react-redux";
import { initFromStorage } from "./reducers/authSlice";

function AuthBootstrap({ children }: { children: React.ReactNode }) {
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(initFromStorage());
  }, [dispatch]);

  return <>{children}</>;
}

function Providers({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      {/*
        Enfant en fonction : le contenu est rendu tout de suite, côté serveur compris.
        Avec loading={null}, le HTML envoyé aux moteurs de recherche était vide
        (l'état n'est jamais restauré côté serveur). Les états persistés (panier,
        filtres, thème…) sont appliqués dès leur restauration dans le navigateur.
      */}
      <PersistGate persistor={persistor}>{() => <AuthBootstrap>{children}</AuthBootstrap>}</PersistGate>
    </Provider>
  );
}

export default Providers;

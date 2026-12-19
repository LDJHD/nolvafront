"use client";
import { useEffect, useMemo, useState } from "react";
import { Form } from "react-bootstrap";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/store";
import { useRouter } from "next/navigation";
import { authApi, providersApi } from "@/lib/api";
import { initFromStorage, updateUser, logout } from "@/store/reducers/authSlice";
import { showErrorToast, showSuccessToast } from "../toast-popup/Toastify";
import Link from "next/link";
import ProviderProfileWizard from "./ProviderProfileWizard";
import ProfileCompletion from "./ProfileCompletion";

const UserProfile = () => {
  const dispatch = useDispatch();
  const router = useRouter();
  const { user, isAuthenticated } = useSelector((state: RootState) => state.auth);
  const [booting, setBooting] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewAvatar, setPreviewAvatar] = useState<string | null>(null);
  const [form, setForm] = useState({
    first_name: user?.firstName || "",
    last_name: user?.lastName || "",
    email: user?.email || "",
    phone: user?.phone || "",
    city: user?.city || "",
    avatar: user?.avatar || "",
  });
  const [showProviderWizard, setShowProviderWizard] = useState(false);
  const [providerProfile, setProviderProfile] = useState<any>(null);

  useEffect(() => {
    dispatch(initFromStorage());
    setBooting(false);
  }, [dispatch]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const syncMe = async () => {
      try {
        const res = await authApi.me();
        if (res.data) {
          dispatch(updateUser(res.data));
        }
      } catch {
        // silent sync failure
      }
    };
    syncMe();
  }, [isAuthenticated, dispatch]);

  useEffect(() => {
    if (!user) return;
    setForm({
      first_name: user.firstName || "",
      last_name: user.lastName || "",
      email: user.email || "",
      phone: user.phone || "",
      city: user.city || "",
      avatar: user.avatar || "",
    });
    if (user.role === "provider") {
      providersApi.myProfile().then((res: any) => {
        if (res?.data) setProviderProfile(res.data);
      }).catch(() => {});
    }
  }, [user]);

  const avatarSrc = useMemo(
    () =>
      previewAvatar ||
      form.avatar ||
      `/assets/img/avatar/placeholder.jpg`,
    [previewAvatar, form.avatar]
  );

  const onChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const source = new Image();
      source.onload = () => {
        const canvas = document.createElement("canvas");
        const maxSize = 320;
        const ratio = Math.min(maxSize / source.width, maxSize / source.height, 1);
        const width = Math.round(source.width * ratio);
        const height = Math.round(source.height * ratio);
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(source, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/jpeg", 0.82);
        setPreviewAvatar(compressed);
        setForm((prev) => ({ ...prev, avatar: compressed }));
      };
      source.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authApi.updateProfile(form);
      const updated = res.data?.user;
      if (updated) {
        dispatch(updateUser(updated));
      }
      showSuccessToast("Profil mis a jour avec succes.");
    } catch (err: any) {
      showErrorToast(err?.response?.data?.message || "Erreur lors de la mise à jour du profil.");
    } finally {
      setSaving(false);
    }
  };

  if (booting) {
    return (
      <div className="container py-5 text-center">
        <p>Chargement du profil...</p>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="container py-5 text-center">
        <p>
          Connectez-vous pour accéder à votre profil. <Link href="/login">Se connecter</Link>
        </p>
      </div>
    );
  }

  return (
    <section className="gi-register padding-tb-40">
      <div className="container">
        <div className="section-title-2 dk-dup">
          <h2 className="gi-title">
            Mon profil<span></span>
          </h2>
          <p>Mettez à jour vos informations personnelles.</p>
        </div>

        <div className="gi-register-wrapper">
          <div className="gi-register-container">
            <div className="gi-register-form">
              <Form onSubmit={onSubmit}>
                <div className="text-center mb-4">
                  <img
                    src={avatarSrc}
                    alt="avatar utilisateur"
                    style={{
                      width: "120px",
                      height: "120px",
                      borderRadius: "50%",
                      objectFit: "cover",
                      border: "3px solid #f2f2f2",
                    }}
                  />
                </div>

                <div className="row g-3">
                  <div className="col-md-6">
                    <label>Prénom *</label>
                    <Form.Control
                      name="first_name"
                      value={form.first_name}
                      onChange={onChange}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label>Nom *</label>
                    <Form.Control
                      name="last_name"
                      value={form.last_name}
                      onChange={onChange}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label>Email</label>
                    <Form.Control
                      type="email"
                      name="email"
                      value={form.email || ""}
                      onChange={onChange}
                    />
                  </div>
                  <div className="col-md-6">
                    <label>Téléphone</label>
                    <Form.Control
                      name="phone"
                      value={form.phone || ""}
                      onChange={onChange}
                    />
                  </div>
                  <div className="col-md-6">
                    <label>Ville</label>
                    <Form.Control name="city" value={form.city || ""} onChange={onChange} />
                  </div>
                  <div className="col-md-6">
                    <label>Photo de profil</label>
                    <Form.Control type="file" accept="image/*" onChange={onFile} />
                  </div>
                </div>

                <div className="gi-register-wrap gi-register-btn mt-4">
                  <span>
                    Profil : <strong>{user.role === "provider" ? "Prestataire" : user.role === "admin" ? "Administrateur" : "Participant"}</strong>
                  </span>
                  <button className="gi-btn-1" type="submit" disabled={saving}>
                    {saving ? "Enregistrement..." : "Enregistrer les modifications"}
                  </button>
                </div>
              </Form>

              {user.role === "provider" && (
                <>
                  <ProfileCompletion provider={providerProfile} />
                  <p className="mt-3">
                    <Link href="/vendor-dashboard?tab=profile" className="dk-btn">
                      Modifier ma fiche prestataire
                    </Link>
                  </p>
                </>
              )}

              {user.role === "user" && !showProviderWizard && (
                <div className="nolva-activate-provider">
                  <h5>Vous proposez également des services ?</h5>
                  <p>
                    Activez votre profil prestataire pour proposer vos services et recevoir des demandes.
                    Vous ne recréez aucun compte, vous complétez simplement les informations professionnelles.
                  </p>
                  <button
                    type="button"
                    className="nolva-btn-primary"
                    onClick={() => setShowProviderWizard(true)}
                  >
                    ACTIVER MON PROFIL PRESTATAIRE
                  </button>
                </div>
              )}

              {showProviderWizard && (
                <ProviderProfileWizard onDone={() => setShowProviderWizard(false)} />
              )}
              <div className="nolva-delete-account">
                <h5>Supprimer mon compte</h5>
                <p>
                  Cette action est irréversible. Toutes vos données seront supprimées.
                  Si une prestation ou un événement est en cours, la suppression sera refusée.
                </p>
                <button
                  type="button"
                  className="nolva-btn-danger"
                  onClick={async () => {
                    if (!window.confirm('Êtes-vous sûr de vouloir supprimer votre compte ? Cette action est irréversible.')) return
                    try {
                      await authApi.deleteAccount()
                      dispatch(logout())
                      router.push('/')
                      showSuccessToast('Compte supprimé avec succès.')
                    } catch (err: any) {
                      showErrorToast(err?.response?.data?.message || 'Impossible de supprimer le compte.')
                    }
                  }}
                >
                  Supprimer mon compte
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default UserProfile;

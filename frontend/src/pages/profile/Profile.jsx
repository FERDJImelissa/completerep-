import { useEffect, useRef, useState } from "react";
import AppLayout from "../../layouts/AppLayout";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import Loading from "../../components/common/Loading";
import { useAuth } from "../../hooks/useAuth";
import profileService from "../../services/profileService";
import "./Profile.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function EyeIcon({ visible }) {
    if (visible) {
        return (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
                <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
                <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
                <path d="m2 2 20 20" />
            </svg>
        );
    }

    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
            <circle cx="12" cy="12" r="3" />
        </svg>
    );
}

function getInitials(firstName, lastName, fallbackName) {
    const first = (firstName || fallbackName || "").trim()[0] || "";
    const last = (lastName || "").trim()[0] || "";
    const combined = `${first}${last}`.toUpperCase();
    return combined || "U";
}

function formatCreatedDate(dateStr) {
    if (!dateStr) return "—";
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return "—";
    return parsed.toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
}

function Profile() {
    const { refreshUser } = useAuth();
    const firstNameInputRef = useRef(null);

    const [profile, setProfile] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [toast, setToast] = useState(null);

    // Personal info form state
    const [infoForm, setInfoForm] = useState({
        first_name: "",
        last_name: "",
        email: "",
    });
    const [infoErrors, setInfoErrors] = useState({});
    const [isSavingInfo, setIsSavingInfo] = useState(false);

    // Change password form state
    const [pwdForm, setPwdForm] = useState({
        current_password: "",
        password: "",
        password_confirmation: "",
    });
    const [pwdErrors, setPwdErrors] = useState({});
    const [isSavingPwd, setIsSavingPwd] = useState(false);
    const [showCurrentPwd, setShowCurrentPwd] = useState(false);
    const [showNewPwd, setShowNewPwd] = useState(false);
    const [showConfirmPwd, setShowConfirmPwd] = useState(false);

    useEffect(() => {
        let isMounted = true;

        async function loadProfile() {
            try {
                const data = await profileService.getProfile();
                if (isMounted && data) {
                    setProfile(data);
                    setInfoForm({
                        first_name: data.first_name || "",
                        last_name: data.last_name || "",
                        email: data.email || "",
                    });
                }
            } catch (err) {
                if (isMounted) {
                    setToast({
                        type: "error",
                        title: "Erreur de chargement",
                        message:
                            err?.message ||
                            "Impossible de récupérer votre profil.",
                    });
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        }

        loadProfile();

        return () => {
            isMounted = false;
        };
    }, []);

    const handleResetInfo = () => {
        if (!profile) return;
        setInfoForm({
            first_name: profile.first_name || "",
            last_name: profile.last_name || "",
            email: profile.email || "",
        });
        setInfoErrors({});
    };

    const handleInfoSubmit = async (e) => {
        e.preventDefault();
        setToast(null);

        const nextErrors = {};
        if (!infoForm.first_name.trim()) {
            nextErrors.first_name = "Le prénom est requis.";
        }
        if (!infoForm.last_name.trim()) {
            nextErrors.last_name = "Le nom est requis.";
        }
        if (!infoForm.email.trim()) {
            nextErrors.email = "L'adresse e-mail est requise.";
        } else if (!EMAIL_REGEX.test(infoForm.email.trim())) {
            nextErrors.email = "Adresse e-mail invalide.";
        }

        setInfoErrors(nextErrors);
        if (Object.keys(nextErrors).length > 0) return;

        setIsSavingInfo(true);
        try {
            const res = await profileService.updateProfile({
                first_name: infoForm.first_name.trim(),
                last_name: infoForm.last_name.trim(),
                email: infoForm.email.trim(),
            });
            setProfile(res.user);
            setInfoForm({
                first_name: res.user.first_name || "",
                last_name: res.user.last_name || "",
                email: res.user.email || "",
            });
            await refreshUser();
            setToast({
                type: "success",
                title: "Profil mis à jour",
                message: "Vos informations ont été enregistrées.",
            });
        } catch (err) {
            if (err?.errors && typeof err.errors === "object") {
                const mapped = {};
                for (const [key, msgs] of Object.entries(err.errors)) {
                    mapped[key] = Array.isArray(msgs) ? msgs[0] : msgs;
                }
                setInfoErrors(mapped);
            }
            setToast({
                type: "error",
                title: "Modification impossible",
                message:
                    err?.message || "Veuillez vérifier les champs saisis.",
            });
        } finally {
            setIsSavingInfo(false);
        }
    };

    const handleResetPasswordForm = () => {
        setPwdForm({
            current_password: "",
            password: "",
            password_confirmation: "",
        });
        setPwdErrors({});
    };

    const handlePasswordSubmit = async (e) => {
        e.preventDefault();
        setToast(null);

        const nextErrors = {};
        if (!pwdForm.current_password) {
            nextErrors.current_password = "Le mot de passe actuel est requis.";
        }
        if (!pwdForm.password) {
            nextErrors.password = "Le nouveau mot de passe est requis.";
        } else if (
            pwdForm.password.length < 8 ||
            !/\d/.test(pwdForm.password)
        ) {
            nextErrors.password = "8 caractères minimum avec au moins 1 chiffre.";
        }
        if (!pwdForm.password_confirmation) {
            nextErrors.password_confirmation =
                "Veuillez confirmer le nouveau mot de passe.";
        } else if (pwdForm.password !== pwdForm.password_confirmation) {
            nextErrors.password_confirmation =
                "Les mots de passe ne correspondent pas.";
        }

        setPwdErrors(nextErrors);
        if (Object.keys(nextErrors).length > 0) return;

        setIsSavingPwd(true);
        try {
            await profileService.changePassword(pwdForm);
            handleResetPasswordForm();
            setToast({
                type: "success",
                title: "Mot de passe mis à jour",
                message: "Votre nouveau mot de passe est actif.",
            });
        } catch (err) {
            if (err?.errors && typeof err.errors === "object") {
                const mapped = {};
                for (const [key, msgs] of Object.entries(err.errors)) {
                    const targetKey =
                        key === "password" &&
                        Array.isArray(msgs) &&
                        msgs[0]?.toLowerCase().includes("correspondent")
                            ? "password_confirmation"
                            : key;
                    mapped[targetKey] = Array.isArray(msgs) ? msgs[0] : msgs;
                }
                setPwdErrors(mapped);
            }
            setToast({
                type: "error",
                title: "Échec de la mise à jour",
                message:
                    err?.message ||
                    "Impossible de modifier le mot de passe.",
            });
        } finally {
            setIsSavingPwd(false);
        }
    };

    const displayName =
        [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
        profile?.name ||
        "Utilisateur";
    const initials = getInitials(
        profile?.first_name,
        profile?.last_name,
        profile?.name
    );

    return (
        <AppLayout breadcrumb="Compte" pageTitle="Profil">
            <div className="profile-page">
                <div className="profile-header-row">
                    <div>
                        <h1 className="profile-title">Mon profil</h1>
                        <p className="profile-subtitle">
                            Gérez vos informations personnelles et votre mot de
                            passe.
                        </p>
                    </div>

                    {toast && (
                        <div
                            className={`profile-toast is-${toast.type}`}
                            role="alert"
                        >
                            <span className="profile-toast-icon" aria-hidden="true">
                                {toast.type === "success" ? "✓" : "!"}
                            </span>
                            <div className="profile-toast-text">
                                <strong>{toast.title}</strong>
                                <span>{toast.message}</span>
                            </div>
                            <button
                                type="button"
                                className="profile-toast-close"
                                onClick={() => setToast(null)}
                                aria-label="Fermer"
                            >
                                ×
                            </button>
                        </div>
                    )}
                </div>

                {isLoading ? (
                    <Loading text="Chargement de votre profil..." />
                ) : (
                    <div className="profile-grid">
                        {/* Left Summary Card */}
                        <aside className="profile-summary-card">
                            <div
                                className="profile-avatar-circle"
                                aria-label={displayName}
                            >
                                {initials}
                            </div>

                            <div className="profile-summary-identity">
                                <h2 className="profile-summary-name">
                                    {displayName}
                                </h2>
                                <p className="profile-summary-email">
                                    {profile?.email}
                                </p>
                            </div>

                            <div className="profile-summary-meta">
                                <span className="profile-summary-meta-label">
                                    Compte créé le
                                </span>
                                <strong className="profile-summary-meta-value">
                                    {formatCreatedDate(profile?.created_at)}
                                </strong>
                            </div>

                            <Button
                                variant="outline"
                                className="profile-edit-trigger"
                                onClick={() =>
                                    firstNameInputRef.current?.focus()
                                }
                            >
                                Modifier le profil
                            </Button>
                        </aside>

                        {/* Right Column Forms */}
                        <div className="profile-forms-col">
                            {/* Personal Information Card */}
                            <section className="profile-card">
                                <div className="profile-card-head">
                                    <h2 className="profile-card-title">
                                        Informations personnelles
                                    </h2>
                                    <p className="profile-card-subtitle">
                                        Ces informations sont visibles par les
                                        membres de vos groupes.
                                    </p>
                                </div>

                                <form
                                    className="profile-form"
                                    onSubmit={handleInfoSubmit}
                                    noValidate
                                >
                                    <div className="profile-form-row">
                                        <div className="input-group">
                                            <label
                                                htmlFor="profile-first-name"
                                                className="input-label"
                                            >
                                                Prénom
                                            </label>
                                            <input
                                                ref={firstNameInputRef}
                                                id="profile-first-name"
                                                type="text"
                                                name="first_name"
                                                className={`form-input ${
                                                    infoErrors.first_name
                                                        ? "input-error"
                                                        : ""
                                                }`}
                                                value={infoForm.first_name}
                                                onChange={(e) => {
                                                    setInfoForm((prev) => ({
                                                        ...prev,
                                                        first_name:
                                                            e.target.value,
                                                    }));
                                                    if (infoErrors.first_name) {
                                                        setInfoErrors(
                                                            (prev) => ({
                                                                ...prev,
                                                                first_name: "",
                                                            })
                                                        );
                                                    }
                                                }}
                                            />
                                            {infoErrors.first_name && (
                                                <span className="input-error-text">
                                                    {infoErrors.first_name}
                                                </span>
                                            )}
                                        </div>

                                        <Input
                                            label="Nom"
                                            type="text"
                                            name="last_name"
                                            value={infoForm.last_name}
                                            onChange={(e) => {
                                                setInfoForm((prev) => ({
                                                    ...prev,
                                                    last_name: e.target.value,
                                                }));
                                                if (infoErrors.last_name) {
                                                    setInfoErrors((prev) => ({
                                                        ...prev,
                                                        last_name: "",
                                                    }));
                                                }
                                            }}
                                            error={infoErrors.last_name}
                                        />
                                    </div>

                                    <Input
                                        label="Adresse e-mail"
                                        type="email"
                                        name="email"
                                        value={infoForm.email}
                                        onChange={(e) => {
                                            setInfoForm((prev) => ({
                                                ...prev,
                                                email: e.target.value,
                                            }));
                                            if (infoErrors.email) {
                                                setInfoErrors((prev) => ({
                                                    ...prev,
                                                    email: "",
                                                }));
                                            }
                                        }}
                                        error={infoErrors.email}
                                    />

                                    <div className="profile-form-actions">
                                        <Button
                                            variant="outline"
                                            type="button"
                                            onClick={handleResetInfo}
                                            disabled={isSavingInfo}
                                        >
                                            Annuler
                                        </Button>
                                        <Button
                                            variant="primary"
                                            type="submit"
                                            disabled={isSavingInfo}
                                        >
                                            {isSavingInfo
                                                ? "Enregistrement..."
                                                : "Enregistrer"}
                                        </Button>
                                    </div>
                                </form>
                            </section>

                            {/* Change Password Card */}
                            <section className="profile-card">
                                <div className="profile-card-head">
                                    <h2 className="profile-card-title">
                                        Changer le mot de passe
                                    </h2>
                                    <p className="profile-card-subtitle">
                                        Utilisez un mot de passe d'au moins 8
                                        caractères avec un chiffre.
                                    </p>
                                </div>

                                <form
                                    className="profile-form"
                                    onSubmit={handlePasswordSubmit}
                                    noValidate
                                >
                                    <div className="profile-password-field">
                                        <Input
                                            label="Mot de passe actuel"
                                            type={
                                                showCurrentPwd
                                                    ? "text"
                                                    : "password"
                                            }
                                            name="current_password"
                                            placeholder="••••••••••••"
                                            value={pwdForm.current_password}
                                            onChange={(e) => {
                                                setPwdForm((prev) => ({
                                                    ...prev,
                                                    current_password:
                                                        e.target.value,
                                                }));
                                                if (
                                                    pwdErrors.current_password
                                                ) {
                                                    setPwdErrors((prev) => ({
                                                        ...prev,
                                                        current_password: "",
                                                    }));
                                                }
                                            }}
                                            error={pwdErrors.current_password}
                                        />
                                        <button
                                            type="button"
                                            className="profile-password-toggle"
                                            onClick={() =>
                                                setShowCurrentPwd((p) => !p)
                                            }
                                            aria-label={
                                                showCurrentPwd
                                                    ? "Masquer le mot de passe actuel"
                                                    : "Afficher le mot de passe actuel"
                                            }
                                        >
                                            <EyeIcon visible={showCurrentPwd} />
                                        </button>
                                    </div>

                                    <div className="profile-form-row">
                                        <div className="profile-password-field">
                                            <Input
                                                label="Nouveau mot de passe"
                                                type={
                                                    showNewPwd
                                                        ? "text"
                                                        : "password"
                                                }
                                                name="password"
                                                placeholder="••••••••••••"
                                                value={pwdForm.password}
                                                onChange={(e) => {
                                                    setPwdForm((prev) => ({
                                                        ...prev,
                                                        password:
                                                            e.target.value,
                                                    }));
                                                    if (pwdErrors.password) {
                                                        setPwdErrors(
                                                            (prev) => ({
                                                                ...prev,
                                                                password: "",
                                                            })
                                                        );
                                                    }
                                                }}
                                                error={pwdErrors.password}
                                            />
                                            <button
                                                type="button"
                                                className="profile-password-toggle"
                                                onClick={() =>
                                                    setShowNewPwd((p) => !p)
                                                }
                                                aria-label={
                                                    showNewPwd
                                                        ? "Masquer le nouveau mot de passe"
                                                        : "Afficher le nouveau mot de passe"
                                                }
                                            >
                                                <EyeIcon visible={showNewPwd} />
                                            </button>
                                        </div>

                                        <div className="profile-password-field">
                                            <Input
                                                label="Confirmer le mot de passe"
                                                type={
                                                    showConfirmPwd
                                                        ? "text"
                                                        : "password"
                                                }
                                                name="password_confirmation"
                                                placeholder="••••••••••••"
                                                value={
                                                    pwdForm.password_confirmation
                                                }
                                                onChange={(e) => {
                                                    setPwdForm((prev) => ({
                                                        ...prev,
                                                        password_confirmation:
                                                            e.target.value,
                                                    }));
                                                    if (
                                                        pwdErrors.password_confirmation
                                                    ) {
                                                        setPwdErrors(
                                                            (prev) => ({
                                                                ...prev,
                                                                password_confirmation:
                                                                    "",
                                                            })
                                                        );
                                                    }
                                                }}
                                                error={
                                                    pwdErrors.password_confirmation
                                                }
                                            />
                                            <button
                                                type="button"
                                                className="profile-password-toggle"
                                                onClick={() =>
                                                    setShowConfirmPwd((p) => !p)
                                                }
                                                aria-label={
                                                    showConfirmPwd
                                                        ? "Masquer la confirmation"
                                                        : "Afficher la confirmation"
                                                }
                                            >
                                                <EyeIcon
                                                    visible={showConfirmPwd}
                                                />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="profile-form-actions">
                                        <Button
                                            variant="outline"
                                            type="button"
                                            onClick={handleResetPasswordForm}
                                            disabled={isSavingPwd}
                                        >
                                            Annuler
                                        </Button>
                                        <Button
                                            variant="primary"
                                            type="submit"
                                            disabled={isSavingPwd}
                                        >
                                            {isSavingPwd
                                                ? "Mise à jour..."
                                                : "Mettre à jour le mot de passe"}
                                        </Button>
                                    </div>
                                </form>
                            </section>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}

export default Profile;

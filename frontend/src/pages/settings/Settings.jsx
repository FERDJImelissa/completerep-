import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "../../layouts/AppLayout";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import Loading from "../../components/common/Loading";
import Modal from "../../components/common/Modal";
import { useAuth } from "../../hooks/useAuth";
import profileService from "../../services/profileService";
import settingsService from "../../services/settingsService";
import "./Settings.css";

const LANGUAGES = [{ value: "fr", label: "Français" }];

const CURRENCIES = [
    { value: "DZD", label: "DZD — Dinar algérien" },
    { value: "EUR", label: "EUR — Euro" },
    { value: "USD", label: "USD — Dollar américain" },
];

function formatPasswordUpdated(dateStr) {
    if (!dateStr) return "Aucune modification récente enregistrée";
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) {
        return "Aucune modification récente enregistrée";
    }
    return `Dernière modification le ${parsed.toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
    })}`;
}

function Settings() {
    const navigate = useNavigate();
    const { logout, refreshUser } = useAuth();

    const [isLoading, setIsLoading] = useState(true);
    const [feedback, setFeedback] = useState(null);

    const [account, setAccount] = useState({
        first_name: "",
        last_name: "",
        name: "",
        email: "",
        password_changed_at: null,
    });
    const [preferences, setPreferences] = useState({
        locale: "fr",
        default_currency: "DZD",
        email_notifications_enabled: true,
        in_app_notifications_enabled: true,
    });
    const [mailConfigured, setMailConfigured] = useState(false);
    const [isSavingPrefs, setIsSavingPrefs] = useState(false);

    // Edit Name / Email Modal
    const [editMode, setEditMode] = useState(null); // "name" | "email" | null
    const [accountForm, setAccountForm] = useState({
        first_name: "",
        last_name: "",
        email: "",
    });
    const [accountErrors, setAccountErrors] = useState({});
    const [isSavingAccount, setIsSavingAccount] = useState(false);

    // Change Password Modal
    const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
    const [pwdForm, setPwdForm] = useState({
        current_password: "",
        password: "",
        password_confirmation: "",
    });
    const [pwdErrors, setPwdErrors] = useState({});
    const [isSavingPwd, setIsSavingPwd] = useState(false);

    // Delete Account Modal
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deletePassword, setDeletePassword] = useState("");
    const [deleteError, setDeleteError] = useState("");
    const [isDeletingAccount, setIsDeletingAccount] = useState(false);

    useEffect(() => {
        let isMounted = true;

        async function loadSettings() {
            try {
                const data = await settingsService.getSettings();
                if (isMounted && data) {
                    setAccount(data.account);
                    setPreferences(data.preferences);
                    setMailConfigured(Boolean(data.mail_configured));
                }
            } catch (err) {
                if (isMounted) {
                    setFeedback({
                        type: "error",
                        message:
                            err?.message ||
                            "Impossible de charger les paramètres.",
                    });
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        }

        loadSettings();

        return () => {
            isMounted = false;
        };
    }, []);

    const openEditModal = (mode) => {
        setEditMode(mode);
        setAccountForm({
            first_name: account.first_name || "",
            last_name: account.last_name || "",
            email: account.email || "",
        });
        setAccountErrors({});
    };

    const handleAccountSubmit = async (e) => {
        e.preventDefault();
        setAccountErrors({});
        setFeedback(null);
        setIsSavingAccount(true);

        try {
            const res = await profileService.updateProfile({
                first_name: accountForm.first_name.trim(),
                last_name: accountForm.last_name.trim(),
                email: accountForm.email.trim(),
            });

            setAccount((prev) => ({
                ...prev,
                first_name: res.user.first_name,
                last_name: res.user.last_name,
                name: res.user.name,
                email: res.user.email,
            }));
            await refreshUser();
            setEditMode(null);
            setFeedback({
                type: "success",
                message: "Informations du compte mises à jour.",
            });
        } catch (err) {
            if (err?.errors && typeof err.errors === "object") {
                const mapped = {};
                for (const [k, v] of Object.entries(err.errors)) {
                    mapped[k] = Array.isArray(v) ? v[0] : v;
                }
                setAccountErrors(mapped);
            } else {
                setFeedback({
                    type: "error",
                    message:
                        err?.message ||
                        "Impossible de mettre à jour le compte.",
                });
            }
        } finally {
            setIsSavingAccount(false);
        }
    };

    const handlePreferenceChange = async (patch) => {
        const previous = preferences;
        const next = { ...preferences, ...patch };
        setPreferences(next);
        setIsSavingPrefs(true);
        setFeedback(null);

        try {
            const res = await settingsService.updatePreferences(next);
            setPreferences(res.preferences);
            await refreshUser();
            setFeedback({
                type: "success",
                message: res.message || "Préférences enregistrées.",
            });
        } catch (err) {
            setPreferences(previous);
            setFeedback({
                type: "error",
                message:
                    err?.message ||
                    "Impossible d'enregistrer vos préférences.",
            });
        } finally {
            setIsSavingPrefs(false);
        }
    };

    const handlePasswordSubmit = async (e) => {
        e.preventDefault();
        setPwdErrors({});
        setFeedback(null);
        setIsSavingPwd(true);

        try {
            await profileService.changePassword(pwdForm);
            setPwdForm({
                current_password: "",
                password: "",
                password_confirmation: "",
            });
            setAccount((prev) => ({
                ...prev,
                password_changed_at: new Date().toISOString(),
            }));
            setIsPasswordModalOpen(false);
            setFeedback({
                type: "success",
                message: "Mot de passe mis à jour avec succès.",
            });
        } catch (err) {
            if (err?.errors && typeof err.errors === "object") {
                const mapped = {};
                for (const [k, v] of Object.entries(err.errors)) {
                    const targetKey =
                        k === "password" &&
                        Array.isArray(v) &&
                        v[0]?.toLowerCase().includes("correspondent")
                            ? "password_confirmation"
                            : k;
                    mapped[targetKey] = Array.isArray(v) ? v[0] : v;
                }
                setPwdErrors(mapped);
            } else {
                setPwdErrors({
                    current_password:
                        err?.message ||
                        "Impossible de modifier le mot de passe.",
                });
            }
        } finally {
            setIsSavingPwd(false);
        }
    };

    const handleLogout = async () => {
        try {
            await logout();
        } catch {
            // AuthContext clears user in finally
        }
        navigate("/login", { replace: true });
    };

    const handleDeleteAccountSubmit = async (e) => {
        e.preventDefault();
        setDeleteError("");

        if (!deletePassword) {
            setDeleteError(
                "Veuillez saisir votre mot de passe actuel pour confirmer."
            );
            return;
        }

        setIsDeletingAccount(true);
        try {
            await settingsService.deleteAccount(deletePassword);
            try {
                await logout();
            } catch {
                // Session already invalidated by backend
            }
            navigate("/login", { replace: true });
        } catch (err) {
            const firstFieldErr = err?.errors?.current_password
                ? Array.isArray(err.errors.current_password)
                    ? err.errors.current_password[0]
                    : err.errors.current_password
                : null;
            setDeleteError(
                firstFieldErr ||
                    err?.message ||
                    "Impossible de supprimer votre compte."
            );
        } finally {
            setIsDeletingAccount(false);
        }
    };

    const fullName =
        [account.first_name, account.last_name].filter(Boolean).join(" ") ||
        account.name;

    return (
        <AppLayout breadcrumb="Compte" pageTitle="Paramètres">
            <div className="settings-page">
                <section className="settings-header">
                    <div>
                        <h1 className="settings-title">Paramètres</h1>
                        <p className="settings-subtitle">
                            Personnalisez votre compte, vos préférences et vos
                            notifications.
                        </p>
                    </div>
                </section>

                {feedback && (
                    <div
                        className={`group-feedback-banner is-${feedback.type}`}
                        role="alert"
                    >
                        <span>{feedback.message}</span>
                        <button
                            type="button"
                            className="group-feedback-close"
                            onClick={() => setFeedback(null)}
                            aria-label="Fermer"
                        >
                            ×
                        </button>
                    </div>
                )}

                {isLoading ? (
                    <Loading text="Chargement des paramètres..." />
                ) : (
                    <>
                        {/* Section 1: Compte */}
                        <section className="settings-card">
                            <div className="settings-card-head">
                                <h2 className="settings-card-title">Compte</h2>
                                <p className="settings-card-subtitle">
                                    Informations de connexion de votre compte.
                                </p>
                            </div>

                            <div className="settings-rows">
                                <div className="settings-row">
                                    <div className="settings-row-info">
                                        <span className="settings-row-label">
                                            Nom
                                        </span>
                                        <span className="settings-row-value">
                                            {fullName}
                                        </span>
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="small"
                                        className="settings-edit-btn"
                                        onClick={() => openEditModal("name")}
                                    >
                                        Modifier
                                    </Button>
                                </div>

                                <div className="settings-row">
                                    <div className="settings-row-info">
                                        <span className="settings-row-label">
                                            Adresse e-mail
                                        </span>
                                        <span className="settings-row-value">
                                            {account.email}
                                        </span>
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="small"
                                        className="settings-edit-btn"
                                        onClick={() => openEditModal("email")}
                                    >
                                        Modifier
                                    </Button>
                                </div>
                            </div>
                        </section>

                        {/* Section 2: Préférences */}
                        <section className="settings-card">
                            <div className="settings-card-head">
                                <h2 className="settings-card-title">
                                    Préférences
                                </h2>
                                <p className="settings-card-subtitle">
                                    Langue et devise utilisées dans
                                    l'application.
                                </p>
                            </div>

                            <div className="settings-prefs-grid">
                                <div className="input-group">
                                    <label
                                        htmlFor="settings-locale"
                                        className="input-label"
                                    >
                                        Langue
                                    </label>
                                    <select
                                        id="settings-locale"
                                        className="form-input create-group-select"
                                        value={preferences.locale}
                                        disabled={isSavingPrefs}
                                        onChange={(e) =>
                                            handlePreferenceChange({
                                                locale: e.target.value,
                                            })
                                        }
                                    >
                                        {LANGUAGES.map((lang) => (
                                            <option
                                                key={lang.value}
                                                value={lang.value}
                                            >
                                                {lang.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="input-group">
                                    <label
                                        htmlFor="settings-currency"
                                        className="input-label"
                                    >
                                        Devise par défaut
                                    </label>
                                    <select
                                        id="settings-currency"
                                        className="form-input create-group-select"
                                        value={preferences.default_currency}
                                        disabled={isSavingPrefs}
                                        onChange={(e) =>
                                            handlePreferenceChange({
                                                default_currency:
                                                    e.target.value,
                                            })
                                        }
                                    >
                                        {CURRENCIES.map((cur) => (
                                            <option
                                                key={cur.value}
                                                value={cur.value}
                                            >
                                                {cur.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </section>

                        {/* Section 3: Notifications */}
                        <section className="settings-card">
                            <div className="settings-card-head">
                                <h2 className="settings-card-title">
                                    Notifications
                                </h2>
                                <p className="settings-card-subtitle">
                                    Choisissez comment vous souhaitez être
                                    informé.
                                </p>
                            </div>

                            <div className="settings-rows">
                                <div className="settings-row">
                                    <div className="settings-row-info">
                                        <span className="settings-row-label">
                                            Notifications par e-mail
                                        </span>
                                        <span className="settings-row-value">
                                            Recevez un e-mail pour les
                                            invitations, remboursements et
                                            nouvelles dépenses.
                                        </span>
                                        {!mailConfigured && (
                                            <span className="settings-row-hint">
                                                Préférence enregistrée. Aucun
                                                serveur SMTP externe n'est
                                                configuré pour l'envoi réel
                                                d'e-mails.
                                            </span>
                                        )}
                                    </div>
                                    <label
                                        className="settings-switch"
                                        aria-label="Notifications par e-mail"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={
                                                preferences.email_notifications_enabled
                                            }
                                            disabled={isSavingPrefs}
                                            onChange={(e) =>
                                                handlePreferenceChange({
                                                    email_notifications_enabled:
                                                        e.target.checked,
                                                })
                                            }
                                        />
                                        <span className="settings-switch-slider" />
                                    </label>
                                </div>

                                <div className="settings-row">
                                    <div className="settings-row-info">
                                        <span className="settings-row-label">
                                            Notifications dans l'application
                                        </span>
                                        <span className="settings-row-value">
                                            Affichez les alertes dans le centre
                                            de notifications.
                                        </span>
                                    </div>
                                    <label
                                        className="settings-switch"
                                        aria-label="Notifications dans l'application"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={
                                                preferences.in_app_notifications_enabled
                                            }
                                            disabled={isSavingPrefs}
                                            onChange={(e) =>
                                                handlePreferenceChange({
                                                    in_app_notifications_enabled:
                                                        e.target.checked,
                                                })
                                            }
                                        />
                                        <span className="settings-switch-slider" />
                                    </label>
                                </div>
                            </div>
                        </section>

                        {/* Section 4: Sécurité */}
                        <section className="settings-card">
                            <div className="settings-card-head">
                                <h2 className="settings-card-title">
                                    Sécurité
                                </h2>
                                <p className="settings-card-subtitle">
                                    Protégez l'accès à votre compte.
                                </p>
                            </div>

                            <div className="settings-rows">
                                <div className="settings-row">
                                    <div className="settings-row-info">
                                        <span className="settings-row-label">
                                            Mot de passe
                                        </span>
                                        <span className="settings-row-value">
                                            {formatPasswordUpdated(
                                                account.password_changed_at
                                            )}
                                        </span>
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="small"
                                        className="settings-edit-btn"
                                        onClick={() => {
                                            setPwdErrors({});
                                            setIsPasswordModalOpen(true);
                                        }}
                                    >
                                        Modifier le mot de passe
                                    </Button>
                                </div>

                                <div className="settings-row">
                                    <div className="settings-row-info">
                                        <span className="settings-row-label">
                                            Session
                                        </span>
                                        <span className="settings-row-value">
                                            Vous êtes connecté sur cet appareil.
                                        </span>
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="small"
                                        className="settings-edit-btn"
                                        onClick={handleLogout}
                                    >
                                        Se déconnecter
                                    </Button>
                                </div>
                            </div>
                        </section>

                        {/* Section 5: Supprimer le compte */}
                        <section className="settings-danger-card">
                            <div>
                                <h2 className="settings-danger-title">
                                    Supprimer le compte
                                </h2>
                                <p className="settings-danger-desc">
                                    Cette action est définitive : vos données
                                    personnelles seront supprimées.
                                </p>
                            </div>
                            <button
                                type="button"
                                className="settings-danger-solid-btn"
                                onClick={() => {
                                    setDeletePassword("");
                                    setDeleteError("");
                                    setIsDeleteModalOpen(true);
                                }}
                            >
                                Supprimer mon compte
                            </button>
                        </section>
                    </>
                )}
            </div>

            {/* Modal: Modifier Nom / E-mail */}
            <Modal
                isOpen={editMode !== null}
                onClose={() => !isSavingAccount && setEditMode(null)}
                title={
                    editMode === "email"
                        ? "Modifier l'adresse e-mail"
                        : "Modifier le nom"
                }
            >
                <form
                    className="settings-modal-form"
                    onSubmit={handleAccountSubmit}
                    noValidate
                >
                    {editMode === "name" ? (
                        <>
                            <Input
                                label="Prénom"
                                type="text"
                                name="first_name"
                                value={accountForm.first_name}
                                onChange={(e) =>
                                    setAccountForm((p) => ({
                                        ...p,
                                        first_name: e.target.value,
                                    }))
                                }
                                error={accountErrors.first_name}
                                required
                            />
                            <Input
                                label="Nom"
                                type="text"
                                name="last_name"
                                value={accountForm.last_name}
                                onChange={(e) =>
                                    setAccountForm((p) => ({
                                        ...p,
                                        last_name: e.target.value,
                                    }))
                                }
                                error={accountErrors.last_name}
                                required
                            />
                        </>
                    ) : (
                        <Input
                            label="Adresse e-mail"
                            type="email"
                            name="email"
                            value={accountForm.email}
                            onChange={(e) =>
                                setAccountForm((p) => ({
                                    ...p,
                                    email: e.target.value,
                                }))
                            }
                            error={accountErrors.email}
                            required
                        />
                    )}

                    <div className="settings-modal-actions">
                        <Button
                            variant="outline"
                            type="button"
                            onClick={() => setEditMode(null)}
                            disabled={isSavingAccount}
                        >
                            Annuler
                        </Button>
                        <Button
                            variant="primary"
                            type="submit"
                            disabled={isSavingAccount}
                        >
                            {isSavingAccount
                                ? "Enregistrement..."
                                : "Enregistrer"}
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Modal: Modifier le mot de passe */}
            <Modal
                isOpen={isPasswordModalOpen}
                onClose={() => !isSavingPwd && setIsPasswordModalOpen(false)}
                title="Modifier le mot de passe"
            >
                <form
                    className="settings-modal-form"
                    onSubmit={handlePasswordSubmit}
                    noValidate
                >
                    <Input
                        label="Mot de passe actuel"
                        type="password"
                        name="current_password"
                        value={pwdForm.current_password}
                        onChange={(e) =>
                            setPwdForm((p) => ({
                                ...p,
                                current_password: e.target.value,
                            }))
                        }
                        error={pwdErrors.current_password}
                        required
                    />
                    <Input
                        label="Nouveau mot de passe"
                        type="password"
                        name="password"
                        value={pwdForm.password}
                        onChange={(e) =>
                            setPwdForm((p) => ({
                                ...p,
                                password: e.target.value,
                            }))
                        }
                        error={pwdErrors.password}
                        required
                    />
                    <Input
                        label="Confirmer le nouveau mot de passe"
                        type="password"
                        name="password_confirmation"
                        value={pwdForm.password_confirmation}
                        onChange={(e) =>
                            setPwdForm((p) => ({
                                ...p,
                                password_confirmation: e.target.value,
                            }))
                        }
                        error={pwdErrors.password_confirmation}
                        required
                    />

                    <div className="settings-modal-actions">
                        <Button
                            variant="outline"
                            type="button"
                            onClick={() => setIsPasswordModalOpen(false)}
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
            </Modal>

            {/* Modal: Confirmation de suppression du compte (2e maquette Figma) */}
            <Modal
                isOpen={isDeleteModalOpen}
                onClose={() =>
                    !isDeletingAccount && setIsDeleteModalOpen(false)
                }
                title="Confirmation"
            >
                <div className="settings-delete-modal">
                    <span className="settings-delete-icon" aria-hidden="true">
                        <svg
                            width="22"
                            height="22"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                            <path d="M12 9v4" />
                            <path d="M12 17h.01" />
                        </svg>
                    </span>

                    <h3 className="settings-delete-title">
                        Supprimer votre compte ?
                    </h3>
                    <p className="settings-delete-desc">
                        Cette action est définitive : vous quitterez tous vos
                        groupes et vos données personnelles seront supprimées.
                    </p>

                    <form
                        className="settings-delete-form"
                        onSubmit={handleDeleteAccountSubmit}
                        noValidate
                    >
                        <Input
                            label="Mot de passe actuel (confirmation requise)"
                            type="password"
                            name="delete_current_password"
                            placeholder="Saisissez votre mot de passe"
                            value={deletePassword}
                            onChange={(e) => {
                                setDeletePassword(e.target.value);
                                if (deleteError) setDeleteError("");
                            }}
                            error={deleteError}
                            required
                        />

                        <div className="settings-delete-actions">
                            <Button
                                variant="outline"
                                type="button"
                                onClick={() => setIsDeleteModalOpen(false)}
                                disabled={isDeletingAccount}
                            >
                                Annuler
                            </Button>
                            <button
                                type="submit"
                                className="settings-danger-solid-btn"
                                disabled={isDeletingAccount}
                            >
                                {isDeletingAccount
                                    ? "Suppression..."
                                    : "Supprimer mon compte"}
                            </button>
                        </div>
                    </form>
                </div>
            </Modal>
        </AppLayout>
    );
}

export default Settings;

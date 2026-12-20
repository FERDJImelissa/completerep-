import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import AuthLayout from "../../layouts/AuthLayout";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import authService from "../../services/authService";
import "./ResetPassword.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SERVER_FIELD_MAP = {
    email: "email",
    password: "password",
    password_confirmation: "confirmPassword",
};

function getPasswordStrength(password) {
    if (!password) {
        return { level: 0, label: "", status: "" };
    }

    let score = 0;
    if (password.length >= 8) score += 1;
    if (/\d/.test(password)) score += 1;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score += 1;

    if (score <= 1) {
        return { level: 1, label: "Force : Faible", status: "weak" };
    }
    if (score === 2) {
        return { level: 2, label: "Force : Moyenne", status: "medium" };
    }
    if (score === 3) {
        return { level: 3, label: "Force : Bonne", status: "medium" };
    }
    return { level: 4, label: "Force : Fort", status: "strong" };
}

function AlertIcon() {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{ flexShrink: 0 }}
        >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
    );
}

function ArrowLeftIcon() {
    return (
        <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M19 12H5" />
            <path d="m12 19-7-7 7-7" />
        </svg>
    );
}

function CheckCircleIcon() {
    return (
        <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <circle cx="12" cy="12" r="10" />
            <path d="m9 12 2 2 4-4" />
        </svg>
    );
}

function EyeIcon({ visible }) {
    if (visible) {
        return (
            <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
                <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
                <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
                <path d="m2 2 20 20" />
            </svg>
        );
    }

    return (
        <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
            <circle cx="12" cy="12" r="3" />
        </svg>
    );
}

function ResetPassword() {
    const { token: paramToken } = useParams();
    const [searchParams] = useSearchParams();
    const token = paramToken || searchParams.get("token") || "";

    const [formData, setFormData] = useState({
        email: searchParams.get("email") || "",
        password: "",
        confirmPassword: "",
    });
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const passwordStrength = getPasswordStrength(formData.password);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));

        if (errors[name]) {
            setErrors((prev) => ({
                ...prev,
                [name]: "",
            }));
        }

        if (formError) {
            setFormError("");
        }
    };

    const validateForm = () => {
        const nextErrors = {};
        const trimmedEmail = formData.email.trim();

        if (!trimmedEmail) {
            nextErrors.email = "L'adresse e-mail est requise";
        } else if (!EMAIL_REGEX.test(trimmedEmail)) {
            nextErrors.email = "Adresse e-mail invalide";
        }

        if (!formData.password) {
            nextErrors.password = "Le mot de passe est requis";
        } else if (
            formData.password.length < 8 ||
            !/\d/.test(formData.password)
        ) {
            nextErrors.password = "8 caractères min., 1 chiffre";
        }

        if (!formData.confirmPassword) {
            nextErrors.confirmPassword = "Veuillez confirmer le mot de passe";
        } else if (formData.password !== formData.confirmPassword) {
            nextErrors.confirmPassword =
                "Les mots de passe ne correspondent pas";
        }

        return nextErrors;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormError("");

        if (!token) {
            setFormError(
                "Lien de réinitialisation invalide ou manquant. Veuillez faire une nouvelle demande."
            );
            return;
        }

        const validationErrors = validateForm();
        setErrors(validationErrors);

        if (Object.keys(validationErrors).length > 0) {
            return;
        }

        setIsSubmitting(true);
        try {
            await authService.resetPassword({
                token,
                email: formData.email.trim(),
                password: formData.password,
                password_confirmation: formData.confirmPassword,
            });
            setIsSuccess(true);
        } catch (err) {
            if (err?.errors && typeof err.errors === "object") {
                const serverFieldErrors = {};
                for (const [serverKey, messages] of Object.entries(
                    err.errors
                )) {
                    const localField = SERVER_FIELD_MAP[serverKey];
                    if (localField) {
                        serverFieldErrors[localField] = Array.isArray(messages)
                            ? messages[0]
                            : messages;
                    }
                }
                if (Object.keys(serverFieldErrors).length > 0) {
                    setErrors((prev) => ({ ...prev, ...serverFieldErrors }));
                }
            }

            setFormError(
                err?.message ||
                    "Impossible de réinitialiser le mot de passe."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isSuccess) {
        return (
            <AuthLayout>
                <div className="reset-success-view">
                    <div className="reset-success-badge">
                        <CheckCircleIcon />
                    </div>

                    <h2 className="auth-title">Mot de passe mis à jour</h2>
                    <p className="auth-subtitle reset-success-text">
                        Votre mot de passe a été réinitialisé avec succès. Vous
                        pouvez maintenant vous connecter.
                    </p>

                    <Link
                        to="/login"
                        className="btn btn-primary auth-submit-btn reset-login-link"
                    >
                        Se connecter
                    </Link>
                </div>
            </AuthLayout>
        );
    }

    return (
        <AuthLayout>
            <div className="auth-header">
                <h2 className="auth-title">Réinitialiser le mot de passe</h2>
                <p className="auth-subtitle">
                    Choisissez un nouveau mot de passe sécurisé pour votre
                    compte ColocDZ.
                </p>
            </div>

            {formError && (
                <div className="auth-alert-error" role="alert">
                    <AlertIcon />
                    <span>{formError}</span>
                </div>
            )}

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
                <Input
                    label="Adresse e-mail"
                    type="email"
                    name="email"
                    placeholder="melissa@estin.dz"
                    value={formData.email}
                    onChange={handleChange}
                    error={errors.email}
                />

                <div className="reset-password-block">
                    <div className="auth-password-field">
                        <Input
                            label="Nouveau mot de passe"
                            type={showPassword ? "text" : "password"}
                            name="password"
                            placeholder="Créez un mot de passe"
                            value={formData.password}
                            onChange={handleChange}
                            error={errors.password}
                        />
                        <button
                            type="button"
                            className="auth-password-toggle"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={
                                showPassword
                                    ? "Masquer le mot de passe"
                                    : "Afficher le mot de passe"
                            }
                        >
                            <EyeIcon visible={showPassword} />
                        </button>
                    </div>

                    <div className="reset-strength" aria-live="polite">
                        <div className="reset-strength-bars">
                            {[1, 2, 3, 4].map((segment) => (
                                <span
                                    key={segment}
                                    className={`reset-strength-segment ${
                                        segment <= passwordStrength.level
                                            ? `is-${passwordStrength.status}`
                                            : ""
                                    }`}
                                />
                            ))}
                        </div>

                        <div className="reset-strength-meta">
                            <span
                                className={`reset-strength-label ${
                                    passwordStrength.status
                                        ? `is-${passwordStrength.status}`
                                        : ""
                                }`}
                            >
                                {passwordStrength.label}
                            </span>

                            {passwordStrength.status !== "strong" && (
                                <span className="reset-strength-hint">
                                    8 caractères min., 1 chiffre
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="auth-password-field">
                    <Input
                        label="Confirmer le mot de passe"
                        type={showConfirmPassword ? "text" : "password"}
                        name="confirmPassword"
                        placeholder="Confirmez votre mot de passe"
                        value={formData.confirmPassword}
                        onChange={handleChange}
                        error={errors.confirmPassword}
                    />
                    <button
                        type="button"
                        className="auth-password-toggle"
                        onClick={() =>
                            setShowConfirmPassword((prev) => !prev)
                        }
                        aria-label={
                            showConfirmPassword
                                ? "Masquer la confirmation du mot de passe"
                                : "Afficher la confirmation du mot de passe"
                        }
                    >
                        <EyeIcon visible={showConfirmPassword} />
                    </button>
                </div>

                <Button
                    variant="primary"
                    type="submit"
                    disabled={isSubmitting}
                    className="auth-submit-btn"
                >
                    {isSubmitting ? (
                        <>
                            <span
                                className="auth-spinner"
                                aria-hidden="true"
                            />
                            Réinitialisation...
                        </>
                    ) : (
                        "Réinitialiser le mot de passe"
                    )}
                </Button>
            </form>

            <div className="reset-back-wrap">
                <Link to="/login" className="reset-back-link">
                    <ArrowLeftIcon />
                    <span>Retour à la connexion</span>
                </Link>
            </div>
        </AuthLayout>
    );
}

export default ResetPassword;

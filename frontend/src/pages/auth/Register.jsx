import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "../../layouts/AuthLayout";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import { useAuth } from "../../hooks/useAuth";
import "./Register.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SERVER_FIELD_MAP = {
    first_name: "firstName",
    last_name: "lastName",
    email: "email",
    password: "password",
    password_confirmation: "confirmPassword",
    accept_terms: "acceptTerms",
};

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

function CheckboxTick() {
    return (
        <svg
            width="11"
            height="11"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
        </svg>
    );
}

function Register() {
    const navigate = useNavigate();
    const { register, clearError } = useAuth();

    const [formData, setFormData] = useState({
        firstName: "",
        lastName: "",
        email: "",
        password: "",
        confirmPassword: "",
        acceptTerms: false,
    });
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const passwordStrength = getPasswordStrength(formData.password);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: type === "checkbox" ? checked : value,
        }));

        if (errors[name]) {
            setErrors((prev) => ({
                ...prev,
                [name]: "",
            }));
        }

        if (formError) {
            setFormError("");
            clearError();
        }
    };

    const validateForm = () => {
        const nextErrors = {};
        const trimmedEmail = formData.email.trim();

        if (!formData.firstName.trim()) {
            nextErrors.firstName = "Prénom requis";
        }

        if (!formData.lastName.trim()) {
            nextErrors.lastName = "Nom requis";
        }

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

        if (!formData.acceptTerms) {
            nextErrors.acceptTerms =
                "Vous devez accepter les conditions pour continuer.";
        }

        return nextErrors;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormError("");
        clearError();

        const validationErrors = validateForm();
        setErrors(validationErrors);

        if (Object.keys(validationErrors).length > 0) {
            return;
        }

        setIsSubmitting(true);
        try {
            await register({
                first_name: formData.firstName.trim(),
                last_name: formData.lastName.trim(),
                email: formData.email.trim(),
                password: formData.password,
                password_confirmation: formData.confirmPassword,
                accept_terms: formData.acceptTerms,
            });

            navigate("/dashboard", { replace: true });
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
                    "Impossible de créer le compte pour le moment."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <AuthLayout>
            <div className="auth-header">
                <h2 className="auth-title">Créez votre compte ColocDZ</h2>
                <p className="auth-subtitle">
                    Rejoignez ColocDZ et partagez vos dépenses en toute
                    transparence.
                </p>
            </div>

            {formError && (
                <div className="auth-alert-error" role="alert">
                    <AlertIcon />
                    <span>{formError}</span>
                </div>
            )}

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
                <div className="register-name-row">
                    <Input
                        label="Prénom"
                        type="text"
                        name="firstName"
                        placeholder="Prénom"
                        value={formData.firstName}
                        onChange={handleChange}
                        error={errors.firstName}
                    />

                    <Input
                        label="Nom"
                        type="text"
                        name="lastName"
                        placeholder="Nom"
                        value={formData.lastName}
                        onChange={handleChange}
                        error={errors.lastName}
                    />
                </div>

                <Input
                    label="Adresse e-mail"
                    type="email"
                    name="email"
                    placeholder="melissa@estin.dz"
                    value={formData.email}
                    onChange={handleChange}
                    error={errors.email}
                />

                <div className="register-password-block">
                    <div className="auth-password-field">
                        <Input
                            label="Mot de passe"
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

                    <div className="password-strength" aria-live="polite">
                        <div className="password-strength-bars">
                            {[1, 2, 3, 4].map((segment) => (
                                <span
                                    key={segment}
                                    className={`password-strength-segment ${
                                        segment <= passwordStrength.level
                                            ? `is-${passwordStrength.status}`
                                            : ""
                                    }`}
                                />
                            ))}
                        </div>

                        <div className="password-strength-meta">
                            <span
                                className={`password-strength-label ${
                                    passwordStrength.status
                                        ? `is-${passwordStrength.status}`
                                        : ""
                                }`}
                            >
                                {passwordStrength.label}
                            </span>

                            {passwordStrength.status !== "strong" && (
                                <span className="password-strength-hint">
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

                <div className="register-terms-block">
                    <label className="auth-checkbox-label">
                        <input
                            type="checkbox"
                            name="acceptTerms"
                            className={`auth-checkbox-input ${
                                errors.acceptTerms ? "has-error" : ""
                            }`}
                            checked={formData.acceptTerms}
                            onChange={handleChange}
                        />
                        <span className="auth-checkbox-box">
                            {formData.acceptTerms && <CheckboxTick />}
                        </span>
                        <span>J'accepte les conditions d'utilisation</span>
                    </label>

                    {errors.acceptTerms && (
                        <span className="register-terms-error">
                            {errors.acceptTerms}
                        </span>
                    )}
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
                            Création du compte...
                        </>
                    ) : (
                        "Créer mon compte"
                    )}
                </Button>
            </form>

            <p className="auth-footer">
                Déjà un compte ?{" "}
                <Link to="/login" className="auth-footer-link">
                    Se connecter
                </Link>
            </p>
        </AuthLayout>
    );
}

export default Register;

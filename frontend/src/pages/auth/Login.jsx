import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../../layouts/AuthLayout";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import { useAuth } from "../../hooks/useAuth";
import "./Login.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

function Login() {
    const navigate = useNavigate();
    const location = useLocation();
    const { login, clearError } = useAuth();

    const [formData, setFormData] = useState({
        email: "",
        password: "",
        rememberMe: false,
    });
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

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

        if (!trimmedEmail) {
            nextErrors.email = "L'adresse e-mail est requise";
        } else if (!EMAIL_REGEX.test(trimmedEmail)) {
            nextErrors.email = "Adresse e-mail invalide";
        }

        if (!formData.password) {
            nextErrors.password = "Le mot de passe est requis";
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
            await login({
                email: formData.email.trim(),
                password: formData.password,
                remember: formData.rememberMe,
            });

            const redirectPath = location.state?.from?.pathname || "/dashboard";
            navigate(redirectPath, { replace: true });
        } catch (err) {
            if (err?.errors && typeof err.errors === "object") {
                const serverFieldErrors = {};
                if (err.errors.email) {
                    serverFieldErrors.email = Array.isArray(err.errors.email)
                        ? err.errors.email[0]
                        : err.errors.email;
                }
                if (err.errors.password) {
                    serverFieldErrors.password = Array.isArray(
                        err.errors.password
                    )
                        ? err.errors.password[0]
                        : err.errors.password;
                }
                if (Object.keys(serverFieldErrors).length > 0) {
                    setErrors((prev) => ({ ...prev, ...serverFieldErrors }));
                }
            }

            setFormError(
                err?.message || "Adresse e-mail ou mot de passe incorrect."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <AuthLayout>
            <div className="auth-header">
                <h2 className="auth-title">Content de vous revoir !</h2>
                <p className="auth-subtitle">
                    Connectez-vous pour retrouver vos groupes et vos dépenses
                    partagées.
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

                <div className="auth-password-field">
                    <Input
                        label="Mot de passe"
                        type={showPassword ? "text" : "password"}
                        name="password"
                        placeholder="Saisissez votre mot de passe"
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

                <div className="login-options-row">
                    <label className="auth-checkbox-label">
                        <input
                            type="checkbox"
                            name="rememberMe"
                            className="auth-checkbox-input"
                            checked={formData.rememberMe}
                            onChange={handleChange}
                        />
                        <span className="auth-checkbox-box">
                            {formData.rememberMe && <CheckboxTick />}
                        </span>
                        <span>Se souvenir de moi</span>
                    </label>

                    <Link
                        to="/forgot-password"
                        className="login-forgot-link"
                    >
                        Mot de passe oublié ?
                    </Link>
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
                            Connexion en cours...
                        </>
                    ) : (
                        "Se connecter"
                    )}
                </Button>
            </form>

            <p className="auth-footer">
                Pas encore de compte ?{" "}
                <Link to="/register" className="auth-footer-link">
                    Créer un compte
                </Link>
            </p>
        </AuthLayout>
    );
}

export default Login;

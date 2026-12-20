import { useState } from "react";
import { Link } from "react-router-dom";
import AuthLayout from "../../layouts/AuthLayout";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import authService from "../../services/authService";
import "./ForgotPassword.css";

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

function MailIcon() {
    return (
        <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <rect width="20" height="16" x="2" y="4" rx="2" />
            <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
    );
}

function ForgotPassword() {
    const [email, setEmail] = useState("");
    const [emailError, setEmailError] = useState("");
    const [formError, setFormError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSent, setIsSent] = useState(false);

    const validateEmail = (value) => {
        const trimmed = value.trim();
        if (!trimmed) {
            return "L'adresse e-mail est requise";
        }
        if (!EMAIL_REGEX.test(trimmed)) {
            return "Adresse e-mail invalide";
        }
        return "";
    };

    const sendResetLink = async () => {
        const trimmedEmail = email.trim();
        setFormError("");
        setIsSubmitting(true);

        try {
            await authService.forgotPassword({ email: trimmedEmail });
            setIsSent(true);
        } catch (err) {
            if (err?.errors?.email) {
                setEmailError(
                    Array.isArray(err.errors.email)
                        ? err.errors.email[0]
                        : err.errors.email
                );
            }
            setFormError(
                err?.message ||
                    "Impossible d'envoyer le lien de réinitialisation."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const error = validateEmail(email);
        setEmailError(error);

        if (error) {
            return;
        }

        await sendResetLink();
    };

    if (isSent) {
        return (
            <AuthLayout>
                <div className="forgot-sent-view">
                    <div className="forgot-mail-badge">
                        <MailIcon />
                    </div>

                    <h2 className="auth-title">Vérifiez votre boîte mail</h2>

                    <p className="auth-subtitle forgot-sent-text">
                        Si un compte existe pour{" "}
                        <strong>{email.trim()}</strong>, vous recevrez un lien
                        de réinitialisation valable 30 minutes.
                    </p>

                    {formError && (
                        <div className="auth-alert-error" role="alert">
                            <AlertIcon />
                            <span>{formError}</span>
                        </div>
                    )}

                    <Link
                        to="/login"
                        className="btn btn-outline forgot-outline-btn"
                    >
                        Retour à la connexion
                    </Link>

                    <p className="auth-footer">
                        Vous n'avez rien reçu ?{" "}
                        <button
                            type="button"
                            className="forgot-resend-btn"
                            onClick={sendResetLink}
                            disabled={isSubmitting}
                        >
                            {isSubmitting
                                ? "Envoi en cours..."
                                : "Renvoyer le lien"}
                        </button>
                    </p>
                </div>
            </AuthLayout>
        );
    }

    return (
        <AuthLayout>
            <div className="auth-header">
                <h2 className="auth-title">Mot de passe oublié ?</h2>
                <p className="auth-subtitle">
                    Saisissez l'adresse e-mail associée à votre compte. Nous
                    vous enverrons un lien pour réinitialiser votre mot de
                    passe.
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
                    value={email}
                    onChange={(e) => {
                        setEmail(e.target.value);
                        if (emailError) setEmailError("");
                        if (formError) setFormError("");
                    }}
                    error={emailError}
                />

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
                            Envoi en cours...
                        </>
                    ) : (
                        "Envoyer le lien de réinitialisation"
                    )}
                </Button>
            </form>

            <div className="forgot-back-wrap">
                <Link to="/login" className="forgot-back-link">
                    <ArrowLeftIcon />
                    <span>Retour à la connexion</span>
                </Link>
            </div>
        </AuthLayout>
    );
}

export default ForgotPassword;

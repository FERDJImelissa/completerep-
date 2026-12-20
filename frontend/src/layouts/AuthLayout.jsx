import { Link } from "react-router-dom";
import "./AuthLayout.css";

const FEATURES = [
    "Soldes calculés automatiquement",
    "Dettes simplifiées entre membres",
    "DZD, EUR et USD",
];

function LogoMark() {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H17a2 2 0 0 1 2 2v1H5.5a2.5 2.5 0 0 0-2.5 2.5v-3Z" />
            <path d="M3 9.5A2.5 2.5 0 0 1 5.5 7H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5.5A2.5 2.5 0 0 1 3 16.5v-7Z" />
            <path d="M16 13h2" />
        </svg>
    );
}

function CheckIcon() {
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

function AuthLayout({ children }) {
    return (
        <div className="auth-page">
            <aside className="auth-brand-panel">
                <Link to="/" className="auth-logo">
                    <span className="auth-logo-icon">
                        <LogoMark />
                    </span>
                    <span className="auth-logo-text">ColocDZ</span>
                </Link>

                <div className="auth-brand-content">
                    <h1 className="auth-brand-title">
                        Gérez vos dépenses partagées sans prise de tête.
                    </h1>

                    <ul className="auth-features-list">
                        {FEATURES.map((feature) => (
                            <li key={feature} className="auth-feature-item">
                                <span className="auth-feature-check">
                                    <CheckIcon />
                                </span>
                                <span>{feature}</span>
                            </li>
                        ))}
                    </ul>
                </div>

                <p className="auth-copyright">
                    © 2026 ColocDZ. Tous droits réservés.
                </p>
            </aside>

            <main className="auth-form-panel">
                <div className="auth-card">{children}</div>
            </main>
        </div>
    );
}

export default AuthLayout;

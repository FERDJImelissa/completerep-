import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "../../components/common/Button";
import "./Landing.css";

const NAV_LINKS = [
    { label: "Accueil", target: "accueil" },
    { label: "Fonctionnalités", target: "fonctionnalites" },
    { label: "Comment ça marche ?", target: "comment-ca-marche" },
];

const HERO_EXPENSES = [
    {
        title: "Courses Carrefour",
        meta: "Payé par Amine · 12 déc.",
        amount: "6 400 DZD",
    },
    {
        title: "Loyer décembre",
        meta: "Payé par Melissa · 1 déc.",
        amount: "60 000 DZD",
    },
    {
        title: "Facture Sonelgaz",
        meta: "Payé par Yacine · 28 nov.",
        amount: "4 850 DZD",
    },
];

const FEATURES = [
    {
        key: "groups",
        tone: "slate",
        title: "Gestion des groupes",
        description:
            "Créez des groupes, invitez vos colocataires et gérez les rôles en quelques clics.",
    },
    {
        key: "expenses",
        tone: "teal",
        title: "Partage des dépenses",
        description:
            "Répartition égale ou montants personnalisés, avec un ou plusieurs payeurs.",
    },
    {
        key: "balances",
        tone: "green",
        title: "Calcul automatique des soldes",
        description:
            "Chacun voit en temps réel ce qu'il doit et ce qu'il doit recevoir.",
    },
    {
        key: "debts",
        tone: "amber",
        title: "Simplification des dettes",
        description:
            "Moins de virements : ColocDZ réduit les remboursements au strict minimum.",
    },
    {
        key: "currency",
        tone: "red",
        title: "Gestion multi-devises",
        description:
            "Saisissez en EUR ou USD, la conversion en DZD est faite pour vous.",
    },
];

const STEPS = [
    {
        number: 1,
        title: "Créez votre groupe",
        description:
            "Donnez un nom à votre groupe et invitez vos colocataires par e-mail ou par code.",
    },
    {
        number: 2,
        title: "Ajoutez vos dépenses",
        description:
            "Enregistrez chaque achat, choisissez le mode de répartition et le ou les payeurs.",
    },
    {
        number: 3,
        title: "Visualisez les soldes",
        description:
            "Consultez qui doit quoi à qui, avec une simplification automatique des dettes.",
    },
    {
        number: 4,
        title: "Remboursez facilement",
        description:
            "Demandez ou confirmez un remboursement et gardez un historique clair.",
    },
];

const BENEFITS = [
    {
        key: "transparency",
        tone: "slate",
        title: "Transparence",
        description:
            "Chaque dépense et chaque remboursement est visible par tout le groupe.",
    },
    {
        key: "simplicity",
        tone: "teal",
        title: "Simplicité",
        description:
            "Une interface claire en français, prise en main en quelques minutes.",
    },
    {
        key: "time",
        tone: "amber",
        title: "Gain de temps",
        description:
            "Soldes et dettes calculés automatiquement, sans tableur.",
    },
    {
        key: "tracking",
        tone: "green",
        title: "Suivi des dépenses",
        description:
            "Historique complet, par groupe, par membre et par devise.",
    },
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

function CheckIcon({ size = 14 }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
        </svg>
    );
}

function ReceiptIcon() {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
            <path d="M8 7h8" />
            <path d="M8 11h8" />
            <path d="M8 15h5" />
        </svg>
    );
}

function StarBadgeIcon() {
    return (
        <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M12 2.5 14.9 6l4.5.2.9 4.4L23 14l-2.7 3.4-.9 4.4-4.5.2L12 21.5 9.1 22l-4.5-.2-.9-4.4L1 14l2.7-3.4.9-4.4L9.1 6Z" />
            <circle cx="12" cy="12" r="3" />
        </svg>
    );
}

function GoldStarCoin({ size = 44, className = "" }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 64 64"
            fill="none"
            className={className}
            aria-hidden="true"
        >
            <circle cx="32" cy="32" r="29" fill="#FBBF24" stroke="#D97706" strokeWidth="3" />
            <circle cx="32" cy="32" r="22" fill="#FDE68A" stroke="#F59E0B" strokeWidth="2" />
            <path
                d="M32 16 35.8 26.2 46.5 26.5 38 33 41 43.2 32 37 23 43.2 26 33 17.5 26.5 28.2 26.2Z"
                fill="#D97706"
                fillOpacity="0.45"
            />
            <circle cx="32" cy="32" r="4.5" fill="#FDE68A" />
        </svg>
    );
}

function FeatureIcon({ type }) {
    switch (type) {
        case "groups":
            return (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
            );
        case "expenses":
            return (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect width="20" height="12" x="2" y="6" rx="2" />
                    <circle cx="12" cy="12" r="2.5" />
                    <path d="M6 12h.01M18 12h.01" />
                </svg>
            );
        case "balances":
            return (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect width="16" height="20" x="4" y="2" rx="2" />
                    <path d="M8 6h8" />
                    <path d="M8 10h2M14 10h2M8 14h2M14 14h2M8 18h2M14 18h2" />
                </svg>
            );
        case "debts":
            return (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m17 2 4 4-4 4" />
                    <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
                    <path d="m7 22-4-4 4-4" />
                    <path d="M21 13v1a4 4 0 0 1-4 4H3" />
                </svg>
            );
        default:
            return (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M2 12h20" />
                    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z" />
                </svg>
            );
    }
}

function BenefitIcon({ type }) {
    switch (type) {
        case "transparency":
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
                </svg>
            );
        case "simplicity":
            return <CheckIcon size={17} />;
        case "time":
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 2" />
                </svg>
            );
        default:
            return <ReceiptIcon />;
    }
}

function RoommatesIllustration() {
    return (
        <svg
            viewBox="0 0 380 220"
            fill="none"
            className="why-illustration"
            aria-label="Illustration de colocataires partageant leurs dépenses"
            role="img"
        >
            {/* Soft arch background */}
            <path
                d="M42 184V100C42 46 86 18 140 18C194 18 238 46 238 100V184H42Z"
                fill="#E6F5F2"
            />
            <path
                d="M62 184V104C62 60 97 38 140 38C183 38 218 60 218 104V184"
                stroke="#2A9D8F"
                strokeWidth="2"
                strokeDasharray="4 7"
                strokeLinecap="round"
            />

            {/* Decorative 8-point teal star inside arch */}
            <g transform="translate(142 54)">
                <rect x="-10" y="-10" width="20" height="20" fill="#2A9D8F" transform="rotate(0)" />
                <rect x="-10" y="-10" width="20" height="20" fill="#2A9D8F" transform="rotate(45)" />
                <circle cx="0" cy="0" r="3" fill="#E6F5F2" />
            </g>

            {/* Small floating gold dot */}
            <circle cx="38" cy="40" r="5" fill="#FBBF24" />

            {/* Crescent moon */}
            <path
                d="M294 26A26 26 0 1 0 322 72A20 20 0 1 1 294 26Z"
                fill="#FDE68A"
            />

            {/* Person 1 (left - green shirt) */}
            <path d="M58 176C58 146 72 134 92 134C112 134 126 146 126 176V182H58V176Z" fill="#2A9D8F" />
            <circle cx="92" cy="112" r="20" fill="#F4C7A1" />
            <path d="M72 112C72 99 81 91 92 91C103 91 112 99 112 112C106 105 98 102 92 102C86 102 78 105 72 112Z" fill="#243B53" />

            {/* Person 2 (center - hijab / dark navy) */}
            <path d="M138 182V132C138 118 150 108 168 108C186 108 198 118 198 132V182H138Z" fill="#243B53" />
            <ellipse cx="168" cy="100" rx="28" ry="30" fill="#C45C3E" />
            <circle cx="168" cy="104" r="17" fill="#F1C29C" />
            <path d="M150 112C150 124 158 132 168 132C178 132 186 124 186 112V136C180 144 156 144 150 136V112Z" fill="#243B53" />

            {/* Person 3 (right - amber shirt) */}
            <path d="M214 182V168C214 146 228 134 248 134C268 134 282 146 282 168V182H214Z" fill="#F5B82E" />
            <circle cx="248" cy="110" r="20" fill="#B57A54" />
            <path d="M228 108C228 95 237 88 248 88C259 88 268 95 268 108C262 101 255 99 248 99C241 99 234 101 228 108Z" fill="#3B2A20" />

            {/* Receipt / ledger card on table */}
            <rect x="114" y="145" width="42" height="32" rx="4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
            <line x1="122" y1="156" x2="148" y2="156" stroke="#2A9D8F" strokeWidth="3" strokeLinecap="round" />
            <line x1="122" y1="164" x2="142" y2="164" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />

            {/* Coins on table */}
            <circle cx="204" cy="168" r="9" fill="#FBBF24" stroke="#D97706" strokeWidth="2" />
            <circle cx="220" cy="171" r="7" fill="#FDE68A" stroke="#F59E0B" strokeWidth="2" />

            {/* Decorative plant on right */}
            <path d="M318 176C312 152 316 124 334 108C342 132 338 158 326 176Z" fill="#2A9D8F" />
            <path d="M326 176C328 158 338 140 356 132C356 154 344 170 330 176Z" fill="#1F7A6F" />

            {/* Table surface & legs */}
            <rect x="28" y="176" width="308" height="12" rx="6" fill="#243B53" />
            <line x1="66" y1="188" x2="66" y2="210" stroke="#243B53" strokeWidth="8" strokeLinecap="round" />
            <line x1="298" y1="188" x2="298" y2="210" stroke="#243B53" strokeWidth="8" strokeLinecap="round" />
        </svg>
    );
}

function Landing() {
    const navigate = useNavigate();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const scrollToSection = (sectionId) => {
        setMobileMenuOpen(false);
        const target = document.getElementById(sectionId);
        if (target) {
            target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    };

    const handleBrandClick = (e) => {
        e.preventDefault();
        setMobileMenuOpen(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    return (
        <div className="landing-page">
            {/* Navigation Bar */}
            <header className="landing-navbar">
                <div className="landing-container landing-navbar-inner">
                    <Link
                        to="/"
                        className="landing-brand"
                        onClick={handleBrandClick}
                    >
                        <span className="landing-brand-icon">
                            <LogoMark />
                        </span>
                        <span className="landing-brand-name">ColocDZ</span>
                    </Link>

                    <nav className="landing-nav-links" aria-label="Navigation principale">
                        {NAV_LINKS.map((link, index) => (
                            <button
                                key={link.target}
                                type="button"
                                className={`landing-nav-link ${
                                    index === 0 ? "is-active" : ""
                                }`}
                                onClick={() => scrollToSection(link.target)}
                            >
                                {link.label}
                            </button>
                        ))}
                    </nav>

                    <div className="landing-nav-actions">
                        <Link to="/login" className="landing-login-link">
                            Connexion
                        </Link>
                        <Button
                            variant="primary"
                            size="small"
                            className="landing-nav-cta"
                            onClick={() => navigate("/register")}
                        >
                            Créer un compte
                        </Button>
                    </div>

                    <button
                        type="button"
                        className="landing-menu-toggle"
                        onClick={() => setMobileMenuOpen((prev) => !prev)}
                        aria-expanded={mobileMenuOpen}
                        aria-label={
                            mobileMenuOpen
                                ? "Fermer le menu"
                                : "Ouvrir le menu"
                        }
                    >
                        {mobileMenuOpen ? (
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                                <path d="M18 6 6 18M6 6l12 12" />
                            </svg>
                        ) : (
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                                <path d="M4 7h16M4 12h16M4 17h16" />
                            </svg>
                        )}
                    </button>
                </div>

                {mobileMenuOpen && (
                    <div className="landing-mobile-menu">
                        <div className="landing-mobile-links">
                            {NAV_LINKS.map((link) => (
                                <button
                                    key={link.target}
                                    type="button"
                                    className="landing-mobile-link"
                                    onClick={() => scrollToSection(link.target)}
                                >
                                    {link.label}
                                </button>
                            ))}
                        </div>
                        <div className="landing-mobile-actions">
                            <Link
                                to="/login"
                                className="btn btn-outline landing-mobile-btn"
                                onClick={() => setMobileMenuOpen(false)}
                            >
                                Connexion
                            </Link>
                            <Button
                                variant="primary"
                                className="landing-mobile-btn"
                                onClick={() => {
                                    setMobileMenuOpen(false);
                                    navigate("/register");
                                }}
                            >
                                Créer un compte
                            </Button>
                        </div>
                    </div>
                )}
            </header>

            <main>
                {/* Hero Section */}
                <section id="accueil" className="landing-hero">
                    <div className="hero-pattern-right" aria-hidden="true" />
                    <div className="hero-pattern-left" aria-hidden="true" />

                    <div className="landing-container landing-hero-grid">
                        <div className="hero-copy">
                            <div className="hero-pill">
                                <span className="hero-pill-icon">
                                    <StarBadgeIcon />
                                </span>
                                <span>
                                    Gratuit · Conçu pour les colocataires
                                    algériens
                                </span>
                            </div>

                            <h1 className="hero-title">
                                Les dépenses partagées, en toute{" "}
                                <span className="hero-title-accent">
                                    simplicité.
                                </span>
                            </h1>

                            <p className="hero-subtitle">
                                ColocDZ aide les colocataires, étudiants, amis
                                et groupes de voyage à suivre qui a payé quoi, à
                                calculer les soldes automatiquement et à se
                                rembourser sans prise de tête.
                            </p>

                            <div className="hero-actions">
                                <Button
                                    variant="secondary"
                                    size="medium"
                                    className="hero-cta-primary"
                                    onClick={() => navigate("/register")}
                                >
                                    Commencer gratuitement
                                </Button>
                                <Button
                                    variant="outline"
                                    size="medium"
                                    className="hero-cta-secondary"
                                    onClick={() =>
                                        scrollToSection("fonctionnalites")
                                    }
                                >
                                    Découvrir les fonctionnalités
                                </Button>
                            </div>

                            <ul className="hero-trust-list">
                                <li>
                                    <span className="hero-trust-check">
                                        <CheckIcon size={13} />
                                    </span>
                                    Sans carte bancaire
                                </li>
                                <li>
                                    <span className="hero-trust-check">
                                        <CheckIcon size={13} />
                                    </span>
                                    DZD, EUR et USD
                                </li>
                                <li>
                                    <span className="hero-trust-check">
                                        <CheckIcon size={13} />
                                    </span>
                                    Interface en français
                                </li>
                            </ul>
                        </div>

                        <div className="hero-visual">
                            <div className="hero-preview-frame">
                                <GoldStarCoin
                                    size={34}
                                    className="hero-coin hero-coin-top-sm"
                                />
                                <GoldStarCoin
                                    size={52}
                                    className="hero-coin hero-coin-top-lg"
                                />
                                <GoldStarCoin
                                    size={42}
                                    className="hero-coin hero-coin-bottom"
                                />

                                <div className="hero-preview-card">
                                    <div className="preview-header">
                                        <span className="preview-title">
                                            Colocation Alger
                                        </span>
                                        <span className="preview-members-badge">
                                            4 membres
                                        </span>
                                    </div>

                                    <div className="preview-stats">
                                        <div className="preview-stat preview-stat-neutral">
                                            <span className="preview-stat-label">
                                                Total des dépenses
                                            </span>
                                            <strong className="preview-stat-value">
                                                124 650 DZD
                                            </strong>
                                        </div>
                                        <div className="preview-stat preview-stat-positive">
                                            <span className="preview-stat-label">
                                                Vous recevez
                                            </span>
                                            <strong className="preview-stat-value">
                                                + 4 250 DZD
                                            </strong>
                                        </div>
                                        <div className="preview-stat preview-stat-negative">
                                            <span className="preview-stat-label">
                                                Vous devez
                                            </span>
                                            <strong className="preview-stat-value">
                                                − 1 500 DZD
                                            </strong>
                                        </div>
                                    </div>

                                    <ul className="preview-expenses">
                                        {HERO_EXPENSES.map((expense) => (
                                            <li
                                                key={expense.title}
                                                className="preview-expense-row"
                                            >
                                                <span className="preview-expense-icon">
                                                    <ReceiptIcon />
                                                </span>
                                                <div className="preview-expense-info">
                                                    <span className="preview-expense-title">
                                                        {expense.title}
                                                    </span>
                                                    <span className="preview-expense-meta">
                                                        {expense.meta}
                                                    </span>
                                                </div>
                                                <span className="preview-expense-amount">
                                                    {expense.amount}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>

                                    <div className="preview-confirmation">
                                        <span className="preview-confirmation-icon">
                                            <CheckIcon size={13} />
                                        </span>
                                        <span>
                                            Sarah a confirmé votre remboursement
                                            de 1 500 DZD.
                                        </span>
                                    </div>
                                </div>

                                <div className="hero-floating-status">
                                    <span className="hero-status-dot" />
                                    <span>Tout le monde est à jour</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="hero-pattern-border" aria-hidden="true" />
                </section>

                {/* Features Section */}
                <section
                    id="fonctionnalites"
                    className="landing-section landing-features"
                >
                    <div className="landing-container">
                        <div className="section-heading">
                            <span className="section-eyebrow">
                                Fonctionnalités
                            </span>
                            <h2 className="section-title">
                                Tout ce qu'il faut pour partager sereinement
                            </h2>
                            <p className="section-subtitle">
                                Des outils simples, pensés pour la vie en
                                colocation et les budgets partagés.
                            </p>
                        </div>

                        <div className="features-grid">
                            {FEATURES.map((feature) => (
                                <article
                                    key={feature.key}
                                    className="feature-card"
                                >
                                    <div
                                        className={`icon-box icon-box-${feature.tone}`}
                                    >
                                        <FeatureIcon type={feature.key} />
                                    </div>
                                    <h3 className="feature-card-title">
                                        {feature.title}
                                    </h3>
                                    <p className="feature-card-desc">
                                        {feature.description}
                                    </p>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                {/* How It Works Section */}
                <section
                    id="comment-ca-marche"
                    className="landing-section landing-how"
                >
                    <div className="landing-container">
                        <div className="section-heading">
                            <span className="section-eyebrow">
                                Comment ça marche ?
                            </span>
                            <h2 className="section-title">
                                Quatre étapes, zéro prise de tête
                            </h2>
                        </div>

                        <div className="steps-grid">
                            {STEPS.map((step) => (
                                <article key={step.number} className="step-card">
                                    <span className="step-number">
                                        {step.number}
                                    </span>
                                    <h3 className="step-card-title">
                                        {step.title}
                                    </h3>
                                    <p className="step-card-desc">
                                        {step.description}
                                    </p>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Benefits / Why ColocDZ Section */}
                <section className="landing-section landing-why">
                    <div className="landing-container why-grid">
                        <div className="why-copy">
                            <span className="section-eyebrow">
                                Pourquoi ColocDZ
                            </span>
                            <h2 className="section-title why-title">
                                Des comptes clairs, une colocation apaisée
                            </h2>
                            <p className="section-subtitle why-subtitle">
                                Fini les calculs approximatifs et les rappels
                                gênants. Tout le monde garde la même vision de
                                la situation.
                            </p>

                            <RoommatesIllustration />
                        </div>

                        <div className="benefits-grid">
                            {BENEFITS.map((benefit) => (
                                <article
                                    key={benefit.key}
                                    className="benefit-card"
                                >
                                    <div
                                        className={`icon-box icon-box-sm icon-box-${benefit.tone}`}
                                    >
                                        <BenefitIcon type={benefit.key} />
                                    </div>
                                    <div className="benefit-card-body">
                                        <h3 className="benefit-card-title">
                                            {benefit.title}
                                        </h3>
                                        <p className="benefit-card-desc">
                                            {benefit.description}
                                        </p>
                                    </div>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                {/* CTA Banner Section */}
                <section className="landing-cta-section">
                    <div className="landing-container">
                        <div className="landing-cta-banner">
                            <div className="cta-pattern" aria-hidden="true" />
                            <div className="cta-circle cta-circle-left" aria-hidden="true" />
                            <div className="cta-circle cta-circle-right" aria-hidden="true" />

                            <div className="cta-content">
                                <h2 className="cta-title">
                                    Prêt à simplifier vos comptes ?
                                </h2>
                                <p className="cta-subtitle">
                                    Créez votre groupe gratuitement et ajoutez
                                    votre première dépense en moins d'une
                                    minute.
                                </p>

                                <div className="cta-actions">
                                    <Button
                                        variant="outline"
                                        className="cta-btn-white"
                                        onClick={() => navigate("/register")}
                                    >
                                        Créer un compte gratuit
                                    </Button>
                                    <Button
                                        variant="outline"
                                        className="cta-btn-ghost"
                                        onClick={() => navigate("/login")}
                                    >
                                        Se connecter
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </main>

            {/* Footer */}
            <footer className="landing-footer">
                <div className="footer-pattern-strip" aria-hidden="true" />
                <div className="landing-container">
                    <div className="footer-grid">
                        <div className="footer-brand-col">
                            <Link
                                to="/"
                                className="landing-brand footer-brand"
                                onClick={handleBrandClick}
                            >
                                <span className="landing-brand-icon footer-brand-icon">
                                    <LogoMark />
                                </span>
                                <span className="landing-brand-name footer-brand-name">
                                    ColocDZ
                                </span>
                            </Link>
                            <p className="footer-tagline">
                                La façon la plus simple de partager vos dépenses
                                entre colocataires, amis et voyageurs.
                            </p>
                        </div>

                        <div className="footer-col">
                            <h3 className="footer-col-title">Navigation</h3>
                            <ul className="footer-links">
                                <li>
                                    <button
                                        type="button"
                                        className="footer-link"
                                        onClick={() =>
                                            scrollToSection("accueil")
                                        }
                                    >
                                        Accueil
                                    </button>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        className="footer-link"
                                        onClick={() =>
                                            scrollToSection("fonctionnalites")
                                        }
                                    >
                                        Fonctionnalités
                                    </button>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        className="footer-link"
                                        onClick={() =>
                                            scrollToSection("comment-ca-marche")
                                        }
                                    >
                                        Comment ça marche ?
                                    </button>
                                </li>
                                <li>
                                    <Link to="/login" className="footer-link">
                                        Connexion
                                    </Link>
                                </li>
                            </ul>
                        </div>

                        <div className="footer-col">
                            <h3 className="footer-col-title">Contact</h3>
                            <ul className="footer-links">
                                <li>
                                    <a
                                        href="mailto:contact@colocdz.dz"
                                        className="footer-link"
                                    >
                                        contact@colocdz.dz
                                    </a>
                                </li>
                                <li>
                                    <a
                                        href="tel:+213555123456"
                                        className="footer-link"
                                    >
                                        +213 555 12 34 56
                                    </a>
                                </li>
                                <li className="footer-text-item">
                                    Alger, Algérie
                                </li>
                            </ul>
                        </div>
                    </div>

                    <div className="footer-bottom">
                        <span>© 2026 ColocDZ. Tous droits réservés.</span>
                        <span>Conditions d'utilisation · Confidentialité</span>
                    </div>
                </div>
            </footer>
        </div>
    );
}

export default Landing;

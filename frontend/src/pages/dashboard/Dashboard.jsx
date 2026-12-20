import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AppLayout from "../../layouts/AppLayout";
import Badge from "../../components/common/Badge";
import Button from "../../components/common/Button";
import GroupCard from "../../components/groups/GroupCard";
import CreateGroupModal from "../../components/groups/CreateGroupModal";
import { useAuth } from "../../hooks/useAuth";
import { useGroups } from "../../context/GroupsContext";
import "./Dashboard.css";

const MONTHLY_EXPENSES = [
    { month: "Oct", value: "62 k", height: 64, active: false },
    { month: "Nov", value: "71 k", height: 73, active: false },
    { month: "Déc", value: "94 k", height: 96, active: false },
    { month: "Jan", value: "68 k", height: 70, active: false },
    { month: "Fév", value: "77 k", height: 79, active: false },
    { month: "Mar", value: "86 k", height: 88, active: true },
];

const CATEGORIES = [
    { label: "Logement", percent: "52 %", color: "#243B53" },
    { label: "Courses", percent: "24 %", color: "#2A9D8F" },
    { label: "Factures", percent: "14 %", color: "#F59E0B" },
    { label: "Loisirs", percent: "10 %", color: "#94A3B8" },
];

const RECENT_ACTIVITY = [
    {
        id: "act-1",
        type: "cart",
        tone: "slate",
        title: "Courses — Ouedkniss Market",
        subtitle: "Colocation Hydra · Aujourd'hui · par Amine",
        badgeText: "Dépense",
        badgeVariant: "neutral",
        amount: "3 000 DZD",
        amountSub: "Votre part : 750 DZD",
        amountTone: "default",
    },
    {
        id: "act-2",
        type: "swap",
        tone: "green",
        title: "Virement de Sarah",
        subtitle: "Colocation Hydra · Hier",
        badgeText: "Confirmé",
        badgeVariant: "success",
        amount: "+ 1 500 DZD",
        amountSub: "Remboursement confirmé",
        amountTone: "positive",
    },
    {
        id: "act-3",
        type: "plane",
        tone: "teal",
        title: "Billets Alger → Oran",
        subtitle: "Voyage Oran — Août · 10 mars · par Yacine",
        badgeText: "EUR",
        badgeVariant: "neutral",
        amount: "210 EUR",
        amountSub: "≈ 30 450 DZD · taux 145",
        amountTone: "default",
    },
    {
        id: "act-4",
        type: "swap",
        tone: "amber",
        title: "Remboursement déclaré à Yacine",
        subtitle: "Étudiants ESTIN · 9 mars",
        badgeText: "En attente",
        badgeVariant: "warning",
        amount: "800 DZD",
        amountSub: "En attente de confirmation",
        amountTone: "default",
    },
];

function ActivityItemIcon({ type }) {
    if (type === "cart") {
        return (
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="8" cy="21" r="1" />
                <circle cx="19" cy="21" r="1" />
                <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
            </svg>
        );
    }

    if (type === "plane") {
        return (
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
            </svg>
        );
    }

    return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m17 2 4 4-4 4" />
            <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
            <path d="m7 22-4-4 4-4" />
            <path d="M21 13v1a4 4 0 0 1-4 4H3" />
        </svg>
    );
}

function Dashboard() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const { groups, addGroup } = useGroups();

    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [pendingInvitation, setPendingInvitation] = useState(true);
    const [pendingReimbursement, setPendingReimbursement] = useState(true);

    const firstName =
        user?.first_name ||
        (user?.name ? user.name.split(" ")[0] : null) ||
        "Melissa";

    const pendingActionsCount =
        (pendingInvitation ? 1 : 0) + (pendingReimbursement ? 1 : 0) + 1;

    const recentGroups = groups.slice(0, 3);

    return (
        <AppLayout breadcrumb="Accueil" pageTitle="Tableau de bord">
            <div className="dashboard-page">
                {/* Welcome Header */}
                <section className="dashboard-welcome">
                    <div>
                        <h1 className="dashboard-welcome-title">
                            Bonjour, {firstName}
                        </h1>
                        <p className="dashboard-welcome-subtitle">
                            Voici où en sont vos comptes : ce que vous devez, ce
                            qu'on vous doit et ce qui reste à confirmer.
                        </p>
                    </div>

                    <Button
                        variant="secondary"
                        onClick={() => setIsCreateOpen(true)}
                    >
                        + Créer un groupe
                    </Button>
                </section>

                {/* 4 Summary Cards */}
                <section
                    className="dashboard-summary-grid"
                    aria-label="Résumé financier"
                >
                    <article className="summary-card">
                        <div className="summary-card-head">
                            <span className="summary-icon tone-red">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M7 17 17 7" />
                                    <path d="M7 7h10v10" />
                                </svg>
                            </span>
                            <span className="summary-label">Total à payer</span>
                        </div>
                        <strong className="summary-value is-danger">
                            9 800 DZD
                        </strong>
                        <span className="summary-meta">
                            À rembourser dans 1 groupe
                        </span>
                    </article>

                    <article className="summary-card">
                        <div className="summary-card-head">
                            <span className="summary-icon tone-green">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M17 7 7 17" />
                                    <path d="M17 17H7V7" />
                                </svg>
                            </span>
                            <span className="summary-label">
                                Total à recevoir
                            </span>
                        </div>
                        <strong className="summary-value is-success">
                            5 450 DZD
                        </strong>
                        <span className="summary-meta">
                            À recevoir dans 2 groupes
                        </span>
                    </article>

                    <article className="summary-card">
                        <div className="summary-card-head">
                            <span className="summary-icon tone-slate">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="m17 2 4 4-4 4" />
                                    <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
                                    <path d="m7 22-4-4 4-4" />
                                    <path d="M21 13v1a4 4 0 0 1-4 4H3" />
                                </svg>
                            </span>
                            <span className="summary-label">Solde net</span>
                        </div>
                        <strong className="summary-value is-danger">
                            − 4 350 DZD
                        </strong>
                        <span className="summary-meta">
                            À payer moins à recevoir
                        </span>
                    </article>

                    <article className="summary-card">
                        <div className="summary-card-head">
                            <span className="summary-icon tone-teal">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <rect width="18" height="14" x="3" y="5" rx="2" />
                                    <path d="M3 10h18" />
                                </svg>
                            </span>
                            <span className="summary-label">
                                Dépenses du mois
                            </span>
                        </div>
                        <strong className="summary-value">86 300 DZD</strong>
                        <span className="summary-meta">
                            + 12 % par rapport à février
                        </span>
                    </article>
                </section>

                {/* Charts Row */}
                <section className="dashboard-charts-grid">
                    <article className="dashboard-panel">
                        <div className="panel-header">
                            <h2 className="panel-title">
                                Dépenses dans le temps
                            </h2>
                            <Badge variant="neutral" size="small">
                                6 derniers mois
                            </Badge>
                        </div>

                        <div className="bar-chart">
                            {MONTHLY_EXPENSES.map((item) => (
                                <div key={item.month} className="bar-col">
                                    <span className="bar-value">
                                        {item.value}
                                    </span>
                                    <div className="bar-track">
                                        <div
                                            className={`bar-fill ${
                                                item.active ? "is-active" : ""
                                            }`}
                                            style={{
                                                height: `${item.height}%`,
                                            }}
                                        />
                                    </div>
                                    <span
                                        className={`bar-label ${
                                            item.active ? "is-active" : ""
                                        }`}
                                    >
                                        {item.month}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </article>

                    <article className="dashboard-panel">
                        <div className="panel-header">
                            <h2 className="panel-title">Par catégorie</h2>
                        </div>

                        <div className="donut-layout">
                            <div className="donut-wrap">
                                <svg
                                    viewBox="0 0 120 120"
                                    className="donut-svg"
                                    aria-label="Répartition par catégorie : 86 300 DZD"
                                    role="img"
                                >
                                    <circle
                                        cx="60"
                                        cy="60"
                                        r="46"
                                        fill="none"
                                        stroke="#243B53"
                                        strokeWidth="16"
                                        strokeDasharray="150.3 289"
                                        strokeDashoffset="72"
                                    />
                                    <circle
                                        cx="60"
                                        cy="60"
                                        r="46"
                                        fill="none"
                                        stroke="#2A9D8F"
                                        strokeWidth="16"
                                        strokeDasharray="69.4 289"
                                        strokeDashoffset="-78.3"
                                    />
                                    <circle
                                        cx="60"
                                        cy="60"
                                        r="46"
                                        fill="none"
                                        stroke="#F59E0B"
                                        strokeWidth="16"
                                        strokeDasharray="40.5 289"
                                        strokeDashoffset="-147.7"
                                    />
                                    <circle
                                        cx="60"
                                        cy="60"
                                        r="46"
                                        fill="none"
                                        stroke="#94A3B8"
                                        strokeWidth="16"
                                        strokeDasharray="28.9 289"
                                        strokeDashoffset="-188.2"
                                    />
                                </svg>
                                <div className="donut-center">
                                    <strong>86 300</strong>
                                    <span>DZD</span>
                                </div>
                            </div>

                            <ul className="donut-legend">
                                {CATEGORIES.map((cat) => (
                                    <li key={cat.label}>
                                        <span
                                            className="legend-dot"
                                            style={{
                                                backgroundColor: cat.color,
                                            }}
                                        />
                                        <span className="legend-name">
                                            {cat.label}
                                        </span>
                                        <strong className="legend-pct">
                                            {cat.percent}
                                        </strong>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </article>
                </section>

                {/* Recent Activity & Quick Actions */}
                <section className="dashboard-activity-grid">
                    <article className="dashboard-panel">
                        <div className="panel-header">
                            <h2 className="panel-title">Activité récente</h2>
                            <Link to="/groups" className="panel-link">
                                Voir toute l'activité
                            </Link>
                        </div>

                        <ul className="activity-list">
                            {RECENT_ACTIVITY.map((item) => (
                                <li key={item.id} className="activity-row">
                                    <span
                                        className={`activity-icon tone-${item.tone}`}
                                    >
                                        <ActivityItemIcon type={item.type} />
                                    </span>

                                    <div className="activity-main">
                                        <span className="activity-title">
                                            {item.title}
                                        </span>
                                        <span className="activity-sub">
                                            {item.subtitle}
                                        </span>
                                    </div>

                                    <Badge
                                        variant={item.badgeVariant}
                                        size="small"
                                    >
                                        {item.badgeText}
                                    </Badge>

                                    <div className="activity-amount-col">
                                        <strong
                                            className={`activity-amount ${
                                                item.amountTone === "positive"
                                                    ? "is-positive"
                                                    : ""
                                            }`}
                                        >
                                            {item.amount}
                                        </strong>
                                        <span className="activity-amount-sub">
                                            {item.amountSub}
                                        </span>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </article>

                    <article className="dashboard-panel">
                        <div className="panel-header">
                            <h2 className="panel-title">À traiter</h2>
                            <span className="actions-count-pill">
                                {pendingActionsCount} actions
                            </span>
                        </div>

                        <div className="quick-actions-list">
                            {pendingInvitation && (
                                <div className="quick-action-card is-highlighted">
                                    <div className="quick-action-row">
                                        <span className="quick-action-icon tone-teal">
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                <rect width="20" height="16" x="2" y="4" rx="2" />
                                                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                                            </svg>
                                        </span>
                                        <div>
                                            <strong className="quick-action-title">
                                                Invitation : Voyage Oran — Août
                                            </strong>
                                            <p className="quick-action-desc">
                                                Invité par Yacine · expire dans
                                                3 jours
                                            </p>
                                        </div>
                                    </div>

                                    <div className="quick-action-buttons">
                                        <Button
                                            variant="secondary"
                                            size="small"
                                            onClick={() =>
                                                setPendingInvitation(false)
                                            }
                                        >
                                            Accepter
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="small"
                                            onClick={() =>
                                                setPendingInvitation(false)
                                            }
                                        >
                                            Refuser
                                        </Button>
                                    </div>
                                </div>
                            )}

                            {pendingReimbursement && (
                                <div className="quick-action-card">
                                    <div className="quick-action-row">
                                        <span className="quick-action-icon tone-amber">
                                            <ActivityItemIcon type="swap" />
                                        </span>
                                        <div>
                                            <strong className="quick-action-title">
                                                Remboursement à confirmer
                                            </strong>
                                            <p className="quick-action-desc">
                                                Yacine indique vous avoir payé
                                                3 100 DZD
                                            </p>
                                        </div>
                                    </div>

                                    <div className="quick-action-buttons">
                                        <Button
                                            variant="secondary"
                                            size="small"
                                            onClick={() =>
                                                setPendingReimbursement(false)
                                            }
                                        >
                                            Confirmer la réception
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="small"
                                            onClick={() =>
                                                setPendingReimbursement(false)
                                            }
                                        >
                                            Refuser
                                        </Button>
                                    </div>
                                </div>
                            )}

                            <div className="quick-action-card">
                                <div className="quick-action-row">
                                    <span className="quick-action-icon tone-slate">
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                                            <circle cx="9" cy="7" r="4" />
                                        </svg>
                                    </span>
                                    <div>
                                        <strong className="quick-action-title">
                                            Nouveau membre
                                        </strong>
                                        <p className="quick-action-desc">
                                            Lina a rejoint Étudiants ESTIN
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </article>
                </section>

                {/* Recent Groups Section */}
                <section className="dashboard-groups-section">
                    <div className="dashboard-groups-header">
                        <h2 className="dashboard-groups-title">Mes groupes</h2>
                        <Link to="/groups" className="dashboard-groups-link">
                            → Voir tous les groupes
                        </Link>
                    </div>

                    <div className="dashboard-groups-grid">
                        {recentGroups.map((group) => (
                            <GroupCard
                                key={group.id}
                                group={group}
                                onOpen={() => navigate("/groups")}
                            />
                        ))}
                    </div>
                </section>
            </div>

            <CreateGroupModal
                isOpen={isCreateOpen}
                onClose={() => setIsCreateOpen(false)}
                onCreateGroup={addGroup}
            />
        </AppLayout>
    );
}

export default Dashboard;

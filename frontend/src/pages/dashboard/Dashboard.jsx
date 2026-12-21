import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AppLayout from "../../layouts/AppLayout";
import Badge from "../../components/common/Badge";
import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import Loading from "../../components/common/Loading";
import GroupCard from "../../components/groups/GroupCard";
import CreateGroupModal from "../../components/groups/CreateGroupModal";
import { useAuth } from "../../hooks/useAuth";
import { useGroups } from "../../context/GroupsContext";
import dashboardService from "../../services/dashboardService";
import financeService from "../../services/financeService";
import "./Dashboard.css";

function formatDzd(value) {
    const num = Number(value || 0);
    return `${num.toLocaleString("fr-FR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })} DZD`;
}

function formatCompactDzd(value) {
    const num = Number(value || 0);
    if (num >= 1000) {
        return `${Math.round(num / 1000)} k`;
    }
    return `${Math.round(num)}`;
}

function formatActivityRow(log) {
    const actor = log.actor_name || "Un membre";
    const meta = log.metadata || {};
    const groupName = log.group_name || "Groupe";
    const dateLabel = log.created_at
        ? new Date(log.created_at).toLocaleDateString("fr-FR", {
              day: "numeric",
              month: "short",
          })
        : "";

    switch (log.action) {
        case "expense.created":
            return {
                id: log.id,
                type: "cart",
                tone: "slate",
                title: meta.title || "Nouvelle dépense",
                subtitle: `${groupName} · ${dateLabel} · par ${actor}`,
                badgeText: "Dépense",
                badgeVariant: "neutral",
                amount: `${meta.amount || "0.00"} ${meta.currency || "DZD"}`,
                amountSub:
                    meta.currency && meta.currency !== "DZD"
                        ? `≈ ${meta.amount_dzd || "0.00"} DZD`
                        : "Dépense ajoutée",
                amountTone: "default",
                groupId: log.group_id,
            };
        case "expense.updated":
            return {
                id: log.id,
                type: "cart",
                tone: "amber",
                title: `${meta.title || "Dépense"} (modifiée)`,
                subtitle: `${groupName} · ${dateLabel} · par ${actor}`,
                badgeText: "Modifiée",
                badgeVariant: "warning",
                amount: `${meta.new_amount_dzd || "0.00"} DZD`,
                amountSub: "Montant mis à jour",
                amountTone: "default",
                groupId: log.group_id,
            };
        case "expense.deleted":
            return {
                id: log.id,
                type: "cart",
                tone: "slate",
                title: `${meta.title || "Dépense"} (supprimée)`,
                subtitle: `${groupName} · ${dateLabel} · par ${actor}`,
                badgeText: "Supprimée",
                badgeVariant: "neutral",
                amount: `${meta.amount || "0.00"} ${meta.currency || "DZD"}`,
                amountSub: "Supprimée",
                amountTone: "default",
                groupId: log.group_id,
            };
        case "settlement.completed":
            return {
                id: log.id,
                type: "swap",
                tone: "green",
                title: `Remboursement confirmé`,
                subtitle: `${groupName} · ${dateLabel} · par ${actor}`,
                badgeText: "Confirmé",
                badgeVariant: "success",
                amount: `+ ${meta.amount_dzd || "0.00"} DZD`,
                amountSub: "Remboursement validé",
                amountTone: "positive",
                groupId: log.group_id,
            };
        case "settlement.declared":
            return {
                id: log.id,
                type: "swap",
                tone: "amber",
                title: `Remboursement déclaré à ${meta.to_user_name || "un membre"}`,
                subtitle: `${groupName} · ${dateLabel}`,
                badgeText: "En attente",
                badgeVariant: "warning",
                amount: `${meta.amount || "0.00"} ${meta.currency || "DZD"}`,
                amountSub: "En attente de confirmation",
                amountTone: "default",
                groupId: log.group_id,
            };
        case "settlement.refused":
            return {
                id: log.id,
                type: "swap",
                tone: "amber",
                title: `Remboursement refusé`,
                subtitle: `${groupName} · ${dateLabel} · par ${actor}`,
                badgeText: "Refusé",
                badgeVariant: "danger",
                amount: `${meta.amount_dzd || "0.00"} DZD`,
                amountSub: "Dette inchangée",
                amountTone: "default",
                groupId: log.group_id,
            };
        default:
            return {
                id: log.id,
                type: "swap",
                tone: "teal",
                title:
                    log.action === "member.joined"
                        ? `${meta.user_name || actor} a rejoint le groupe`
                        : log.action === "group.created"
                          ? `Groupe « ${meta.name || groupName} » créé`
                          : `${actor} · ${log.action}`,
                subtitle: `${groupName} · ${dateLabel}`,
                badgeText: "Groupe",
                badgeVariant: "neutral",
                amount: "",
                amountSub: "",
                amountTone: "default",
                groupId: log.group_id,
            };
    }
}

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
    const { addGroup } = useGroups();

    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [dashboard, setDashboard] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");
    const [respondingId, setRespondingId] = useState(null);
    const [actionFeedback, setActionFeedback] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);

    const refreshDashboard = useCallback(() => {
        setIsLoading(true);
        setError("");
        setReloadKey((prev) => prev + 1);
    }, []);

    useEffect(() => {
        let isMounted = true;

        async function load() {
            try {
                const data = await dashboardService.getDashboard();
                if (isMounted) {
                    setDashboard(data);
                    setError("");
                }
            } catch (err) {
                if (isMounted) {
                    setError(
                        err?.message ||
                            "Impossible de charger les données du tableau de bord."
                    );
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        }

        load();

        return () => {
            isMounted = false;
        };
    }, [reloadKey]);

    const handleSettlementResponse = async (settlement, action) => {
        setRespondingId(settlement.id);
        setActionFeedback(null);
        try {
            if (action === "confirm") {
                await financeService.confirmSettlement(
                    settlement.group_id,
                    settlement.id
                );
                setActionFeedback({
                    type: "success",
                    message: "Remboursement confirmé.",
                });
            } else {
                await financeService.refuseSettlement(
                    settlement.group_id,
                    settlement.id
                );
                setActionFeedback({
                    type: "success",
                    message: "Remboursement refusé.",
                });
            }
            refreshDashboard();
        } catch (err) {
            setActionFeedback({
                type: "error",
                message:
                    err?.message || "Impossible de traiter ce remboursement.",
            });
        } finally {
            setRespondingId(null);
        }
    };

    const handleCreateGroup = async (groupInput) => {
        const created = await addGroup(groupInput);
        refreshDashboard();
        return created;
    };

    const firstName =
        user?.first_name ||
        (user?.name ? user.name.split(" ")[0] : null) ||
        "Utilisateur";

    const summary = dashboard?.summary || {
        total_to_pay_dzd: "0.00",
        total_to_receive_dzd: "0.00",
        net_balance_dzd: "0.00",
        total_paid_dzd: "0.00",
        month_expenses_dzd: "0.00",
        groups_to_pay_count: 0,
        groups_to_receive_count: 0,
    };

    const monthlyExpenses = dashboard?.monthly_expenses || [];
    const categories = useMemo(
        () => dashboard?.categories || [],
        [dashboard?.categories]
    );
    const pendingSettlements = dashboard?.pending_settlements || [];
    const recentGroups = dashboard?.groups || [];

    const recentActivity = useMemo(
        () => (dashboard?.recent_activity || []).map(formatActivityRow),
        [dashboard?.recent_activity]
    );

    const donutSegments = useMemo(() => {
        const circumference = 2 * Math.PI * 46; // ~289.03
        return categories.reduce(
            (acc, cat) => {
                const pct = Number(cat.percent || 0);
                const len = (pct / 100) * circumference;
                const dashOffset = -acc.offset;
                acc.items.push({
                    ...cat,
                    dashArray: `${len.toFixed(1)} ${circumference.toFixed(1)}`,
                    dashOffset: dashOffset.toFixed(1),
                });
                acc.offset += len;
                return acc;
            },
            { items: [], offset: 0 }
        ).items;
    }, [categories]);

    const netValue = Number(summary.net_balance_dzd || 0);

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

                {actionFeedback && (
                    <div
                        className={`group-feedback-banner is-${actionFeedback.type}`}
                        role="alert"
                    >
                        <span>{actionFeedback.message}</span>
                        <button
                            type="button"
                            className="group-feedback-close"
                            onClick={() => setActionFeedback(null)}
                            aria-label="Fermer"
                        >
                            ×
                        </button>
                    </div>
                )}

                {isLoading && !dashboard ? (
                    <Loading text="Chargement de votre tableau de bord..." />
                ) : error && !dashboard ? (
                    <section className="dashboard-panel">
                        <EmptyState
                            title="Erreur de chargement"
                            description={error}
                            action={
                                <Button
                                    variant="secondary"
                                    onClick={refreshDashboard}
                                >
                                    Réessayer
                                </Button>
                            }
                        />
                    </section>
                ) : (
                    <>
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
                                    <span className="summary-label">
                                        Total à payer
                                    </span>
                                </div>
                                <strong className="summary-value is-danger">
                                    {formatDzd(summary.total_to_pay_dzd)}
                                </strong>
                                <span className="summary-meta">
                                    À rembourser dans{" "}
                                    {summary.groups_to_pay_count} groupe(s)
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
                                    {formatDzd(summary.total_to_receive_dzd)}
                                </strong>
                                <span className="summary-meta">
                                    À recevoir dans{" "}
                                    {summary.groups_to_receive_count} groupe(s)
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
                                    <span className="summary-label">
                                        Solde net
                                    </span>
                                </div>
                                <strong
                                    className={`summary-value ${
                                        netValue > 0
                                            ? "is-success"
                                            : netValue < 0
                                              ? "is-danger"
                                              : ""
                                    }`}
                                >
                                    {netValue > 0
                                        ? `+ ${formatDzd(netValue)}`
                                        : netValue < 0
                                          ? `− ${formatDzd(Math.abs(netValue))}`
                                          : "0,00 DZD"}
                                </strong>
                                <span className="summary-meta">
                                    Total payé :{" "}
                                    {formatDzd(summary.total_paid_dzd)}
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
                                <strong className="summary-value">
                                    {formatDzd(summary.month_expenses_dzd)}
                                </strong>
                                <span className="summary-meta">
                                    Sur l'ensemble de vos groupes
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
                                    {monthlyExpenses.map((item) => (
                                        <div
                                            key={item.month}
                                            className="bar-col"
                                        >
                                            <span className="bar-value">
                                                {formatCompactDzd(
                                                    item.total_dzd
                                                )}
                                            </span>
                                            <div className="bar-track">
                                                <div
                                                    className={`bar-fill ${
                                                        item.active
                                                            ? "is-active"
                                                            : ""
                                                    }`}
                                                    style={{
                                                        height: `${item.height}%`,
                                                    }}
                                                />
                                            </div>
                                            <span
                                                className={`bar-label ${
                                                    item.active
                                                        ? "is-active"
                                                        : ""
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
                                    <h2 className="panel-title">
                                        Par catégorie (mois en cours)
                                    </h2>
                                </div>

                                {categories.length === 0 ? (
                                    <EmptyState
                                        title="Aucune dépense ce mois-ci"
                                        description="La répartition par catégorie apparaîtra dès qu'une dépense sera enregistrée ce mois."
                                    />
                                ) : (
                                    <div className="donut-layout">
                                        <div className="donut-wrap">
                                            <svg
                                                viewBox="0 0 120 120"
                                                className="donut-svg"
                                                aria-label={`Répartition par catégorie : ${formatDzd(summary.month_expenses_dzd)}`}
                                                role="img"
                                            >
                                                {donutSegments.map((seg) => (
                                                    <circle
                                                        key={seg.label}
                                                        cx="60"
                                                        cy="60"
                                                        r="46"
                                                        fill="none"
                                                        stroke={seg.color}
                                                        strokeWidth="16"
                                                        strokeDasharray={
                                                            seg.dashArray
                                                        }
                                                        strokeDashoffset={
                                                            seg.dashOffset
                                                        }
                                                    />
                                                ))}
                                            </svg>
                                            <div className="donut-center">
                                                <strong>
                                                    {Math.round(
                                                        Number(
                                                            summary.month_expenses_dzd ||
                                                                0
                                                        )
                                                    ).toLocaleString("fr-FR")}
                                                </strong>
                                                <span>DZD</span>
                                            </div>
                                        </div>

                                        <ul className="donut-legend">
                                            {categories.map((cat) => (
                                                <li key={cat.label}>
                                                    <span
                                                        className="legend-dot"
                                                        style={{
                                                            backgroundColor:
                                                                cat.color,
                                                        }}
                                                    />
                                                    <span className="legend-name">
                                                        {cat.label}
                                                    </span>
                                                    <strong className="legend-pct">
                                                        {cat.percent} %
                                                    </strong>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </article>
                        </section>

                        {/* Recent Activity & Quick Actions */}
                        <section className="dashboard-activity-grid">
                            <article className="dashboard-panel">
                                <div className="panel-header">
                                    <h2 className="panel-title">
                                        Activité récente
                                    </h2>
                                    <Link to="/groups" className="panel-link">
                                        Voir mes groupes
                                    </Link>
                                </div>

                                {recentActivity.length === 0 ? (
                                    <EmptyState
                                        title="Aucune activité récente"
                                        description="Les actions de vos groupes apparaîtront ici."
                                    />
                                ) : (
                                    <ul className="activity-list">
                                        {recentActivity.map((item) => (
                                            <li
                                                key={item.id}
                                                className="activity-row"
                                                onClick={() =>
                                                    item.groupId &&
                                                    navigate(
                                                        `/groups/${item.groupId}`
                                                    )
                                                }
                                                style={{ cursor: "pointer" }}
                                            >
                                                <span
                                                    className={`activity-icon tone-${item.tone}`}
                                                >
                                                    <ActivityItemIcon
                                                        type={item.type}
                                                    />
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

                                                {item.amount && (
                                                    <div className="activity-amount-col">
                                                        <strong
                                                            className={`activity-amount ${
                                                                item.amountTone ===
                                                                "positive"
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
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </article>

                            <article className="dashboard-panel">
                                <div className="panel-header">
                                    <h2 className="panel-title">À traiter</h2>
                                    <span className="actions-count-pill">
                                        {pendingSettlements.length}{" "}
                                        {pendingSettlements.length > 1
                                            ? "actions"
                                            : "action"}
                                    </span>
                                </div>

                                {pendingSettlements.length === 0 ? (
                                    <EmptyState
                                        title="Rien à confirmer"
                                        description="Aucun remboursement en attente de votre confirmation."
                                    />
                                ) : (
                                    <div className="quick-actions-list">
                                        {pendingSettlements.map((s) => (
                                            <div
                                                key={s.id}
                                                className="quick-action-card is-highlighted"
                                            >
                                                <div className="quick-action-row">
                                                    <span className="quick-action-icon tone-amber">
                                                        <ActivityItemIcon type="swap" />
                                                    </span>
                                                    <div>
                                                        <strong className="quick-action-title">
                                                            Remboursement à
                                                            confirmer
                                                        </strong>
                                                        <p className="quick-action-desc">
                                                            {s.from_user
                                                                ?.name ||
                                                                "Un membre"}{" "}
                                                            indique vous avoir
                                                            payé {s.amount}{" "}
                                                            {s.currency} (
                                                            {s.group_name})
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="quick-action-buttons">
                                                    <Button
                                                        variant="secondary"
                                                        size="small"
                                                        disabled={
                                                            respondingId ===
                                                            s.id
                                                        }
                                                        onClick={() =>
                                                            handleSettlementResponse(
                                                                s,
                                                                "confirm"
                                                            )
                                                        }
                                                    >
                                                        Confirmer la réception
                                                    </Button>
                                                    <Button
                                                        variant="outline"
                                                        size="small"
                                                        disabled={
                                                            respondingId ===
                                                            s.id
                                                        }
                                                        onClick={() =>
                                                            handleSettlementResponse(
                                                                s,
                                                                "refuse"
                                                            )
                                                        }
                                                    >
                                                        Refuser
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </article>
                        </section>

                        {/* Recent Groups Section */}
                        <section className="dashboard-groups-section">
                            <div className="dashboard-groups-header">
                                <h2 className="dashboard-groups-title">
                                    Mes groupes
                                </h2>
                                <Link
                                    to="/groups"
                                    className="dashboard-groups-link"
                                >
                                    → Voir tous les groupes
                                </Link>
                            </div>

                            {recentGroups.length === 0 ? (
                                <EmptyState
                                    title="Aucun groupe pour le moment"
                                    description="Créez un groupe ou rejoignez-en un avec un code d'invitation."
                                    action={
                                        <Button
                                            variant="secondary"
                                            onClick={() =>
                                                setIsCreateOpen(true)
                                            }
                                        >
                                            + Créer un groupe
                                        </Button>
                                    }
                                />
                            ) : (
                                <div className="dashboard-groups-grid">
                                    {recentGroups.map((group) => (
                                        <GroupCard
                                            key={group.id}
                                            group={group}
                                            onOpen={(selected) =>
                                                navigate(
                                                    `/groups/${selected.id}`
                                                )
                                            }
                                        />
                                    ))}
                                </div>
                            )}
                        </section>
                    </>
                )}
            </div>

            <CreateGroupModal
                isOpen={isCreateOpen}
                onClose={() => setIsCreateOpen(false)}
                onCreateGroup={handleCreateGroup}
            />
        </AppLayout>
    );
}

export default Dashboard;

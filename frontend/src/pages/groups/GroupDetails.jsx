import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AppLayout from "../../layouts/AppLayout";
import Avatar from "../../components/common/Avatar";
import Badge from "../../components/common/Badge";
import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import Input from "../../components/common/Input";
import Loading from "../../components/common/Loading";
import Modal from "../../components/common/Modal";
import ActivityTab from "../../components/groups/ActivityTab";
import BalancesTab from "../../components/groups/BalancesTab";
import ExpensesTab from "../../components/groups/ExpensesTab";
import SettlementsTab from "../../components/groups/SettlementsTab";
import { useAuth } from "../../hooks/useAuth";
import { useGroups } from "../../context/GroupsContext";
import financeService from "../../services/financeService";
import groupsService from "../../services/groupsService";
import "./GroupDetails.css";

const TABS = [
    { key: "overview", label: "Vue d'ensemble" },
    { key: "expenses", label: "Dépenses" },
    { key: "balances", label: "Soldes" },
    { key: "settlements", label: "Remboursements" },
    { key: "history", label: "Historique" },
    { key: "members", label: "Membres" },
];

const CATEGORIES = ["Colocation", "Voyage", "Études", "Autre"];
const CURRENCIES = [
    { value: "DZD", label: "DZD — Dinar algérien" },
    { value: "EUR", label: "EUR — Euro" },
    { value: "USD", label: "USD — Dollar américain" },
];

function GroupIcon({ type }) {
    if (type === "plane") {
        return (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
            </svg>
        );
    }

    if (type === "book") {
        return (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect width="16" height="20" x="4" y="2" rx="2" />
                <path d="M8 7h8" />
                <path d="M8 11h8" />
                <path d="M8 15h4" />
            </svg>
        );
    }

    return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
    );
}

function formatDate(dateString) {
    if (!dateString) return "Non définie";
    const parsed = new Date(dateString);
    if (Number.isNaN(parsed.getTime())) return dateString;
    return parsed.toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
}

function formatRoleLabel(role) {
    return role === "admin" ? "Admin" : "Member";
}

function GroupDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { updateGroup, deleteGroup, leaveGroup, removeMember, transferAdmin } =
        useGroups();

    const [group, setGroup] = useState(null);
    const [activeTab, setActiveTab] = useState("overview");
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState(null);

    const [feedback, setFeedback] = useState(null);
    const [isActionLoading, setIsActionLoading] = useState(false);
    const [isInviteCopied, setIsInviteCopied] = useState(false);

    // Phase 3 financial state
    const [balances, setBalances] = useState(null);
    const [balancesLoading, setBalancesLoading] = useState(false);
    const [balancesError, setBalancesError] = useState("");
    const [financeRefreshKey, setFinanceRefreshKey] = useState(0);
    const [prefillDebt, setPrefillDebt] = useState(null);

    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [editForm, setEditForm] = useState({
        name: "",
        description: "",
        category: "Colocation",
        currency: "DZD",
        startDate: "",
        endDate: "",
    });
    const [editErrors, setEditErrors] = useState({});

    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        let isMounted = true;

        async function fetchGroup() {
            try {
                const data = await groupsService.getGroup(id);
                if (isMounted) {
                    setGroup(data);
                    setLoadError(null);
                }
            } catch (err) {
                if (!isMounted) return;
                if (err?.status === 404) {
                    setLoadError({
                        title: "Groupe introuvable",
                        description:
                            "Ce groupe n'existe pas ou a été supprimé.",
                    });
                } else if (err?.status === 403) {
                    setLoadError({
                        title: "Accès non autorisé",
                        description:
                            "Vous n'êtes pas membre de ce groupe ou n'avez pas l'autorisation de le consulter.",
                    });
                } else {
                    setLoadError({
                        title: "Erreur de chargement",
                        description:
                            err?.message ||
                            "Impossible de récupérer les détails du groupe.",
                    });
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        }

        fetchGroup();

        return () => {
            isMounted = false;
        };
    }, [id, reloadKey]);

    const loadGroupDetails = useCallback(() => {
        setIsLoading(true);
        setLoadError(null);
        setReloadKey((prev) => prev + 1);
    }, []);

    useEffect(() => {
        if (!group?.id) return;
        let isMounted = true;

        async function fetchBalances() {
            setBalancesLoading(true);
            setBalancesError("");
            try {
                const data = await financeService.getBalances(group.id);
                if (isMounted) {
                    setBalances(data);
                }
            } catch (err) {
                if (isMounted) {
                    setBalancesError(
                        err?.message || "Impossible de calculer les soldes."
                    );
                }
            } finally {
                if (isMounted) {
                    setBalancesLoading(false);
                }
            }
        }

        fetchBalances();

        return () => {
            isMounted = false;
        };
    }, [group?.id, financeRefreshKey]);

    const handleFinanceChanged = useCallback(() => {
        setFinanceRefreshKey((prev) => prev + 1);
    }, []);

    const openSettingsModal = () => {
        if (!group) return;
        setEditForm({
            name: group.name || "",
            description: group.description || "",
            category: group.category || "Colocation",
            currency: group.currency || "DZD",
            startDate: group.start_date || "",
            endDate: group.end_date || "",
        });
        setEditErrors({});
        setIsSettingsOpen(true);
    };

    const handleEditSubmit = async (e) => {
        e.preventDefault();
        const nextErrors = {};
        if (!editForm.name.trim() || editForm.name.trim().length < 3) {
            nextErrors.name =
                "Le nom du groupe doit contenir au moins 3 caractères.";
        }
        if (
            editForm.startDate &&
            editForm.endDate &&
            editForm.endDate < editForm.startDate
        ) {
            nextErrors.endDate =
                "La date de fin ne peut pas être antérieure à la date de début.";
        }

        setEditErrors(nextErrors);
        if (Object.keys(nextErrors).length > 0) return;

        setIsActionLoading(true);
        setFeedback(null);
        try {
            const updated = await updateGroup(group.id, editForm);
            setGroup(updated);
            setIsSettingsOpen(false);
            setFeedback({
                type: "success",
                message: "Les informations du groupe ont été mises à jour.",
            });
        } catch (err) {
            setFeedback({
                type: "error",
                message:
                    err?.message || "Impossible de modifier le groupe.",
            });
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleDeleteGroup = async () => {
        if (
            !window.confirm(
                `Supprimer définitivement le groupe « ${group.name} » ?`
            )
        ) {
            return;
        }

        setIsActionLoading(true);
        setFeedback(null);
        try {
            await deleteGroup(group.id);
            navigate("/groups", { replace: true });
        } catch (err) {
            setIsSettingsOpen(false);
            setFeedback({
                type: "error",
                message:
                    err?.message || "Impossible de supprimer ce groupe.",
            });
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleLeaveGroup = async () => {
        if (
            !window.confirm(
                `Voulez-vous vraiment quitter le groupe « ${group.name} » ?`
            )
        ) {
            return;
        }

        setIsActionLoading(true);
        setFeedback(null);
        try {
            await leaveGroup(group.id);
            navigate("/groups", { replace: true });
        } catch (err) {
            setFeedback({
                type: "error",
                message:
                    err?.message || "Impossible de quitter le groupe.",
            });
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleTransferAdmin = async (member) => {
        const memberName =
            [member.first_name, member.last_name].filter(Boolean).join(" ") ||
            member.name;

        if (
            !window.confirm(
                `Transférer le rôle d'administrateur à ${memberName} ? Vous deviendrez simple membre.`
            )
        ) {
            return;
        }

        setIsActionLoading(true);
        setFeedback(null);
        try {
            const updated = await transferAdmin(group.id, member.id);
            setGroup(updated);
            setFeedback({
                type: "success",
                message: `${memberName} est maintenant administrateur du groupe.`,
            });
        } catch (err) {
            setFeedback({
                type: "error",
                message:
                    err?.message ||
                    "Impossible de transférer le rôle administrateur.",
            });
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleCopyInviteCode = async () => {
        if (!group?.invitation_code) return;
        try {
            await navigator.clipboard.writeText(group.invitation_code);
            setIsInviteCopied(true);
            setTimeout(() => setIsInviteCopied(false), 2500);
        } catch {
            setIsInviteCopied(false);
        }
    };

    const handleRemoveMember = async (member) => {
        const memberName =
            [member.first_name, member.last_name].filter(Boolean).join(" ") ||
            member.name;

        if (
            !window.confirm(
                `Retirer ${memberName} du groupe « ${group.name} » ?`
            )
        ) {
            return;
        }

        setIsActionLoading(true);
        setFeedback(null);
        try {
            const updated = await removeMember(group.id, member.id);
            setGroup(updated);
            setFeedback({
                type: "success",
                message: `${memberName} a été retiré du groupe.`,
            });
        } catch (err) {
            setFeedback({
                type: "error",
                message:
                    err?.message || "Impossible de retirer ce membre.",
            });
        } finally {
            setIsActionLoading(false);
        }
    };

    if (isLoading) {
        return (
            <AppLayout breadcrumb="Mes groupes" pageTitle="Détails du groupe">
                <Loading text="Chargement du groupe..." />
            </AppLayout>
        );
    }

    if (loadError || !group) {
        return (
            <AppLayout breadcrumb="Mes groupes" pageTitle="Détails du groupe">
                <div className="group-details-page">
                    <div className="group-error-state">
                        <EmptyState
                            title={loadError?.title || "Groupe introuvable"}
                            description={
                                loadError?.description ||
                                "Impossible d'afficher ce groupe."
                            }
                            action={
                                <div className="group-hero-actions">
                                    <Button
                                        variant="outline"
                                        onClick={() => navigate("/groups")}
                                    >
                                        Retour aux groupes
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        onClick={loadGroupDetails}
                                    >
                                        Réessayer
                                    </Button>
                                </div>
                            }
                        />
                    </div>
                </div>
            </AppLayout>
        );
    }

    const isAdmin = group.current_user_role === "admin";
    const members = group.members || [];
    const membersCount = group.membersCount ?? members.length;

    return (
        <AppLayout
            breadcrumb={`Mes groupes / ${group.name}`}
            pageTitle={group.name}
        >
            <div className="group-details-page">
                <div className="group-details-back-row">
                    <Link to="/groups" className="group-details-back-link">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M19 12H5" />
                            <path d="m12 19-7-7 7-7" />
                        </svg>
                        Retour à mes groupes
                    </Link>
                </div>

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
                            aria-label="Fermer le message"
                        >
                            ×
                        </button>
                    </div>
                )}

                {/* Group Hero Header Card */}
                <section className="group-hero-card">
                    <div className="group-hero-main">
                        <div className="group-hero-identity">
                            <div
                                className={`group-hero-icon tone-${
                                    group.tone || "slate"
                                }`}
                            >
                                <GroupIcon type={group.icon} />
                            </div>

                            <div className="group-hero-info">
                                <div className="group-hero-title-row">
                                    <h1 className="group-hero-title">
                                        {group.name}
                                    </h1>
                                    <Badge variant="neutral" size="small">
                                        {group.category}
                                    </Badge>
                                    <Badge
                                        variant={isAdmin ? "success" : "neutral"}
                                        size="small"
                                    >
                                        {formatRoleLabel(group.current_user_role)}
                                    </Badge>
                                </div>

                                <p className="group-hero-desc">
                                    {group.description ||
                                        "Aucune description renseignée."}{" "}
                                    · Devise : {group.currency}
                                </p>

                                <div className="group-hero-meta-line">
                                    <div className="group-member-stack">
                                        {members.slice(0, 5).map((member, idx) => (
                                            <span
                                                key={`${member.id}-${idx}`}
                                                className={`group-member-pill tone-${
                                                    member.tone || "slate"
                                                }`}
                                            >
                                                {member.initials}
                                            </span>
                                        ))}
                                    </div>
                                    <span className="group-hero-role-text">
                                        {membersCount}{" "}
                                        {membersCount > 1 ? "membres" : "membre"}{" "}
                                        · Vous êtes{" "}
                                        {isAdmin ? "administrateur" : "membre"}
                                    </span>
                                </div>

                                <div className="group-hero-dates">
                                    <span>
                                        Créé le {formatDate(group.createdAt || group.created_at)}
                                    </span>
                                    <span>
                                        Début : {formatDate(group.start_date)}
                                    </span>
                                    <span>
                                        Fin : {formatDate(group.end_date)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="group-hero-actions">
                            {isAdmin && (
                                <Button
                                    variant="outline"
                                    onClick={openSettingsModal}
                                    disabled={isActionLoading}
                                >
                                    Paramètres du groupe
                                </Button>
                            )}

                            <Button
                                variant="outline"
                                className="group-danger-btn"
                                onClick={handleLeaveGroup}
                                disabled={isActionLoading}
                            >
                                Quitter le groupe
                            </Button>
                        </div>
                    </div>

                    <div className="group-tabs-bar" role="tablist">
                        {TABS.map((tab) => {
                            const isActive = activeTab === tab.key;
                            const label =
                                tab.key === "members"
                                    ? `${tab.label} (${membersCount})`
                                    : tab.label;

                            return (
                                <button
                                    key={tab.key}
                                    type="button"
                                    role="tab"
                                    aria-selected={isActive}
                                    className={`group-tab-btn ${
                                        isActive ? "is-active" : ""
                                    }`}
                                    onClick={() => setActiveTab(tab.key)}
                                >
                                    {label}
                                </button>
                            );
                        })}
                    </div>
                </section>

                {/* Tab Content */}
                {activeTab === "overview" && (
                    <>
                        <section className="group-kpi-grid">
                            <article className="group-kpi-card">
                                <div className="group-kpi-head">
                                    <span className="group-kpi-icon tone-slate">
                                        D
                                    </span>
                                    <span>Total des dépenses</span>
                                </div>
                                <strong className="group-kpi-value">
                                    {Number(
                                        balances?.total_expenses_dzd || 0
                                    ).toLocaleString("fr-FR", {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                    })}{" "}
                                    DZD
                                </strong>
                                <span className="group-kpi-sub">
                                    Converti en DZD
                                </span>
                            </article>

                            <article className="group-kpi-card">
                                <div className="group-kpi-head">
                                    <span className="group-kpi-icon tone-teal">
                                        ⇄
                                    </span>
                                    <span>Dettes en cours</span>
                                </div>
                                <strong className="group-kpi-value">
                                    {Number(
                                        balances?.total_outstanding_debt_dzd || 0
                                    ).toLocaleString("fr-FR", {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                    })}{" "}
                                    DZD
                                </strong>
                                <span className="group-kpi-sub">
                                    {balances?.simplified_debts?.length || 0}{" "}
                                    remboursement(s) suggéré(s)
                                </span>
                            </article>

                            <article className="group-kpi-card">
                                <div className="group-kpi-head">
                                    <span className="group-kpi-icon tone-slate">
                                        M
                                    </span>
                                    <span>Membres</span>
                                </div>
                                <strong className="group-kpi-value">
                                    {membersCount}
                                </strong>
                                <span className="group-kpi-sub">
                                    {members.filter((m) => m.role === "admin").length}{" "}
                                    administrateur
                                </span>
                            </article>

                            <article className="group-kpi-card">
                                <div className="group-kpi-head">
                                    <span className="group-kpi-icon tone-green">
                                        +
                                    </span>
                                    <span>On vous doit</span>
                                </div>
                                <strong className="group-kpi-value is-success">
                                    {Number(
                                        balances?.user_to_receive_dzd || 0
                                    ).toLocaleString("fr-FR", {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                    })}{" "}
                                    DZD
                                </strong>
                                <span className="group-kpi-sub">
                                    Votre créance nette
                                </span>
                            </article>

                            <article className="group-kpi-card">
                                <div className="group-kpi-head">
                                    <span className="group-kpi-icon tone-amber">
                                        −
                                    </span>
                                    <span>Vous devez</span>
                                </div>
                                <strong className="group-kpi-value is-danger">
                                    {Number(
                                        balances?.user_to_pay_dzd || 0
                                    ).toLocaleString("fr-FR", {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                    })}{" "}
                                    DZD
                                </strong>
                                <span className="group-kpi-sub">
                                    Votre dette nette
                                </span>
                            </article>
                        </section>

                        <section className="group-overview-grid">
                            <article className="group-panel">
                                <div className="group-panel-head">
                                    <h2 className="group-panel-title">
                                        Informations du groupe
                                    </h2>
                                    <button
                                        type="button"
                                        className="group-panel-link"
                                        onClick={() => setActiveTab("expenses")}
                                    >
                                        Voir les dépenses
                                    </button>
                                </div>

                                <div className="group-info-grid">
                                    <div className="group-info-item">
                                        <span className="group-info-label">
                                            Catégorie
                                        </span>
                                        <span className="group-info-value">
                                            {group.category}
                                        </span>
                                    </div>
                                    <div className="group-info-item">
                                        <span className="group-info-label">
                                            Devise principale
                                        </span>
                                        <span className="group-info-value">
                                            {group.currency}
                                        </span>
                                    </div>
                                    <div className="group-info-item">
                                        <span className="group-info-label">
                                            Date de début
                                        </span>
                                        <span className="group-info-value">
                                            {formatDate(group.start_date)}
                                        </span>
                                    </div>
                                    <div className="group-info-item">
                                        <span className="group-info-label">
                                            Date de fin
                                        </span>
                                        <span className="group-info-value">
                                            {formatDate(group.end_date)}
                                        </span>
                                    </div>
                                    <div className="group-info-item">
                                        <span className="group-info-label">
                                            Date de création
                                        </span>
                                        <span className="group-info-value">
                                            {formatDate(group.createdAt || group.created_at)}
                                        </span>
                                    </div>
                                    <div className="group-info-item">
                                        <span className="group-info-label">
                                            Votre rôle
                                        </span>
                                        <span className="group-info-value">
                                            {formatRoleLabel(group.current_user_role)}
                                        </span>
                                    </div>
                                </div>
                            </article>

                            <article className="group-panel">
                                <div className="group-panel-head">
                                    <h2 className="group-panel-title">
                                        Soldes des membres ({membersCount})
                                    </h2>
                                    <button
                                        type="button"
                                        className="group-panel-link"
                                        onClick={() => setActiveTab("balances")}
                                    >
                                        Détail des soldes
                                    </button>
                                </div>

                                <ul className="group-members-list">
                                    {(balances?.members || []).map((entry) => {
                                        const net = Number(
                                            entry.net_balance_dzd || 0
                                        );
                                        return (
                                            <li
                                                key={entry.user_id}
                                                className="group-member-row"
                                            >
                                                <div className="group-member-left">
                                                    <Avatar
                                                        name={entry.name}
                                                        size="small"
                                                    />
                                                    <div className="group-member-details">
                                                        <span className="group-member-name">
                                                            {entry.name}
                                                            {entry.user_id ===
                                                                user?.id && (
                                                                <span className="group-member-you">
                                                                    (vous)
                                                                </span>
                                                            )}
                                                        </span>
                                                    </div>
                                                </div>

                                                <strong
                                                    className={`balance-net-value ${
                                                        net > 0
                                                            ? "is-positive"
                                                            : net < 0
                                                              ? "is-negative"
                                                              : ""
                                                    }`}
                                                >
                                                    {net > 0
                                                        ? `+ ${net.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} DZD`
                                                        : net < 0
                                                          ? `− ${Math.abs(net).toLocaleString("fr-FR", { minimumFractionDigits: 2 })} DZD`
                                                          : "0,00 DZD"}
                                                </strong>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </article>
                        </section>
                    </>
                )}

                {activeTab === "members" && (
                    <section className="group-members-grid">
                        <article className="group-panel">
                            <div className="group-panel-head">
                                <h2 className="group-panel-title">
                                    Membres ({membersCount})
                                </h2>
                                <Badge variant="neutral" size="small">
                                    Votre rôle :{" "}
                                    {formatRoleLabel(group.current_user_role)}
                                </Badge>
                            </div>

                            <ul className="group-members-list">
                                {members.map((member) => {
                                    const fullName =
                                        [member.first_name, member.last_name]
                                            .filter(Boolean)
                                            .join(" ") || member.name;
                                    const isCurrentUser =
                                        member.id === user?.id;
                                    const memberIsAdmin =
                                        member.role === "admin";

                                    return (
                                        <li
                                            key={member.id}
                                            className="group-member-row"
                                        >
                                            <div className="group-member-left">
                                                <Avatar
                                                    name={fullName}
                                                    size="medium"
                                                />
                                                <div className="group-member-details">
                                                    <span className="group-member-name">
                                                        {fullName}
                                                        {isCurrentUser && (
                                                            <span className="group-member-you">
                                                                (vous)
                                                            </span>
                                                        )}
                                                    </span>
                                                    <span className="group-member-email">
                                                        {member.email}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="group-member-right">
                                                <Badge
                                                    variant={
                                                        memberIsAdmin
                                                            ? "success"
                                                            : "neutral"
                                                    }
                                                    size="small"
                                                >
                                                    {formatRoleLabel(
                                                        member.role
                                                    )}
                                                </Badge>

                                                {isAdmin && !isCurrentUser && (
                                                    <>
                                                        <Button
                                                            variant="outline"
                                                            size="small"
                                                            className="group-member-action-btn"
                                                            onClick={() =>
                                                                handleTransferAdmin(
                                                                    member
                                                                )
                                                            }
                                                            disabled={
                                                                isActionLoading
                                                            }
                                                        >
                                                            Transférer le rôle
                                                            admin
                                                        </Button>

                                                        <Button
                                                            variant="outline"
                                                            size="small"
                                                            className="group-member-action-btn group-danger-btn"
                                                            onClick={() =>
                                                                handleRemoveMember(
                                                                    member
                                                                )
                                                            }
                                                            disabled={
                                                                isActionLoading
                                                            }
                                                        >
                                                            Retirer
                                                        </Button>
                                                    </>
                                                )}
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </article>

                        <aside className="group-panel">
                            <div className="group-panel-head">
                                <h2 className="group-panel-title">
                                    Inviter des amis
                                </h2>
                            </div>

                            <p className="group-invite-card-desc">
                                Partage ce code avec tes amis pour les inviter à
                                rejoindre ton groupe.
                            </p>

                            {group.invitation_code ? (
                                <>
                                    <div className="group-invite-code-box">
                                        <strong className="group-invite-code-value">
                                            {group.invitation_code}
                                        </strong>
                                        <Button
                                            variant="primary"
                                            size="small"
                                            type="button"
                                            onClick={handleCopyInviteCode}
                                        >
                                            Copier le code
                                        </Button>
                                    </div>

                                    {group.invitation_status === "expired" && (
                                        <span className="group-invite-card-desc">
                                            Ce code d'invitation a expiré.
                                        </span>
                                    )}

                                    {isInviteCopied && (
                                        <span
                                            className="group-invite-copy-confirm"
                                            role="status"
                                        >
                                            Code d'invitation copié dans le
                                            presse-papiers.
                                        </span>
                                    )}
                                </>
                            ) : (
                                <p className="group-invite-card-desc">
                                    Aucun code d'invitation actif pour ce
                                    groupe.
                                </p>
                            )}
                        </aside>
                    </section>
                )}

                {activeTab === "expenses" && (
                    <ExpensesTab
                        group={group}
                        currentUserId={user?.id}
                        onFinanceChanged={handleFinanceChanged}
                    />
                )}

                {activeTab === "balances" && (
                    <BalancesTab
                        balances={balances}
                        isLoading={balancesLoading}
                        error={balancesError}
                        currentUserId={user?.id}
                        onDeclareSuggested={(debt) => {
                            setPrefillDebt(debt);
                            setActiveTab("settlements");
                        }}
                    />
                )}

                {activeTab === "settlements" && (
                    <SettlementsTab
                        group={group}
                        currentUserId={user?.id}
                        prefillDebt={prefillDebt}
                        onClearPrefill={() => setPrefillDebt(null)}
                        onFinanceChanged={handleFinanceChanged}
                    />
                )}

                {activeTab === "history" && (
                    <ActivityTab
                        groupId={group.id}
                        refreshTrigger={financeRefreshKey}
                    />
                )}
            </div>

            {/* Admin Settings Modal */}
            {isAdmin && (
                <Modal
                    isOpen={isSettingsOpen}
                    onClose={() => !isActionLoading && setIsSettingsOpen(false)}
                    title="Paramètres du groupe"
                >
                    <form
                        className="group-settings-form"
                        onSubmit={handleEditSubmit}
                        noValidate
                    >
                        <Input
                            label="Nom du groupe"
                            type="text"
                            name="name"
                            value={editForm.name}
                            onChange={(e) =>
                                setEditForm((prev) => ({
                                    ...prev,
                                    name: e.target.value,
                                }))
                            }
                            error={editErrors.name}
                            required
                        />

                        <div className="input-group">
                            <label
                                htmlFor="edit-description"
                                className="input-label"
                            >
                                Description
                            </label>
                            <textarea
                                id="edit-description"
                                rows={3}
                                value={editForm.description}
                                onChange={(e) =>
                                    setEditForm((prev) => ({
                                        ...prev,
                                        description: e.target.value,
                                    }))
                                }
                                className="form-input create-group-textarea"
                            />
                        </div>

                        <div className="input-group">
                            <label
                                htmlFor="edit-category"
                                className="input-label"
                            >
                                Catégorie
                            </label>
                            <select
                                id="edit-category"
                                value={editForm.category}
                                onChange={(e) =>
                                    setEditForm((prev) => ({
                                        ...prev,
                                        category: e.target.value,
                                    }))
                                }
                                className="form-input create-group-select"
                            >
                                {CATEGORIES.map((cat) => (
                                    <option key={cat} value={cat}>
                                        {cat}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="input-group">
                            <label
                                htmlFor="edit-currency"
                                className="input-label"
                            >
                                Devise principale
                            </label>
                            <select
                                id="edit-currency"
                                value={editForm.currency}
                                onChange={(e) =>
                                    setEditForm((prev) => ({
                                        ...prev,
                                        currency: e.target.value,
                                    }))
                                }
                                className="form-input create-group-select"
                            >
                                {CURRENCIES.map((cur) => (
                                    <option key={cur.value} value={cur.value}>
                                        {cur.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="group-settings-dates">
                            <Input
                                label="Date de début"
                                type="date"
                                name="startDate"
                                value={editForm.startDate}
                                onChange={(e) =>
                                    setEditForm((prev) => ({
                                        ...prev,
                                        startDate: e.target.value,
                                    }))
                                }
                            />

                            <Input
                                label="Date de fin"
                                type="date"
                                name="endDate"
                                value={editForm.endDate}
                                onChange={(e) =>
                                    setEditForm((prev) => ({
                                        ...prev,
                                        endDate: e.target.value,
                                    }))
                                }
                                error={editErrors.endDate}
                            />
                        </div>

                        <div className="group-settings-actions">
                            <Button
                                variant="outline"
                                type="button"
                                className="group-danger-btn"
                                onClick={handleDeleteGroup}
                                disabled={isActionLoading}
                            >
                                Supprimer le groupe
                            </Button>

                            <div className="group-settings-right-actions">
                                <Button
                                    variant="outline"
                                    type="button"
                                    onClick={() => setIsSettingsOpen(false)}
                                    disabled={isActionLoading}
                                >
                                    Annuler
                                </Button>
                                <Button
                                    variant="secondary"
                                    type="submit"
                                    disabled={isActionLoading}
                                >
                                    {isActionLoading
                                        ? "Enregistrement..."
                                        : "Enregistrer"}
                                </Button>
                            </div>
                        </div>
                    </form>
                </Modal>
            )}
        </AppLayout>
    );
}

export default GroupDetails;

import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AppLayout from "../../layouts/AppLayout";
import Badge from "../../components/common/Badge";
import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import Loading from "../../components/common/Loading";
import financeService from "../../services/financeService";
import "./Activities.css";

const ACTIVITY_FILTERS = [
    { key: "all", label: "Tout" },
    { key: "expenses", label: "Dépenses" },
    { key: "settlements", label: "Remboursements" },
    { key: "members", label: "Membres" },
];

function formatActivityText(item) {
    const actor = item.actor?.name || "Un membre";
    const meta = item.metadata || {};

    switch (item.action) {
        case "expense.created":
            return `${actor} a ajouté la dépense « ${meta.title || ""} » (${meta.amount || ""} ${meta.currency || "DZD"})`;
        case "expense.updated":
            return `${actor} a modifié la dépense « ${meta.title || ""} »`;
        case "expense.deleted":
            return `${actor} a supprimé la dépense « ${meta.title || ""} » (${meta.amount || ""} ${meta.currency || "DZD"})`;
        case "settlement.declared":
            return `${actor} a déclaré un remboursement de ${meta.amount || ""} ${meta.currency || "DZD"} à ${meta.to_user_name || "un membre"}`;
        case "settlement.completed":
            return `${actor} a confirmé un remboursement de ${meta.amount_dzd || ""} DZD`;
        case "settlement.refused":
            return `${actor} a refusé un remboursement de ${meta.amount_dzd || ""} DZD`;
        case "member.joined":
            return `${meta.user_name || actor} a rejoint le groupe`;
        case "member.left":
            return `${meta.user_name || actor} a quitté le groupe`;
        case "member.removed":
            return `${actor} a retiré ${meta.removed_user_name || "un membre"} du groupe`;
        case "member.role_transferred":
            return `${actor} a transféré le rôle administrateur à ${meta.to_user_name || "un membre"}`;
        case "group.created":
            return `${actor} a créé le groupe « ${meta.name || ""} »`;
        case "group.updated":
            return `${actor} a mis à jour les informations du groupe`;
        default:
            return `${actor} · ${item.action}`;
    }
}

function formatDateTime(dateStr) {
    if (!dateStr) return "—";
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleString("fr-FR", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function Activities() {
    const navigate = useNavigate();
    const [items, setItems] = useState([]);
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [category, setCategory] = useState("all");
    const [page, setPage] = useState(1);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");
    const [reloadKey, setReloadKey] = useState(0);

    const refresh = useCallback(() => {
        setIsLoading(true);
        setError("");
        setReloadKey((prev) => prev + 1);
    }, []);

    useEffect(() => {
        let isMounted = true;

        async function loadActivities() {
            try {
                const res = await financeService.getGlobalActivity({
                    category,
                    page,
                    per_page: 20,
                });
                if (isMounted) {
                    setItems(res?.data || []);
                    setMeta(
                        res?.meta || {
                            current_page: 1,
                            last_page: 1,
                            total: (res?.data || []).length,
                        }
                    );
                    setError("");
                }
            } catch (err) {
                if (isMounted) {
                    setError(
                        err?.message ||
                            "Impossible de charger le journal d'activités."
                    );
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        }

        loadActivities();

        return () => {
            isMounted = false;
        };
    }, [category, page, reloadKey]);

    return (
        <AppLayout breadcrumb="Accueil" pageTitle="Activités">
            <div className="activities-page">
                <section className="activities-header">
                    <div>
                        <h1 className="activities-title">Activités</h1>
                        <p className="activities-subtitle">
                            Suivez l'historique complet des dépenses,
                            remboursements et actions de tous vos groupes.
                        </p>
                    </div>
                </section>

                <section className="activities-panel">
                    <div className="activities-toolbar">
                        <div
                            className="groups-filter-pills"
                            role="tablist"
                            aria-label="Filtrer par type d'activité"
                        >
                            {ACTIVITY_FILTERS.map((f) => (
                                <button
                                    key={f.key}
                                    type="button"
                                    role="tab"
                                    aria-selected={category === f.key}
                                    className={`groups-filter-pill ${
                                        category === f.key ? "is-active" : ""
                                    }`}
                                    onClick={() => {
                                        setCategory(f.key);
                                        setPage(1);
                                    }}
                                >
                                    {f.label}
                                </button>
                            ))}
                        </div>

                        <Button variant="outline" size="small" onClick={refresh}>
                            Actualiser
                        </Button>
                    </div>

                    {error && (
                        <div
                            className="group-feedback-banner is-error"
                            role="alert"
                        >
                            <span>{error}</span>
                            <Button
                                variant="outline"
                                size="small"
                                onClick={refresh}
                            >
                                Réessayer
                            </Button>
                        </div>
                    )}

                    {isLoading ? (
                        <Loading text="Chargement des activités..." />
                    ) : items.length === 0 ? (
                        <EmptyState
                            title="Aucune activité enregistrée"
                            description="Les dépenses, remboursements et mouvements de vos groupes apparaîtront ici."
                        />
                    ) : (
                        <>
                            <ul className="activities-list">
                                {items.map((item) => (
                                    <li
                                        key={item.id}
                                        className="activities-row"
                                        onClick={() =>
                                            item.group_id &&
                                            navigate(`/groups/${item.group_id}`)
                                        }
                                    >
                                        <div className="activities-row-left">
                                            <Badge variant="neutral" size="small">
                                                {item.category}
                                            </Badge>
                                            <span className="activities-row-text">
                                                {formatActivityText(item)}
                                            </span>
                                        </div>

                                        <div className="activities-row-right">
                                            {item.group?.name && (
                                                <Link
                                                    to={`/groups/${item.group_id}`}
                                                    className="activities-group-link"
                                                    onClick={(e) =>
                                                        e.stopPropagation()
                                                    }
                                                >
                                                    {item.group.name}
                                                </Link>
                                            )}
                                            <span className="activities-date">
                                                {formatDateTime(item.created_at)}
                                            </span>
                                        </div>
                                    </li>
                                ))}
                            </ul>

                            {meta.last_page > 1 && (
                                <div className="finance-pagination">
                                    <span className="finance-meta-text">
                                        Page {meta.current_page} sur{" "}
                                        {meta.last_page} ({meta.total} activités)
                                    </span>
                                    <div className="finance-pagination-btns">
                                        <Button
                                            variant="outline"
                                            size="small"
                                            disabled={meta.current_page <= 1}
                                            onClick={() =>
                                                setPage((p) =>
                                                    Math.max(1, p - 1)
                                                )
                                            }
                                        >
                                            Précédent
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="small"
                                            disabled={
                                                meta.current_page >=
                                                meta.last_page
                                            }
                                            onClick={() =>
                                                setPage((p) =>
                                                    Math.min(
                                                        meta.last_page,
                                                        p + 1
                                                    )
                                                )
                                            }
                                        >
                                            Suivant
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </section>
            </div>
        </AppLayout>
    );
}

export default Activities;

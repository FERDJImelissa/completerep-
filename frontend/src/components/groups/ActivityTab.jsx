import { useEffect, useState } from "react";
import Badge from "../common/Badge";
import EmptyState from "../common/EmptyState";
import Loading from "../common/Loading";
import financeService from "../../services/financeService";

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

function ActivityTab({ groupId, refreshTrigger = 0 }) {
    const [items, setItems] = useState([]);
    const [category, setCategory] = useState("all");
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let isMounted = true;

        async function loadActivity() {
            try {
                const res = await financeService.getActivity(groupId, {
                    category,
                    per_page: 30,
                });
                if (isMounted) {
                    setItems(res?.data || []);
                    setError("");
                }
            } catch (err) {
                if (isMounted) {
                    setError(
                        err?.message || "Impossible de charger l'historique."
                    );
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        }

        loadActivity();

        return () => {
            isMounted = false;
        };
    }, [groupId, category, refreshTrigger]);

    return (
        <section className="group-panel">
            <div className="group-panel-head">
                <h2 className="group-panel-title">Historique du groupe</h2>
                <div className="groups-filter-pills">
                    {ACTIVITY_FILTERS.map((f) => (
                        <button
                            key={f.key}
                            type="button"
                            className={`groups-filter-pill ${
                                category === f.key ? "is-active" : ""
                            }`}
                            onClick={() => setCategory(f.key)}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>
            </div>

            {error && (
                <p className="input-error-text" role="alert">
                    {error}
                </p>
            )}

            {isLoading ? (
                <Loading text="Chargement de l'historique..." />
            ) : items.length === 0 ? (
                <EmptyState
                    title="Aucune activité"
                    description="Aucune action enregistrée pour cette catégorie."
                />
            ) : (
                <ul className="activity-feed-list">
                    {items.map((item) => (
                        <li key={item.id} className="activity-feed-row">
                            <div className="activity-feed-main">
                                <Badge variant="neutral" size="small">
                                    {item.category}
                                </Badge>
                                <span className="activity-feed-text">
                                    {formatActivityText(item)}
                                </span>
                            </div>
                            <span className="activity-feed-date">
                                {formatDateTime(item.created_at)}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

export default ActivityTab;

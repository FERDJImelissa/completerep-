import "./EmptyState.css";

function EmptyState({
    title = "Aucun résultat",
    description = "Il n'y a rien à afficher pour le moment.",
    action,
}) {
    return (
        <div className="empty-state">
            <div className="empty-state-icon">📭</div>

            <h3>{title}</h3>

            <p>{description}</p>

            {action && (
                <div className="empty-state-action">
                    {action}
                </div>
            )}
        </div>
    );
}

export default EmptyState;
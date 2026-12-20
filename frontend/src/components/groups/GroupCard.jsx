import Button from "../common/Button";
import "./GroupCard.css";

function GroupIcon({ type }) {
    if (type === "plane") {
        return (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
            </svg>
        );
    }

    if (type === "book") {
        return (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect width="16" height="20" x="4" y="2" rx="2" />
                <path d="M8 7h8" />
                <path d="M8 11h8" />
                <path d="M8 15h4" />
            </svg>
        );
    }

    return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
    );
}

function formatAmount(amount, currency) {
    const abs = Math.abs(amount)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    if (amount > 0) return `+ ${abs} ${currency}`;
    if (amount < 0) return `− ${abs} ${currency}`;
    return `0 ${currency}`;
}

function GroupCard({ group, onOpen }) {
    const isPositive = group.balance > 0;
    const isNegative = group.balance < 0;
    const balanceLabel = isPositive
        ? "On vous doit"
        : isNegative
          ? "Vous devez"
          : "Solde à jour";

    return (
        <article className="group-card">
            <div className="group-card-top">
                <div className={`group-card-icon tone-${group.tone || "teal"}`}>
                    <GroupIcon type={group.icon} />
                </div>

                <div className="group-card-heading">
                    <h3 className="group-card-title">{group.name}</h3>
                    <p className="group-card-desc">{group.description}</p>
                </div>
            </div>

            <div className="group-card-members">
                <div className="group-member-stack">
                    {(group.members || []).slice(0, 4).map((member, idx) => (
                        <span
                            key={`${group.id}-${member.initials}-${idx}`}
                            className={`group-member-pill tone-${member.tone || "slate"}`}
                        >
                            {member.initials}
                        </span>
                    ))}
                </div>
                <span className="group-card-meta">
                    {group.membersCount}{" "}
                    {group.membersCount > 1 ? "membres" : "membre"} ·{" "}
                    {group.currency}
                </span>
            </div>

            <div className="group-card-footer">
                <div className="group-card-balance">
                    <span className="group-balance-label">{balanceLabel}</span>
                    <strong
                        className={`group-balance-value ${
                            isPositive
                                ? "is-positive"
                                : isNegative
                                  ? "is-negative"
                                  : "is-neutral"
                        }`}
                    >
                        {formatAmount(group.balance, group.currency)}
                    </strong>
                </div>

                <Button
                    variant="outline"
                    size="small"
                    className="group-open-btn"
                    onClick={() => onOpen?.(group)}
                >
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
                        <path d="M5 12h14" />
                        <path d="m12 5 7 7-7 7" />
                    </svg>
                    Ouvrir
                </Button>
            </div>
        </article>
    );
}

export default GroupCard;

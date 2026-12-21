import Avatar from "../common/Avatar";
import Button from "../common/Button";
import EmptyState from "../common/EmptyState";
import Loading from "../common/Loading";

function formatDzd(value) {
    const num = Number(value || 0);
    const abs = Math.abs(num).toLocaleString("fr-FR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
    if (num > 0) return `+ ${abs} DZD`;
    if (num < 0) return `− ${abs} DZD`;
    return `0,00 DZD`;
}

function BalancesTab({
    balances,
    isLoading,
    error,
    currentUserId,
    onDeclareSuggested,
}) {
    if (isLoading) {
        return (
            <section className="group-panel">
                <Loading text="Calcul des soldes en cours..." />
            </section>
        );
    }

    if (error) {
        return (
            <section className="group-panel">
                <p className="input-error-text" role="alert">
                    {error}
                </p>
            </section>
        );
    }

    if (!balances) {
        return (
            <section className="group-panel">
                <EmptyState
                    title="Aucun solde disponible"
                    description="Ajoutez une dépense pour visualiser les soldes du groupe."
                />
            </section>
        );
    }

    const members = balances.members || [];
    const simplifiedDebts = balances.simplified_debts || [];
    const userToReceive = Number(balances.user_to_receive_dzd || 0);
    const userToPay = Number(balances.user_to_pay_dzd || 0);

    return (
        <div className="finance-tab-stack">
            {/* 3 Summary Cards (matching Figma Soldes) */}
            <section className="balances-kpi-grid">
                <article className="group-kpi-card">
                    <span className="group-kpi-head">
                        Total des dettes en cours
                    </span>
                    <strong className="group-kpi-value is-danger">
                        {Number(
                            balances.total_outstanding_debt_dzd || 0
                        ).toLocaleString("fr-FR", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                        })}{" "}
                        DZD
                    </strong>
                    <span className="group-kpi-sub">
                        Montant total à rembourser dans le groupe
                    </span>
                </article>

                <article className="group-kpi-card">
                    <span className="group-kpi-head">
                        {userToPay > 0 ? "Vous devez" : "On vous doit"}
                    </span>
                    <strong
                        className={`group-kpi-value ${
                            userToPay > 0
                                ? "is-danger"
                                : userToReceive > 0
                                  ? "is-success"
                                  : ""
                        }`}
                    >
                        {userToPay > 0
                            ? `${userToPay.toLocaleString("fr-FR", {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                              })} DZD`
                            : `${userToReceive.toLocaleString("fr-FR", {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                              })} DZD`}
                    </strong>
                    <span className="group-kpi-sub">
                        {userToPay > 0
                            ? "Votre solde net débiteur"
                            : userToReceive > 0
                              ? "Votre solde net créditeur"
                              : "Vous êtes à jour"}
                    </span>
                </article>

                <article className="group-kpi-card">
                    <span className="group-kpi-head">
                        Remboursements suggérés
                    </span>
                    <strong className="group-kpi-value">
                        {simplifiedDebts.length}
                    </strong>
                    <span className="group-kpi-sub">
                        Optimisé par simplification automatique
                    </span>
                </article>
            </section>

            {/* Two Columns: Member Net Balances + Simplified Debts */}
            <section className="group-overview-grid">
                <article className="group-panel">
                    <div className="group-panel-head">
                        <h2 className="group-panel-title">
                            Solde net de chaque membre
                        </h2>
                    </div>

                    <ul className="group-members-list">
                        {members.map((m) => {
                            const net = Number(m.net_balance_dzd || 0);
                            const isPositive = net > 0;
                            const isNegative = net < 0;

                            return (
                                <li key={m.user_id} className="group-member-row">
                                    <div className="group-member-left">
                                        <Avatar name={m.name} size="small" />
                                        <div className="group-member-details">
                                            <span className="group-member-name">
                                                {m.name}
                                                {m.user_id === currentUserId && (
                                                    <span className="group-member-you">
                                                        (vous)
                                                    </span>
                                                )}
                                            </span>
                                            <span className="group-member-email">
                                                A payé{" "}
                                                {Number(
                                                    m.total_paid_dzd
                                                ).toLocaleString("fr-FR")}{" "}
                                                DZD · doit{" "}
                                                {Number(
                                                    m.total_share_dzd
                                                ).toLocaleString("fr-FR")}{" "}
                                                DZD
                                            </span>
                                        </div>
                                    </div>

                                    <strong
                                        className={`balance-net-value ${
                                            isPositive
                                                ? "is-positive"
                                                : isNegative
                                                  ? "is-negative"
                                                  : ""
                                        }`}
                                    >
                                        {formatDzd(m.net_balance_dzd)}
                                    </strong>
                                </li>
                            );
                        })}
                    </ul>
                </article>

                <article className="group-panel">
                    <div className="group-panel-head">
                        <h2 className="group-panel-title">
                            Remboursements suggérés
                        </h2>
                    </div>

                    {simplifiedDebts.length === 0 ? (
                        <EmptyState
                            title="Tout le monde est à jour"
                            description="Aucune dette en cours entre les membres du groupe."
                        />
                    ) : (
                        <div className="simplified-debts-list">
                            <div className="simplified-debts-tip">
                                Simplification automatique :{" "}
                                {simplifiedDebts.length} remboursement(s)
                                suffisent pour solder le groupe.
                            </div>

                            {simplifiedDebts.map((debt, idx) => (
                                <div
                                    key={`${debt.from_user_id}-${debt.to_user_id}-${idx}`}
                                    className="simplified-debt-card"
                                >
                                    <div className="simplified-debt-info">
                                        <strong>
                                            {debt.from_user_name} doit{" "}
                                            {Number(
                                                debt.amount_dzd
                                            ).toLocaleString("fr-FR", {
                                                minimumFractionDigits: 2,
                                                maximumFractionDigits: 2,
                                            })}{" "}
                                            DZD à {debt.to_user_name}
                                        </strong>
                                    </div>

                                    {debt.from_user_id === currentUserId && (
                                        <Button
                                            variant="outline"
                                            size="small"
                                            onClick={() =>
                                                onDeclareSuggested?.(debt)
                                            }
                                        >
                                            Déclarer ce remboursement
                                        </Button>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </article>
            </section>
        </div>
    );
}

export default BalancesTab;

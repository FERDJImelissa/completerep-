import { useCallback, useEffect, useMemo, useState } from "react";
import Badge from "../common/Badge";
import Button from "../common/Button";
import EmptyState from "../common/EmptyState";
import Input from "../common/Input";
import Loading from "../common/Loading";
import financeService from "../../services/financeService";

const STATUS_FILTERS = [
    { key: "", label: "Tous" },
    { key: "pending", label: "En attente" },
    { key: "completed", label: "Confirmés" },
    { key: "refused", label: "Refusés" },
];

const PAYMENT_METHODS = [
    { value: "cash", label: "Espèces" },
    { value: "bank_transfer", label: "Virement" },
    { value: "ccp", label: "CCP" },
];

const CURRENCIES = ["DZD", "EUR", "USD"];

function statusBadge(status) {
    if (status === "completed") {
        return { text: "Confirmé", variant: "success" };
    }
    if (status === "refused") {
        return { text: "Refusé", variant: "danger" };
    }
    return { text: "En attente", variant: "warning" };
}

function methodLabel(method) {
    if (method === "cash") return "Espèces";
    if (method === "bank_transfer") return "Virement";
    if (method === "ccp") return "CCP";
    return "Paiement";
}

function formatDate(dateStr) {
    if (!dateStr) return "—";
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

function SettlementsTab({
    group,
    currentUserId,
    prefillDebt,
    onFinanceChanged,
}) {
    const otherMembers = useMemo(
        () => (group.members || []).filter((m) => m.id !== currentUserId),
        [group.members, currentUserId]
    );

    const [settlements, setSettlements] = useState([]);
    const [statusFilter, setStatusFilter] = useState("");
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");
    const [feedback, setFeedback] = useState(null);

    // Declaration form state
    const [toUserId, setToUserId] = useState(() =>
        prefillDebt?.to_user_id
            ? String(prefillDebt.to_user_id)
            : otherMembers[0]?.id
              ? String(otherMembers[0].id)
              : ""
    );
    const [amount, setAmount] = useState(() =>
        prefillDebt?.amount_dzd ? String(prefillDebt.amount_dzd) : ""
    );
    const [currency, setCurrency] = useState("DZD");
    const [exchangeRate, setExchangeRate] = useState("");
    const [paymentMethod, setPaymentMethod] = useState("cash");
    const [note, setNote] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formError, setFormError] = useState("");
    const [respondingId, setRespondingId] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);

    const fetchSettlements = useCallback(() => {
        setIsLoading(true);
        setError("");
        setReloadKey((prev) => prev + 1);
    }, []);

    useEffect(() => {
        let isMounted = true;

        async function loadSettlements() {
            try {
                const res = await financeService.getSettlements(group.id, {
                    status: statusFilter,
                    per_page: 30,
                });
                if (isMounted) {
                    setSettlements(res?.data || []);
                    setError("");
                }
            } catch (err) {
                if (isMounted) {
                    setError(
                        err?.message ||
                            "Impossible de charger les remboursements."
                    );
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        }

        loadSettlements();

        return () => {
            isMounted = false;
        };
    }, [group.id, statusFilter, reloadKey]);

    const handleDeclareSubmit = async (e) => {
        e.preventDefault();
        setFormError("");
        setFeedback(null);

        if (!toUserId) {
            setFormError("Sélectionnez le membre bénéficiaire.");
            return;
        }
        if (!amount || Number(amount) <= 0) {
            setFormError("Le montant doit être supérieur à zéro.");
            return;
        }
        if (currency !== "DZD" && (!exchangeRate || Number(exchangeRate) <= 0)) {
            setFormError(`Veuillez saisir le taux de change ${currency} → DZD.`);
            return;
        }

        setIsSubmitting(true);
        try {
            await financeService.declareSettlement(group.id, {
                to_user_id: Number(toUserId),
                amount: String(amount),
                currency,
                ...(currency !== "DZD" ? { exchange_rate: String(exchangeRate) } : {}),
                payment_method: paymentMethod,
                note: note.trim() || null,
            });
            setAmount("");
            setNote("");
            setExchangeRate("");
            setFeedback({
                type: "success",
                message:
                    "Remboursement envoyé pour confirmation au destinataire.",
            });
            await fetchSettlements();
            onFinanceChanged?.();
        } catch (err) {
            const firstErr = err?.errors
                ? Object.values(err.errors).flat()[0]
                : null;
            setFormError(
                firstErr ||
                    err?.message ||
                    "Impossible de déclarer ce remboursement."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleRespond = async (settlementId, action) => {
        setRespondingId(settlementId);
        setFeedback(null);
        try {
            if (action === "confirm") {
                await financeService.confirmSettlement(group.id, settlementId);
                setFeedback({
                    type: "success",
                    message: "Remboursement confirmé. Les soldes sont à jour.",
                });
            } else {
                await financeService.refuseSettlement(group.id, settlementId);
                setFeedback({
                    type: "success",
                    message: "Remboursement refusé. La dette reste inchangée.",
                });
            }
            await fetchSettlements();
            onFinanceChanged?.();
        } catch (err) {
            setFeedback({
                type: "error",
                message:
                    err?.message ||
                    "Impossible de traiter ce remboursement.",
            });
        } finally {
            setRespondingId(null);
        }
    };

    return (
        <div className="finance-tab-stack">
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
                        aria-label="Fermer"
                    >
                        ×
                    </button>
                </div>
            )}

            <section className="group-members-grid">
                {/* Left Column: Settlements List & Filters */}
                <article className="group-panel">
                    <div className="group-panel-head">
                        <h2 className="group-panel-title">Remboursements</h2>
                        <div className="groups-filter-pills">
                            {STATUS_FILTERS.map((f) => (
                                <button
                                    key={f.key || "all"}
                                    type="button"
                                    className={`groups-filter-pill ${
                                        statusFilter === f.key ? "is-active" : ""
                                    }`}
                                    onClick={() => setStatusFilter(f.key)}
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
                        <Loading text="Chargement des remboursements..." />
                    ) : settlements.length === 0 ? (
                        <EmptyState
                            title="Aucun remboursement"
                            description="Les remboursements déclarés entre membres apparaîtront ici."
                        />
                    ) : (
                        <ul className="settlements-list">
                            {settlements.map((s) => {
                                const badge = statusBadge(s.status);
                                return (
                                    <li key={s.id} className="settlement-card">
                                        <div className="settlement-card-top">
                                            <div>
                                                <strong className="settlement-title">
                                                    {s.from_user?.name || "Membre"}{" "}
                                                    → {s.to_user?.name || "Membre"} ·{" "}
                                                    {Number(s.amount).toLocaleString(
                                                        "fr-FR",
                                                        {
                                                            minimumFractionDigits: 2,
                                                            maximumFractionDigits: 2,
                                                        }
                                                    )}{" "}
                                                    {s.currency}
                                                </strong>
                                                <span className="settlement-meta">
                                                    {methodLabel(s.payment_method)} ·{" "}
                                                    {formatDate(s.created_at)}
                                                    {s.currency !== "DZD" &&
                                                        ` · ≈ ${s.amount_dzd} DZD`}
                                                </span>
                                            </div>
                                            <Badge
                                                variant={badge.variant}
                                                size="small"
                                            >
                                                {badge.text}
                                            </Badge>
                                        </div>

                                        {s.note && (
                                            <p className="settlement-note">
                                                « {s.note} »
                                            </p>
                                        )}

                                        {s.can_respond && (
                                            <div className="settlement-actions">
                                                <Button
                                                    variant="secondary"
                                                    size="small"
                                                    disabled={respondingId === s.id}
                                                    onClick={() =>
                                                        handleRespond(s.id, "confirm")
                                                    }
                                                >
                                                    Confirmer la réception
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    size="small"
                                                    className="group-danger-btn"
                                                    disabled={respondingId === s.id}
                                                    onClick={() =>
                                                        handleRespond(s.id, "refuse")
                                                    }
                                                >
                                                    Refuser
                                                </Button>
                                            </div>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </article>

                {/* Right Column: Declare Settlement Form (matching Figma) */}
                <aside className="group-panel">
                    <div className="group-panel-head">
                        <h2 className="group-panel-title">
                            Déclarer un remboursement
                        </h2>
                    </div>

                    <p className="group-invite-card-desc">
                        Vous avez remboursé un membre ? Déclarez-le ici. Le
                        bénéficiaire pourra ensuite confirmer ou refuser la
                        réception.
                    </p>

                    {otherMembers.length === 0 ? (
                        <p className="group-invite-card-desc">
                            Aucun autre membre dans le groupe pour déclarer un
                            remboursement.
                        </p>
                    ) : (
                        <form
                            className="expense-form"
                            onSubmit={handleDeclareSubmit}
                            noValidate
                        >
                            {formError && (
                                <p className="input-error-text" role="alert">
                                    {formError}
                                </p>
                            )}

                            <div className="input-group">
                                <label
                                    htmlFor="settle-to"
                                    className="input-label"
                                >
                                    Qui avez-vous remboursé ?
                                </label>
                                <select
                                    id="settle-to"
                                    className="form-input create-group-select"
                                    value={toUserId}
                                    onChange={(e) => setToUserId(e.target.value)}
                                >
                                    {otherMembers.map((m) => (
                                        <option key={m.id} value={m.id}>
                                            {m.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="group-settings-dates">
                                <Input
                                    label="Montant remboursé"
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    name="settleAmount"
                                    placeholder="0.00"
                                    value={amount}
                                    onChange={(e) => setAmount(e.target.value)}
                                    required
                                />

                                <div className="input-group">
                                    <label
                                        htmlFor="settle-currency"
                                        className="input-label"
                                    >
                                        Devise
                                    </label>
                                    <select
                                        id="settle-currency"
                                        className="form-input create-group-select"
                                        value={currency}
                                        onChange={(e) =>
                                            setCurrency(e.target.value)
                                        }
                                    >
                                        {CURRENCIES.map((c) => (
                                            <option key={c} value={c}>
                                                {c}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {currency !== "DZD" && (
                                <Input
                                    label={`Taux (1 ${currency} → DZD)`}
                                    type="number"
                                    step="0.000001"
                                    min="0.000001"
                                    name="settleRate"
                                    placeholder="Ex. 145.00"
                                    value={exchangeRate}
                                    onChange={(e) =>
                                        setExchangeRate(e.target.value)
                                    }
                                    required
                                />
                            )}

                            <div className="input-group">
                                <span className="input-label">
                                    Mode de paiement
                                </span>
                                <div className="expense-split-toggle">
                                    {PAYMENT_METHODS.map((pm) => (
                                        <button
                                            key={pm.value}
                                            type="button"
                                            className={`groups-filter-pill ${
                                                paymentMethod === pm.value
                                                    ? "is-active"
                                                    : ""
                                            }`}
                                            onClick={() =>
                                                setPaymentMethod(pm.value)
                                            }
                                        >
                                            {pm.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="input-group">
                                <label
                                    htmlFor="settle-note"
                                    className="input-label"
                                >
                                    Note (facultatif)
                                </label>
                                <textarea
                                    id="settle-note"
                                    rows={2}
                                    placeholder="Ex. Virement effectué ce soir..."
                                    value={note}
                                    onChange={(e) => setNote(e.target.value)}
                                    className="form-input create-group-textarea"
                                />
                            </div>

                            <Button
                                variant="secondary"
                                type="submit"
                                disabled={isSubmitting}
                            >
                                {isSubmitting
                                    ? "Envoi en cours..."
                                    : "Envoyer pour confirmation"}
                            </Button>
                        </form>
                    )}
                </aside>
            </section>
        </div>
    );
}

export default SettlementsTab;

import { useCallback, useEffect, useMemo, useState } from "react";
import Avatar from "../common/Avatar";
import Badge from "../common/Badge";
import Button from "../common/Button";
import EmptyState from "../common/EmptyState";
import Input from "../common/Input";
import Loading from "../common/Loading";
import Modal from "../common/Modal";
import SearchBar from "../common/SearchBar";
import { useAuth } from "../../hooks/useAuth";
import financeService from "../../services/financeService";

const EXPENSE_CATEGORIES = [
    "Logement",
    "Courses",
    "Factures",
    "Loisirs",
    "Transport",
    "Maison",
    "Autre",
];

const CURRENCIES = ["DZD", "EUR", "USD"];

function formatMoney(value, currency = "DZD") {
    const num = Number(value || 0);
    const formatted = Number.isNaN(num)
        ? value
        : num.toLocaleString("fr-FR", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
          });
    return `${formatted} ${currency}`;
}

function formatDateShort(dateStr) {
    if (!dateStr) return "—";
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

function ExpensesTab({ group, currentUserId, onFinanceChanged }) {
    const { user } = useAuth();
    const members = useMemo(() => group.members || [], [group.members]);
    const preferredCurrency = CURRENCIES.includes(user?.default_currency)
        ? user.default_currency
        : group.currency || "DZD";

    const [expenses, setExpenses] = useState([]);
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");
    const [feedback, setFeedback] = useState(null);

    // Filters
    const [search, setSearch] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("");
    const [currencyFilter, setCurrencyFilter] = useState("");
    const [payerFilter, setPayerFilter] = useState("");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");
    const [page, setPage] = useState(1);

    // Detail Modal
    const [selectedExpense, setSelectedExpense] = useState(null);
    const [isDetailOpen, setIsDetailOpen] = useState(false);

    // Create / Edit Modal
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingExpense, setEditingExpense] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formError, setFormError] = useState("");

    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [category, setCategory] = useState("Courses");
    const [amount, setAmount] = useState("");
    const [currency, setCurrency] = useState(preferredCurrency);
    const [exchangeRate, setExchangeRate] = useState("");
    const [rateUpdatedAt, setRateUpdatedAt] = useState(null);
    const [rateIsStale, setRateIsStale] = useState(false);
    const [rateLoading, setRateLoading] = useState(false);
    const [rateError, setRateError] = useState("");
    const [expenseDate, setExpenseDate] = useState(() =>
        new Date().toISOString().slice(0, 10)
    );
    const [splitType, setSplitType] = useState("equal");
    const [selectedPayers, setSelectedPayers] = useState({});
    const [payerEditedManually, setPayerEditedManually] = useState(false);
    const [selectedParticipants, setSelectedParticipants] = useState({});
    const [customShares, setCustomShares] = useState({});
    const [receiptFile, setReceiptFile] = useState(null);
    const [removeReceipt, setRemoveReceipt] = useState(false);

    const [reloadKey, setReloadKey] = useState(0);

    const fetchExpenses = useCallback(() => {
        setIsLoading(true);
        setError("");
        setReloadKey((prev) => prev + 1);
    }, []);

    useEffect(() => {
        let isMounted = true;

        async function loadExpenses() {
            try {
                const res = await financeService.getExpenses(group.id, {
                    page,
                    per_page: 10,
                    search,
                    category: categoryFilter,
                    currency: currencyFilter,
                    payer_id: payerFilter,
                    date_from: dateFrom,
                    date_to: dateTo,
                });
                if (isMounted) {
                    setExpenses(res?.data || []);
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
                        err?.message || "Impossible de charger les dépenses."
                    );
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        }

        loadExpenses();

        return () => {
            isMounted = false;
        };
    }, [
        group.id,
        page,
        search,
        categoryFilter,
        currencyFilter,
        payerFilter,
        dateFrom,
        dateTo,
        reloadKey,
    ]);

    const openCreateModal = () => {
        setEditingExpense(null);
        setFormError("");
        setTitle("");
        setDescription("");
        setCategory("Courses");
        setAmount("");
        setCurrency(preferredCurrency);
        setExchangeRate("");
        setRateUpdatedAt(null);
        setRateIsStale(false);
        setRateError("");
        setExpenseDate(new Date().toISOString().slice(0, 10));
        setSplitType("equal");
        setReceiptFile(null);
        setRemoveReceipt(false);

        const initPayers = {};
        const initParticipants = {};
        const initShares = {};
        members.forEach((m) => {
            initPayers[m.id] = m.id === currentUserId ? "" : false;
            initParticipants[m.id] = true;
            initShares[m.id] = "";
        });
        setSelectedPayers(initPayers);
        setPayerEditedManually(false);
        setSelectedParticipants(initParticipants);
        setCustomShares(initShares);
        setIsFormOpen(true);
    };

    const openEditModal = (expense) => {
        setEditingExpense(expense);
        setFormError("");
        setTitle(expense.title || "");
        setDescription(expense.description || "");
        setCategory(expense.category || "Autre");
        setAmount(String(expense.amount || ""));
        setCurrency(expense.currency || "DZD");
        setExchangeRate(
            expense.currency === "DZD" ? "" : String(expense.exchange_rate || "")
        );
        setRateUpdatedAt(null);
        setRateIsStale(false);
        setRateError("");
        setExpenseDate(expense.expense_date || new Date().toISOString().slice(0, 10));
        setSplitType(expense.split_type || "equal");
        setReceiptFile(null);
        setRemoveReceipt(false);

        const payerMap = {};
        (expense.payers || []).forEach((p) => {
            payerMap[p.user_id] = String(p.amount_paid);
        });

        const shareMap = {};
        const partMap = {};
        (expense.shares || []).forEach((s) => {
            partMap[s.user_id] = true;
            shareMap[s.user_id] = String(s.share_amount);
        });

        const nextPayers = {};
        const nextParticipants = {};
        const nextShares = {};
        members.forEach((m) => {
            nextPayers[m.id] = payerMap[m.id] !== undefined ? payerMap[m.id] : false;
            nextParticipants[m.id] = Boolean(partMap[m.id]);
            nextShares[m.id] = shareMap[m.id] || "";
        });

        setSelectedPayers(nextPayers);
        setPayerEditedManually(true);
        setSelectedParticipants(nextParticipants);
        setCustomShares(nextShares);
        setIsDetailOpen(false);
        setIsFormOpen(true);
    };

    useEffect(() => {
        if (!isFormOpen) return;

        if (currency === "DZD") {
            return;
        }

        // Preserve existing fixed rate when editing an expense in the same foreign currency
        if (
            editingExpense &&
            editingExpense.currency === currency &&
            editingExpense.exchange_rate
        ) {
            return;
        }

        let isMounted = true;

        async function loadRate() {
            setRateLoading(true);
            setRateError("");
            try {
                const data = await financeService.getExchangeRate(currency);
                if (isMounted) {
                    setExchangeRate(String(data.rate || ""));
                    setRateUpdatedAt(data.updated_at || null);
                    setRateIsStale(Boolean(data.stale));
                }
            } catch (err) {
                if (isMounted) {
                    setRateError(
                        err?.message ||
                            `Impossible de récupérer le taux ${currency} → DZD.`
                    );
                }
            } finally {
                if (isMounted) {
                    setRateLoading(false);
                }
            }
        }

        loadRate();

        return () => {
            isMounted = false;
        };
    }, [isFormOpen, currency, editingExpense]);

    const handleCurrencyChange = (nextCurrency) => {
        setCurrency(nextCurrency);
        setRateError("");
        setRateUpdatedAt(null);
        setRateIsStale(false);
        if (nextCurrency === "DZD") {
            setExchangeRate("");
        } else if (
            editingExpense &&
            editingExpense.currency === nextCurrency &&
            editingExpense.exchange_rate
        ) {
            setExchangeRate(String(editingExpense.exchange_rate));
        } else {
            setExchangeRate("");
        }
    };

    const handleRefreshRate = async () => {
        if (currency === "DZD") return;
        setRateLoading(true);
        setRateError("");
        try {
            const data = await financeService.getExchangeRate(currency);
            setExchangeRate(String(data.rate || ""));
            setRateUpdatedAt(data.updated_at || null);
            setRateIsStale(Boolean(data.stale));
        } catch (err) {
            setRateError(
                err?.message ||
                    `Impossible de récupérer le taux ${currency} → DZD.`
            );
        } finally {
            setRateLoading(false);
        }
    };

    const estimatedDzd = useMemo(() => {
        if (currency === "DZD") return null;
        const amt = Number(amount);
        const rate = Number(exchangeRate);
        if (!amt || amt <= 0 || !rate || rate <= 0) return null;
        return (amt * rate).toLocaleString("fr-FR", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
    }, [amount, currency, exchangeRate]);

    const handleOpenDetail = async (expense) => {
        setSelectedExpense(expense);
        setIsDetailOpen(true);
        try {
            const fresh = await financeService.getExpense(group.id, expense.id);
            setSelectedExpense(fresh);
        } catch {
            // Keep list item if refresh fails
        }
    };

    const handleAmountChange = (nextAmount) => {
        setAmount(nextAmount);
        if (!payerEditedManually) {
            const activeIds = Object.entries(selectedPayers)
                .filter(([, v]) => v !== false && v !== undefined)
                .map(([id]) => Number(id));
            if (activeIds.length === 1) {
                setSelectedPayers((prev) => ({
                    ...prev,
                    [activeIds[0]]: nextAmount,
                }));
            }
        }
    };

    const handleTogglePayer = (memberId) => {
        setSelectedPayers((prev) => {
            const current = prev[memberId];
            if (current === false || current === undefined) {
                const activeCount = Object.values(prev).filter(
                    (v) => v !== false && v !== undefined
                ).length;
                return {
                    ...prev,
                    [memberId]: activeCount === 0 && amount ? amount : "0",
                };
            }
            return { ...prev, [memberId]: false };
        });
    };

    const handleToggleParticipant = (memberId) => {
        setSelectedParticipants((prev) => ({
            ...prev,
            [memberId]: !prev[memberId],
        }));
    };

    const payerSumPreview = useMemo(() => {
        return Object.values(selectedPayers).reduce((acc, val) => {
            if (val === false || val === undefined || val === "") return acc;
            const n = Number(val);
            return Number.isNaN(n) ? acc : acc + n;
        }, 0);
    }, [selectedPayers]);

    const customShareSumPreview = useMemo(() => {
        return members.reduce((acc, m) => {
            if (!selectedParticipants[m.id]) return acc;
            const n = Number(customShares[m.id] || 0);
            return Number.isNaN(n) ? acc : acc + n;
        }, 0);
    }, [members, selectedParticipants, customShares]);

    const handleFormSubmit = async (e) => {
        e.preventDefault();
        setFormError("");

        const payersPayload = [];
        const activePayerEntries = Object.entries(selectedPayers).filter(
            ([, val]) => val !== false && val !== undefined
        );

        activePayerEntries.forEach(([uid, val]) => {
            // If a single payer is checked and its amount field was left empty, default to total amount
            const resolvedVal =
                val === "" && activePayerEntries.length === 1 ? amount : val;
            if (resolvedVal !== "") {
                payersPayload.push({
                    user_id: Number(uid),
                    amount_paid: String(resolvedVal),
                });
            }
        });

        const participantIds = members
            .filter((m) => selectedParticipants[m.id])
            .map((m) => m.id);

        if (!title.trim()) {
            setFormError("Le nom de la dépense est obligatoire.");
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
        if (payersPayload.length === 0) {
            setFormError("Sélectionnez au moins un payeur.");
            return;
        }
        if (participantIds.length === 0) {
            setFormError("Sélectionnez au moins un participant.");
            return;
        }

        const formData = new FormData();
        formData.append("title", title.trim());
        if (description.trim()) {
            formData.append("description", description.trim());
        }
        formData.append("category", category);
        formData.append("amount", String(amount));
        formData.append("currency", currency);
        if (currency !== "DZD" && exchangeRate) {
            formData.append("exchange_rate", String(exchangeRate));
        }
        formData.append("split_type", splitType);
        formData.append("expense_date", expenseDate);

        payersPayload.forEach((p, idx) => {
            formData.append(`payers[${idx}][user_id]`, String(p.user_id));
            formData.append(`payers[${idx}][amount_paid]`, p.amount_paid);
        });

        if (splitType === "equal") {
            participantIds.forEach((uid, idx) => {
                formData.append(`participant_ids[${idx}]`, String(uid));
            });
        } else {
            participantIds.forEach((uid, idx) => {
                formData.append(`shares[${idx}][user_id]`, String(uid));
                formData.append(
                    `shares[${idx}][share_amount]`,
                    String(customShares[uid] || "0")
                );
            });
        }

        if (receiptFile) {
            formData.append("receipt", receiptFile);
        }
        if (editingExpense && removeReceipt) {
            formData.append("remove_receipt", "1");
        }

        setIsSubmitting(true);
        try {
            if (editingExpense) {
                await financeService.updateExpense(
                    group.id,
                    editingExpense.id,
                    formData
                );
                setFeedback({
                    type: "success",
                    message: "Dépense modifiée avec succès.",
                });
            } else {
                await financeService.createExpense(group.id, formData);
                setFeedback({
                    type: "success",
                    message: "Dépense ajoutée avec succès.",
                });
            }
            setIsFormOpen(false);
            await fetchExpenses();
            onFinanceChanged?.();
        } catch (err) {
            const firstFieldErr = err?.errors
                ? Object.values(err.errors).flat()[0]
                : null;
            setFormError(
                firstFieldErr ||
                    err?.message ||
                    "Impossible d'enregistrer la dépense."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteExpense = async (expense) => {
        if (
            !window.confirm(
                `Supprimer définitivement la dépense « ${expense.title} » ?`
            )
        ) {
            return;
        }

        try {
            await financeService.deleteExpense(group.id, expense.id);
            setIsDetailOpen(false);
            setSelectedExpense(null);
            setFeedback({
                type: "success",
                message: "Dépense supprimée.",
            });
            await fetchExpenses();
            onFinanceChanged?.();
        } catch (err) {
            setFeedback({
                type: "error",
                message:
                    err?.message || "Impossible de supprimer cette dépense.",
            });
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

            {/* Toolbar (Figma Expenses list) */}
            <section className="group-panel">
                <div className="finance-toolbar">
                    <div className="finance-toolbar-filters">
                        <SearchBar
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setPage(1);
                            }}
                            placeholder="Rechercher une dépense..."
                        />

                        <select
                            className="form-input finance-filter-select"
                            value={categoryFilter}
                            onChange={(e) => {
                                setCategoryFilter(e.target.value);
                                setPage(1);
                            }}
                            aria-label="Filtrer par catégorie"
                        >
                            <option value="">Toutes catégories</option>
                            {EXPENSE_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                    {cat}
                                </option>
                            ))}
                        </select>

                        <select
                            className="form-input finance-filter-select"
                            value={currencyFilter}
                            onChange={(e) => {
                                setCurrencyFilter(e.target.value);
                                setPage(1);
                            }}
                            aria-label="Filtrer par devise"
                        >
                            <option value="">Toutes devises</option>
                            {CURRENCIES.map((cur) => (
                                <option key={cur} value={cur}>
                                    {cur}
                                </option>
                            ))}
                        </select>

                        <select
                            className="form-input finance-filter-select"
                            value={payerFilter}
                            onChange={(e) => {
                                setPayerFilter(e.target.value);
                                setPage(1);
                            }}
                            aria-label="Filtrer par payeur"
                        >
                            <option value="">Tous les payeurs</option>
                            {members.map((m) => (
                                <option key={m.id} value={m.id}>
                                    {m.name}
                                </option>
                            ))}
                        </select>

                        <input
                            type="date"
                            className="form-input finance-filter-date"
                            value={dateFrom}
                            onChange={(e) => {
                                setDateFrom(e.target.value);
                                setPage(1);
                            }}
                            aria-label="Date début"
                        />
                        <input
                            type="date"
                            className="form-input finance-filter-date"
                            value={dateTo}
                            onChange={(e) => {
                                setDateTo(e.target.value);
                                setPage(1);
                            }}
                            aria-label="Date fin"
                        />
                    </div>

                    <Button variant="secondary" onClick={openCreateModal}>
                        + Ajouter une dépense
                    </Button>
                </div>

                {error && (
                    <p className="input-error-text" role="alert">
                        {error}
                    </p>
                )}

                {isLoading ? (
                    <Loading text="Chargement des dépenses..." />
                ) : expenses.length === 0 ? (
                    <EmptyState
                        title="Aucune dépense enregistrée"
                        description="Ajoutez votre première dépense partagée pour calculer automatiquement les soldes du groupe."
                        action={
                            <Button variant="secondary" onClick={openCreateModal}>
                                + Ajouter une dépense
                            </Button>
                        }
                    />
                ) : (
                    <>
                        <div className="finance-table-wrap">
                            <table className="finance-table">
                                <thead>
                                    <tr>
                                        <th>Description</th>
                                        <th>Date</th>
                                        <th>Créé par</th>
                                        <th>Payeurs & Parts</th>
                                        <th>Statut</th>
                                        <th className="is-right">Montant</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {expenses.map((expense) => (
                                        <tr
                                            key={expense.id}
                                            className="finance-table-row"
                                            onClick={() => handleOpenDetail(expense)}
                                        >
                                            <td>
                                                <div className="finance-expense-cell">
                                                    <strong>{expense.title}</strong>
                                                    <span className="finance-expense-cat">
                                                        {expense.category}
                                                        {expense.has_receipt && " · Justificatif"}
                                                    </span>
                                                </div>
                                            </td>
                                            <td>{formatDateShort(expense.expense_date)}</td>
                                            <td>{expense.creator?.name || "Membre"}</td>
                                            <td>
                                                <span className="finance-meta-text">
                                                    {(expense.payers || []).length} payeur(s) ·{" "}
                                                    {(expense.shares || []).length} participant(s)
                                                </span>
                                            </td>
                                            <td>
                                                <div className="finance-badge-row">
                                                    <Badge variant="neutral" size="small">
                                                        {expense.split_type === "equal"
                                                            ? "Égale"
                                                            : "Personnalisée"}
                                                    </Badge>
                                                    {expense.currency !== "DZD" && (
                                                        <Badge variant="warning" size="small">
                                                            {expense.currency}
                                                        </Badge>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="is-right">
                                                <div className="finance-amount-cell">
                                                    <strong>
                                                        {formatMoney(
                                                            expense.amount,
                                                            expense.currency
                                                        )}
                                                    </strong>
                                                    {expense.currency !== "DZD" && (
                                                        <span>
                                                            ≈ {formatMoney(expense.amount_dzd, "DZD")}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {meta.last_page > 1 && (
                            <div className="finance-pagination">
                                <span className="finance-meta-text">
                                    Page {meta.current_page} sur {meta.last_page} ({meta.total}{" "}
                                    dépenses)
                                </span>
                                <div className="finance-pagination-btns">
                                    <Button
                                        variant="outline"
                                        size="small"
                                        disabled={meta.current_page <= 1}
                                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                                    >
                                        Précédent
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="small"
                                        disabled={meta.current_page >= meta.last_page}
                                        onClick={() =>
                                            setPage((p) => Math.min(meta.last_page, p + 1))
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

            {/* Expense Detail Modal (matching Figma Détail de la dépense) */}
            <Modal
                isOpen={isDetailOpen && Boolean(selectedExpense)}
                onClose={() => setIsDetailOpen(false)}
                title={selectedExpense?.title || "Détail de la dépense"}
            >
                {selectedExpense && (
                    <div className="expense-detail-body">
                        <div className="expense-detail-badges">
                            <Badge variant="neutral" size="small">
                                {selectedExpense.category}
                            </Badge>
                            <Badge variant="neutral" size="small">
                                {selectedExpense.split_type === "equal"
                                    ? "Répartition égale"
                                    : "Répartition personnalisée"}
                            </Badge>
                            {selectedExpense.currency !== "DZD" && (
                                <Badge variant="warning" size="small">
                                    Converti {selectedExpense.currency}
                                </Badge>
                            )}
                        </div>

                        {selectedExpense.description && (
                            <p className="expense-detail-desc">
                                {selectedExpense.description}
                            </p>
                        )}

                        <div className="expense-detail-amounts">
                            <div>
                                <span className="group-info-label">Montant total</span>
                                <strong className="expense-detail-big">
                                    {formatMoney(
                                        selectedExpense.amount,
                                        selectedExpense.currency
                                    )}
                                </strong>
                            </div>
                            <div>
                                <span className="group-info-label">Converti en DZD</span>
                                <strong className="expense-detail-big is-teal">
                                    {formatMoney(selectedExpense.amount_dzd, "DZD")}
                                </strong>
                            </div>
                            <div>
                                <span className="group-info-label">Taux appliqué</span>
                                <strong className="group-info-value">
                                    1 {selectedExpense.currency} = {selectedExpense.exchange_rate}{" "}
                                    DZD
                                </strong>
                            </div>
                            <div>
                                <span className="group-info-label">Date</span>
                                <strong className="group-info-value">
                                    {formatDateShort(selectedExpense.expense_date)}
                                </strong>
                            </div>
                        </div>

                        {selectedExpense.has_receipt && (
                            <div className="expense-detail-receipt">
                                <span className="group-info-label">Justificatif</span>
                                <a
                                    href={financeService.getReceiptDownloadUrl(
                                        group.id,
                                        selectedExpense.id
                                    )}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="group-panel-link"
                                >
                                    Ouvrir le justificatif (PDF / Image)
                                </a>
                            </div>
                        )}

                        <div className="expense-detail-lists">
                            <div className="expense-detail-subcard">
                                <h4>Payeurs</h4>
                                <ul>
                                    {(selectedExpense.payers || []).map((p) => (
                                        <li key={p.user_id}>
                                            <span>{p.name}</span>
                                            <strong>
                                                {formatMoney(
                                                    p.amount_paid,
                                                    selectedExpense.currency
                                                )}
                                            </strong>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="expense-detail-subcard">
                                <h4>Participants et parts</h4>
                                <ul>
                                    {(selectedExpense.shares || []).map((s) => (
                                        <li key={s.user_id}>
                                            <span>{s.name}</span>
                                            <strong>
                                                {formatMoney(
                                                    s.share_amount,
                                                    selectedExpense.currency
                                                )}
                                            </strong>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>

                        <div className="create-group-actions">
                            {selectedExpense.can_delete && (
                                <Button
                                    variant="outline"
                                    className="group-danger-btn"
                                    onClick={() => handleDeleteExpense(selectedExpense)}
                                >
                                    Supprimer
                                </Button>
                            )}
                            {selectedExpense.can_edit && (
                                <Button
                                    variant="primary"
                                    onClick={() => openEditModal(selectedExpense)}
                                >
                                    Modifier
                                </Button>
                            )}
                            <Button
                                variant="outline"
                                onClick={() => setIsDetailOpen(false)}
                            >
                                Fermer
                            </Button>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Create / Edit Expense Modal (matching Figma Ajouter une dépense) */}
            <Modal
                isOpen={isFormOpen}
                onClose={() => !isSubmitting && setIsFormOpen(false)}
                title={
                    editingExpense ? "Modifier la dépense" : "Ajouter une dépense"
                }
            >
                <form className="expense-form" onSubmit={handleFormSubmit} noValidate>
                    {formError && (
                        <p className="input-error-text" role="alert">
                            {formError}
                        </p>
                    )}

                    <Input
                        label="Nom de la dépense"
                        type="text"
                        name="title"
                        placeholder="Ex. Livraison meubles — salon"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        required
                    />

                    <div className="input-group">
                        <label htmlFor="exp-desc" className="input-label">
                            Description (facultatif)
                        </label>
                        <textarea
                            id="exp-desc"
                            rows={2}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            className="form-input create-group-textarea"
                        />
                    </div>

                    <div className="group-settings-dates">
                        <Input
                            label="Montant total"
                            type="number"
                            step="0.01"
                            min="0.01"
                            name="amount"
                            placeholder="0.00"
                            value={amount}
                            onChange={(e) => handleAmountChange(e.target.value)}
                            required
                        />

                        <div className="input-group">
                            <label htmlFor="exp-currency" className="input-label">
                                Devise
                            </label>
                            <select
                                id="exp-currency"
                                value={currency}
                                onChange={(e) => handleCurrencyChange(e.target.value)}
                                className="form-input create-group-select"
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
                        <div className="expense-conversion-box">
                            <div className="expense-conversion-head">
                                <span>
                                    {rateLoading
                                        ? `Récupération du taux ${currency} → DZD...`
                                        : estimatedDzd
                                          ? `Montant converti estimé : ${Number(amount || 0).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency} ≈ ${estimatedDzd} DZD`
                                          : `Taux de conversion ${currency} → DZD`}
                                </span>
                                <button
                                    type="button"
                                    className="group-panel-link"
                                    onClick={handleRefreshRate}
                                    disabled={rateLoading}
                                >
                                    Actualiser le taux
                                </button>
                            </div>

                            {rateError && (
                                <p className="input-error-text" role="alert">
                                    {rateError}
                                </p>
                            )}

                            <Input
                                label={`Taux appliqué (1 ${currency} → DZD, ajustable)`}
                                type="number"
                                step="0.000001"
                                min="0.000001"
                                name="exchangeRate"
                                placeholder="Ex. 149.99"
                                value={exchangeRate}
                                onChange={(e) => setExchangeRate(e.target.value)}
                                required
                            />

                            {rateUpdatedAt && (
                                <span className="create-group-hint">
                                    {rateIsStale
                                        ? `API temporairement indisponible — dernier taux en cache du ${formatDateShort(rateUpdatedAt)} utilisé (ajustable)`
                                        : `Taux du marché mis à jour le : ${formatDateShort(rateUpdatedAt)} (modifiable manuellement si besoin)`}
                                </span>
                            )}
                            {editingExpense &&
                                editingExpense.currency === currency &&
                                !rateUpdatedAt && (
                                    <span className="create-group-hint">
                                        Taux figé conservé pour cette dépense.
                                        Cliquez sur « Actualiser le taux » pour
                                        charger le taux du jour.
                                    </span>
                                )}
                        </div>
                    )}

                    <div className="group-settings-dates">
                        <Input
                            label="Date"
                            type="date"
                            name="expenseDate"
                            value={expenseDate}
                            onChange={(e) => setExpenseDate(e.target.value)}
                            required
                        />

                        <div className="input-group">
                            <label htmlFor="exp-cat" className="input-label">
                                Catégorie
                            </label>
                            <select
                                id="exp-cat"
                                value={category}
                                onChange={(e) => setCategory(e.target.value)}
                                className="form-input create-group-select"
                            >
                                {EXPENSE_CATEGORIES.map((cat) => (
                                    <option key={cat} value={cat}>
                                        {cat}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="input-group">
                        <label htmlFor="exp-receipt" className="input-label">
                            Justificatif (Image ou PDF, max 5 Mo)
                        </label>
                        <input
                            id="exp-receipt"
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp,.pdf"
                            onChange={(e) => {
                                setReceiptFile(e.target.files?.[0] || null);
                                setRemoveReceipt(false);
                            }}
                            className="form-input"
                        />
                        {editingExpense?.has_receipt && !receiptFile && (
                            <label className="expense-checkbox-inline">
                                <input
                                    type="checkbox"
                                    checked={removeReceipt}
                                    onChange={(e) => setRemoveReceipt(e.target.checked)}
                                />
                                <span>Supprimer le justificatif actuel</span>
                            </label>
                        )}
                    </div>

                    {/* Section 2: Qui a payé ? */}
                    <div className="expense-form-section">
                        <div className="expense-form-section-head">
                            <strong>Qui a payé ?</strong>
                            <span className="finance-meta-text">
                                Total payé : {payerSumPreview.toFixed(2)} /{" "}
                                {Number(amount || 0).toFixed(2)} {currency}
                            </span>
                        </div>
                        <div className="expense-member-checks">
                            {members.map((m) => {
                                const isChecked =
                                    selectedPayers[m.id] !== false &&
                                    selectedPayers[m.id] !== undefined;
                                return (
                                    <div key={m.id} className="expense-member-check-row">
                                        <label className="expense-checkbox-inline">
                                            <input
                                                type="checkbox"
                                                checked={isChecked}
                                                onChange={() => handleTogglePayer(m.id)}
                                            />
                                            <Avatar name={m.name} size="small" />
                                            <span>{m.name}</span>
                                        </label>
                                        {isChecked && (
                                            <input
                                                type="number"
                                                step="0.01"
                                                min="0.01"
                                                className="form-input expense-inline-amount"
                                                value={selectedPayers[m.id]}
                                                onChange={(e) => {
                                                    setPayerEditedManually(true);
                                                    setSelectedPayers((prev) => ({
                                                        ...prev,
                                                        [m.id]: e.target.value,
                                                    }));
                                                }}
                                                aria-label={`Montant payé par ${m.name}`}
                                            />
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Section 3 & 4: Participants et répartition */}
                    <div className="expense-form-section">
                        <div className="expense-form-section-head">
                            <strong>Participants & Répartition</strong>
                            <div className="expense-split-toggle">
                                <button
                                    type="button"
                                    className={`groups-filter-pill ${
                                        splitType === "equal" ? "is-active" : ""
                                    }`}
                                    onClick={() => setSplitType("equal")}
                                >
                                    Répartir équitablement
                                </button>
                                <button
                                    type="button"
                                    className={`groups-filter-pill ${
                                        splitType === "custom" ? "is-active" : ""
                                    }`}
                                    onClick={() => setSplitType("custom")}
                                >
                                    Répartition personnalisée
                                </button>
                            </div>
                        </div>

                        {splitType === "custom" && (
                            <span className="finance-meta-text">
                                Total réparti : {customShareSumPreview.toFixed(2)} /{" "}
                                {Number(amount || 0).toFixed(2)} {currency}
                            </span>
                        )}

                        <div className="expense-member-checks">
                            {members.map((m) => {
                                const isIncluded = Boolean(selectedParticipants[m.id]);
                                return (
                                    <div key={m.id} className="expense-member-check-row">
                                        <label className="expense-checkbox-inline">
                                            <input
                                                type="checkbox"
                                                checked={isIncluded}
                                                onChange={() =>
                                                    handleToggleParticipant(m.id)
                                                }
                                            />
                                            <Avatar name={m.name} size="small" />
                                            <span>{m.name}</span>
                                        </label>
                                        {splitType === "custom" && isIncluded && (
                                            <input
                                                type="number"
                                                step="0.01"
                                                min="0.01"
                                                className="form-input expense-inline-amount"
                                                value={customShares[m.id] || ""}
                                                onChange={(e) =>
                                                    setCustomShares((prev) => ({
                                                        ...prev,
                                                        [m.id]: e.target.value,
                                                    }))
                                                }
                                                placeholder="0.00"
                                                aria-label={`Part de ${m.name}`}
                                            />
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="expense-form-actions">
                        {formError && (
                            <p className="input-error-text" role="alert">
                                {formError}
                            </p>
                        )}
                        <div className="expense-form-actions-buttons">
                            <Button
                                variant="outline"
                                type="button"
                                onClick={() => setIsFormOpen(false)}
                                disabled={isSubmitting}
                            >
                                Annuler
                            </Button>
                            <Button
                                variant="secondary"
                                type="submit"
                                disabled={isSubmitting}
                            >
                                {isSubmitting
                                    ? "Enregistrement..."
                                    : editingExpense
                                      ? "Enregistrer les modifications"
                                      : "Enregistrer la dépense"}
                            </Button>
                        </div>
                    </div>
                </form>
            </Modal>
        </div>
    );
}

export default ExpensesTab;

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "../common/Button";
import Input from "../common/Input";
import Modal from "../common/Modal";
import "./CreateGroupModal.css";

const CATEGORIES = ["Colocation", "Voyage", "Études", "Autre"];

const CURRENCIES = [
    { value: "DZD", label: "DZD — Dinar algérien" },
    { value: "EUR", label: "EUR — Euro" },
    { value: "USD", label: "USD — Dollar américain" },
];

const INITIAL_FORM = {
    name: "",
    description: "",
    category: "Colocation",
    currency: "DZD",
    startDate: "",
    endDate: "",
};

function CreateGroupModal({ isOpen, onClose, onCreateGroup }) {
    const navigate = useNavigate();
    const [formData, setFormData] = useState(INITIAL_FORM);
    const [errors, setErrors] = useState({});
    const [submitError, setSubmitError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [createdGroup, setCreatedGroup] = useState(null);
    const [isCopied, setIsCopied] = useState(false);

    const handleClose = () => {
        if (isSubmitting) return;
        setFormData(INITIAL_FORM);
        setErrors({});
        setSubmitError("");
        setCreatedGroup(null);
        setIsCopied(false);
        onClose();
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));

        if (errors[name]) {
            setErrors((prev) => ({
                ...prev,
                [name]: "",
            }));
        }
    };

    const validateForm = () => {
        const nextErrors = {};
        const trimmedName = formData.name.trim();

        if (!trimmedName) {
            nextErrors.name = "Le nom du groupe est obligatoire.";
        } else if (trimmedName.length < 3) {
            nextErrors.name =
                "Le nom du groupe est obligatoire (3 caractères minimum).";
        }

        if (
            formData.startDate &&
            formData.endDate &&
            formData.endDate < formData.startDate
        ) {
            nextErrors.endDate =
                "La date de fin ne peut pas être antérieure à la date de début.";
        }

        return nextErrors;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitError("");
        const validationErrors = validateForm();
        setErrors(validationErrors);

        if (Object.keys(validationErrors).length > 0) {
            return;
        }

        setIsSubmitting(true);
        try {
            const created = await onCreateGroup(formData);
            setFormData(INITIAL_FORM);
            setErrors({});
            setCreatedGroup(created);
        } catch (err) {
            if (err?.errors && typeof err.errors === "object") {
                const fieldErrors = {};
                if (err.errors.name) {
                    fieldErrors.name = Array.isArray(err.errors.name)
                        ? err.errors.name[0]
                        : err.errors.name;
                }
                if (err.errors.category) {
                    fieldErrors.category = Array.isArray(err.errors.category)
                        ? err.errors.category[0]
                        : err.errors.category;
                }
                if (err.errors.currency) {
                    fieldErrors.currency = Array.isArray(err.errors.currency)
                        ? err.errors.currency[0]
                        : err.errors.currency;
                }
                if (err.errors.end_date) {
                    fieldErrors.endDate = Array.isArray(err.errors.end_date)
                        ? err.errors.end_date[0]
                        : err.errors.end_date;
                }
                setErrors((prev) => ({ ...prev, ...fieldErrors }));
            }
            setSubmitError(
                err?.message || "Impossible de créer le groupe pour le moment."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleCopyCode = async () => {
        const code = createdGroup?.invitation_code;
        if (!code) return;
        try {
            await navigator.clipboard.writeText(code);
            setIsCopied(true);
        } catch {
            setIsCopied(false);
        }
    };

    const handleOpenGroup = () => {
        const targetId = createdGroup?.id;
        handleClose();
        if (targetId) {
            navigate(`/groups/${targetId}`);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={handleClose}
            title={createdGroup ? "Groupe créé" : "Créer un groupe"}
        >
            {createdGroup ? (
                <div className="create-group-success">
                    <div className="create-group-success-badge" aria-hidden="true">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                            <path d="m9 12 2 2 4-4" />
                        </svg>
                    </div>

                    <h3 className="create-group-success-title">
                        Groupe créé avec succès !
                    </h3>
                    <p className="create-group-success-subtitle">
                        « {createdGroup.name} » est prêt. Vous en êtes
                        administrateur, invitez maintenant vos colocataires.
                    </p>

                    {createdGroup.invitation_code && (
                        <div className="create-group-code-box">
                            <span className="create-group-code-label">
                                Code d'invitation
                            </span>
                            <strong className="create-group-code-value">
                                {createdGroup.invitation_code}
                            </strong>
                            <div className="create-group-code-row">
                                <Button
                                    variant="primary"
                                    size="small"
                                    type="button"
                                    onClick={handleCopyCode}
                                >
                                    {isCopied ? "Code copié !" : "Copier le code"}
                                </Button>
                                <span className="create-group-code-expiry">
                                    Expire dans 7 jours · réutilisable
                                </span>
                            </div>
                            {isCopied && (
                                <span className="create-group-copy-feedback">
                                    Le code a été copié dans le presse-papiers.
                                </span>
                            )}
                        </div>
                    )}

                    <div className="create-group-success-actions">
                        <Button
                            variant="outline"
                            type="button"
                            onClick={handleClose}
                        >
                            Fermer
                        </Button>
                        <Button
                            variant="secondary"
                            type="button"
                            onClick={handleOpenGroup}
                        >
                            Ouvrir mon groupe
                        </Button>
                    </div>
                </div>
            ) : (
                <>
                    <p className="create-group-subtitle">
                        Rassemblez vos colocataires, amis ou camarades et
                        partagez vos dépenses en toute transparence.
                    </p>

                    <form
                        className="create-group-form"
                        onSubmit={handleSubmit}
                        noValidate
                    >
                        {submitError && (
                            <p className="input-error-text" role="alert">
                                {submitError}
                            </p>
                        )}
                        <Input
                            label="Nom du groupe"
                            type="text"
                            name="name"
                            placeholder="Ex. Colocation Hydra"
                            value={formData.name}
                            onChange={handleChange}
                            error={errors.name}
                            required
                        />

                        <div className="input-group">
                            <label htmlFor="description" className="input-label">
                                Description (facultatif)
                            </label>
                            <textarea
                                id="description"
                                name="description"
                                rows={3}
                                placeholder="Ex. Loyer, courses et charges de l'appartement..."
                                value={formData.description}
                                onChange={handleChange}
                                className="form-input create-group-textarea"
                            />
                        </div>

                        <div className="input-group">
                            <label htmlFor="category" className="input-label">
                                Catégorie
                            </label>
                            <select
                                id="category"
                                name="category"
                                value={formData.category}
                                onChange={handleChange}
                                className="form-input create-group-select"
                            >
                                {CATEGORIES.map((category) => (
                                    <option key={category} value={category}>
                                        {category}
                                    </option>
                                ))}
                            </select>
                            {errors.category && (
                                <span className="input-error-text">
                                    {errors.category}
                                </span>
                            )}
                        </div>

                        <div className="input-group">
                            <label htmlFor="currency" className="input-label">
                                Devise principale
                            </label>
                            <select
                                id="currency"
                                name="currency"
                                value={formData.currency}
                                onChange={handleChange}
                                className="form-input create-group-select"
                            >
                                {CURRENCIES.map((c) => (
                                    <option key={c.value} value={c.value}>
                                        {c.label}
                                    </option>
                                ))}
                            </select>
                            <span className="create-group-hint">
                                Les dépenses en EUR ou USD seront converties en
                                DZD avec le taux du jour.
                            </span>
                        </div>

                        <div className="create-group-dates">
                            <Input
                                label="Date de début (facultatif)"
                                type="date"
                                name="startDate"
                                value={formData.startDate}
                                onChange={handleChange}
                                error={errors.startDate}
                            />

                            <Input
                                label="Date de fin (facultatif)"
                                type="date"
                                name="endDate"
                                value={formData.endDate}
                                onChange={handleChange}
                                error={errors.endDate}
                            />
                        </div>

                        <div className="create-group-actions">
                            <Button
                                variant="outline"
                                type="button"
                                onClick={handleClose}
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
                                    ? "Création..."
                                    : "Créer le groupe"}
                            </Button>
                        </div>
                    </form>
                </>
            )}
        </Modal>
    );
}

export default CreateGroupModal;

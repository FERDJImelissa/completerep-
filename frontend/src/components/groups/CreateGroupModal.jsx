import { useState } from "react";
import Button from "../common/Button";
import Input from "../common/Input";
import Modal from "../common/Modal";
import "./CreateGroupModal.css";

const CURRENCIES = [
    { value: "DZD", label: "DZD — Dinar algérien" },
    { value: "EUR", label: "EUR — Euro" },
    { value: "USD", label: "USD — Dollar américain" },
];

const INITIAL_FORM = {
    name: "",
    description: "",
    currency: "DZD",
    startDate: "",
    endDate: "",
};

function CreateGroupModal({ isOpen, onClose, onCreateGroup }) {
    const [formData, setFormData] = useState(INITIAL_FORM);
    const [errors, setErrors] = useState({});

    const handleClose = () => {
        setFormData(INITIAL_FORM);
        setErrors({});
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

    const handleSubmit = (e) => {
        e.preventDefault();
        const validationErrors = validateForm();
        setErrors(validationErrors);

        if (Object.keys(validationErrors).length > 0) {
            return;
        }

        onCreateGroup(formData);
        handleClose();
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={handleClose}
            title="Créer un groupe"
        >
            <p className="create-group-subtitle">
                Rassemblez vos colocataires, amis ou camarades et partagez vos
                dépenses en toute transparence.
            </p>

            <form
                className="create-group-form"
                onSubmit={handleSubmit}
                noValidate
            >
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
                        Les dépenses en EUR ou USD seront converties en DZD avec
                        le taux du jour.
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
                    >
                        Annuler
                    </Button>
                    <Button variant="secondary" type="submit">
                        Créer le groupe
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

export default CreateGroupModal;


import "./Input.css";

function Input({
    label,
    type = "text",
    name,
    placeholder,
    value,
    onChange,
    error,
    disabled = false,
    required = false,
}) {
    return (
        <div className="input-group">
            {label && (
                <label htmlFor={name} className="input-label">
                    {label}
                    {required && <span className="input-required"> *</span>}
                </label>
            )}

            <input
                id={name}
                name={name}
                type={type}
                placeholder={placeholder}
                value={value}
                onChange={onChange}
                disabled={disabled}
                required={required}
                className={`form-input ${error ? "input-error" : ""}`}
            />

            {error && <span className="input-error-message">{error}</span>}
        </div>
    );
}

export default Input;

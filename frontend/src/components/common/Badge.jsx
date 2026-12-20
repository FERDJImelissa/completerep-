import "./Badge.css";

function Badge({ children, variant = "neutral", size = "medium" }) {
    return (
        <span className={`badge badge-${variant} badge-${size}`}>
            {children}
        </span>
    );
}

export default Badge;
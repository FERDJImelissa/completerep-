import "./Loading.css";

function Loading({ text = "Chargement...", size = "medium" }) {
    return (
        <div className="loading-container">
            <div className={`loading-spinner loading-${size}`}></div>
            {text && <p>{text}</p>}
        </div>
    );
}

export default Loading;
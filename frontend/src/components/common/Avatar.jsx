import "./Avatar.css";

function Avatar({ name = "User", image, size = "medium" }) {
    const initials = name
        .split(" ")
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

    return (
        <div className={`avatar avatar-${size}`}>
            {image ? (
                <img src={image} alt={name} />
            ) : (
                <span>{initials}</span>
            )}
        </div>
    );
}

export default Avatar;
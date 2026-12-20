import "./SearchBar.css";

function SearchBar({
    value,
    onChange,
    placeholder = "Rechercher...",
}) {
    return (
        <div className="search-bar">
            <span className="search-icon">⌕</span>

            <input
                type="search"
                value={value}
                onChange={onChange}
                placeholder={placeholder}
            />
        </div>
    );
}

export default SearchBar;
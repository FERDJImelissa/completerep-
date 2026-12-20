import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import Avatar from "../components/common/Avatar";
import { useAuth } from "../hooks/useAuth";
import "./AppLayout.css";

function LogoMark() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H17a2 2 0 0 1 2 2v1H5.5a2.5 2.5 0 0 0-2.5 2.5v-3Z" />
            <path d="M3 9.5A2.5 2.5 0 0 1 5.5 7H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5.5A2.5 2.5 0 0 1 3 16.5v-7Z" />
            <path d="M16 13h2" />
        </svg>
    );
}

function DashboardIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
    );
}

function GroupsIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
    );
}

function ActivityIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
    );
}

function BellIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
    );
}

function SettingsIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
    );
}

function SearchIcon() {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
        </svg>
    );
}

function AppLayout({
    breadcrumb = "Accueil",
    pageTitle = "Tableau de bord",
    searchValue = "",
    onSearchChange,
    children,
}) {
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const [headerSearch, setHeaderSearch] = useState("");

    const displayName =
        user?.name ||
        [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
        "Melissa Ferdji";
    const displayEmail = user?.email || "melissa@estin.dz";

    const currentSearch = onSearchChange ? searchValue : headerSearch;
    const handleSearchInput = (e) => {
        if (onSearchChange) {
            onSearchChange(e);
        } else {
            setHeaderSearch(e.target.value);
        }
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        if (!onSearchChange && headerSearch.trim()) {
            navigate(`/groups?q=${encodeURIComponent(headerSearch.trim())}`);
        }
    };

    const handleLogout = async () => {
        setUserMenuOpen(false);
        try {
            await logout();
        } catch {
            // Backend may not be configured yet; AuthContext clears user in finally
        }
        navigate("/login");
    };

    return (
        <div className="app-shell">
            {sidebarOpen && (
                <div
                    className="app-sidebar-backdrop"
                    onClick={() => setSidebarOpen(false)}
                    aria-hidden="true"
                />
            )}

            <aside className={`app-sidebar ${sidebarOpen ? "is-open" : ""}`}>
                <div className="app-sidebar-top">
                    <Link
                        to="/dashboard"
                        className="app-brand"
                        onClick={() => setSidebarOpen(false)}
                    >
                        <span className="app-brand-icon">
                            <LogoMark />
                        </span>
                        <span className="app-brand-name">ColocDZ</span>
                    </Link>

                    <nav className="app-nav" aria-label="Navigation principale">
                        <NavLink
                            to="/dashboard"
                            className={({ isActive }) =>
                                `app-nav-item ${isActive ? "is-active" : ""}`
                            }
                            onClick={() => setSidebarOpen(false)}
                        >
                            <DashboardIcon />
                            <span>Tableau de bord</span>
                        </NavLink>

                        <NavLink
                            to="/groups"
                            className={({ isActive }) =>
                                `app-nav-item ${isActive ? "is-active" : ""}`
                            }
                            onClick={() => setSidebarOpen(false)}
                        >
                            <GroupsIcon />
                            <span>Mes groupes</span>
                        </NavLink>

                        <button
                            type="button"
                            className="app-nav-item"
                            onClick={() => {
                                setSidebarOpen(false);
                                navigate("/dashboard");
                            }}
                        >
                            <ActivityIcon />
                            <span>Activités</span>
                        </button>

                        <button
                            type="button"
                            className="app-nav-item"
                            onClick={() => {
                                setSidebarOpen(false);
                                navigate("/dashboard");
                            }}
                        >
                            <BellIcon />
                            <span>Notifications</span>
                            <span className="app-nav-badge">3</span>
                        </button>

                        <button
                            type="button"
                            className="app-nav-item"
                            onClick={() => setSidebarOpen(false)}
                        >
                            <SettingsIcon />
                            <span>Paramètres</span>
                        </button>
                    </nav>
                </div>

                <div className="app-sidebar-footer">
                    {userMenuOpen && (
                        <div className="app-user-popover">
                            <button
                                type="button"
                                className="app-user-logout"
                                onClick={handleLogout}
                            >
                                Se déconnecter
                            </button>
                        </div>
                    )}

                    <button
                        type="button"
                        className="app-user-btn"
                        onClick={() => setUserMenuOpen((prev) => !prev)}
                        aria-expanded={userMenuOpen}
                    >
                        <Avatar name={displayName} size="small" />
                        <div className="app-user-info">
                            <span className="app-user-name">{displayName}</span>
                            <span className="app-user-email">
                                {displayEmail}
                            </span>
                        </div>
                        <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <path d="m6 9 6 6 6-6" />
                        </svg>
                    </button>
                </div>
            </aside>

            <div className="app-main-wrap">
                <header className="app-header">
                    <div className="app-header-left">
                        <button
                            type="button"
                            className="app-menu-btn"
                            onClick={() => setSidebarOpen(true)}
                            aria-label="Ouvrir la navigation"
                        >
                            <svg
                                width="20"
                                height="20"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                aria-hidden="true"
                            >
                                <path d="M4 7h16M4 12h16M4 17h16" />
                            </svg>
                        </button>

                        <div className="app-header-titles">
                            <span className="app-breadcrumb">{breadcrumb}</span>
                            <span className="app-page-heading">
                                {pageTitle}
                            </span>
                        </div>
                    </div>

                    <div className="app-header-right">
                        <form
                            className="app-header-search"
                            onSubmit={handleSearchSubmit}
                        >
                            <SearchIcon />
                            <input
                                type="search"
                                value={currentSearch}
                                onChange={handleSearchInput}
                                placeholder="Rechercher un groupe, une dépense..."
                                aria-label="Rechercher un groupe ou une dépense"
                            />
                        </form>

                        <button
                            type="button"
                            className="app-notif-btn"
                            aria-label="Notifications"
                            onClick={() => navigate("/dashboard")}
                        >
                            <BellIcon />
                            <span className="app-notif-dot" />
                        </button>

                        <div className="app-header-avatar">
                            <Avatar name={displayName} size="small" />
                        </div>
                    </div>
                </header>

                <main className="app-content">{children}</main>
            </div>
        </div>
    );
}

export default AppLayout;

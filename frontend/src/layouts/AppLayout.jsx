import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import Avatar from "../components/common/Avatar";
import { useAuth } from "../hooks/useAuth";
import { useGroups } from "../context/GroupsContext";
import notificationsService from "../services/notificationsService";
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

function UserIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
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

function formatNotificationDate(dateStr) {
    if (!dateStr) return "";
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return "";
    return parsed.toLocaleString("fr-FR", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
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
    const { groups } = useGroups();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
        try {
            return localStorage.getItem("colocdz_sidebar_collapsed") === "1";
        } catch {
            return false;
        }
    });
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const [headerSearch, setHeaderSearch] = useState("");

    const toggleSidebarCollapsed = () => {
        setSidebarCollapsed((prev) => {
            const next = !prev;
            try {
                localStorage.setItem("colocdz_sidebar_collapsed", next ? "1" : "0");
            } catch {
                // Ignore storage errors
            }
            return next;
        });
    };

    // Notifications state
    const [notifOpen, setNotifOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [notifLoading, setNotifLoading] = useState(false);
    const [notifError, setNotifError] = useState("");
    const notifDropdownRef = useRef(null);

    const loadUnreadCount = useCallback(async () => {
        if (!user?.id) return;
        try {
            const count = await notificationsService.getUnreadCount();
            setUnreadCount(count);
        } catch {
            // Silent fail on background count check
        }
    }, [user?.id]);

    const loadNotificationsList = useCallback(async () => {
        if (!user?.id) return;
        setNotifLoading(true);
        setNotifError("");
        try {
            const res = await notificationsService.getNotifications(1, 15);
            setNotifications(res?.data || []);
        } catch (err) {
            setNotifError(
                err?.message || "Impossible de charger les notifications."
            );
        } finally {
            setNotifLoading(false);
        }
    }, [user?.id]);

    useEffect(() => {
        if (!user?.id) return;
        let isMounted = true;

        async function fetchCount() {
            try {
                const count = await notificationsService.getUnreadCount();
                if (isMounted) {
                    setUnreadCount(count);
                }
            } catch {
                // Silent fail on background count check
            }
        }

        fetchCount();

        return () => {
            isMounted = false;
        };
    }, [user?.id]);

    useEffect(() => {
        if (!notifOpen) return;

        function handleClickOutside(event) {
            if (
                notifDropdownRef.current &&
                !notifDropdownRef.current.contains(event.target)
            ) {
                setNotifOpen(false);
            }
        }

        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [notifOpen]);

    const handleToggleNotifications = () => {
        const next = !notifOpen;
        setNotifOpen(next);
        if (next) {
            loadNotificationsList();
            loadUnreadCount();
        }
    };

    const handleMarkAsRead = async (notif, event) => {
        event?.stopPropagation();
        if (notif.is_read) return;
        try {
            const updated = await notificationsService.markAsRead(notif.id);
            setNotifications((prev) =>
                prev.map((item) => (item.id === notif.id ? updated : item))
            );
            setUnreadCount((prev) => Math.max(0, prev - 1));
        } catch {
            // Ignore transient error
        }
    };

    const handleNotificationClick = async (notif) => {
        if (!notif.is_read) {
            await handleMarkAsRead(notif);
        }
        setNotifOpen(false);
        if (notif.group_id) {
            navigate(`/groups/${notif.group_id}`);
        }
    };

    const handleMarkAllAsRead = async () => {
        try {
            await notificationsService.markAllAsRead();
            setNotifications((prev) =>
                prev.map((item) => ({ ...item, is_read: true }))
            );
            setUnreadCount(0);
        } catch {
            setNotifError("Impossible de marquer toutes les notifications comme lues.");
        }
    };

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

            <aside
                className={`app-sidebar ${sidebarOpen ? "is-open" : ""} ${
                    sidebarCollapsed ? "is-collapsed" : ""
                }`}
            >
                <div className="app-sidebar-top">
                    <div className="app-brand-row">
                        <Link
                            to="/dashboard"
                            className="app-brand"
                            onClick={() => setSidebarOpen(false)}
                            title="ColocDZ"
                        >
                            <span className="app-brand-icon">
                                <LogoMark />
                            </span>
                            <span className="app-brand-name">ColocDZ</span>
                        </Link>

                        <button
                            type="button"
                            className="app-sidebar-collapse-btn"
                            onClick={toggleSidebarCollapsed}
                            aria-label={
                                sidebarCollapsed
                                    ? "Déplier le menu"
                                    : "Replier le menu"
                            }
                            title={
                                sidebarCollapsed
                                    ? "Déplier le menu"
                                    : "Replier le menu"
                            }
                        >
                            <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                {sidebarCollapsed ? (
                                    <path d="m9 18 6-6-6-6" />
                                ) : (
                                    <path d="m15 18-6-6 6-6" />
                                )}
                            </svg>
                        </button>
                    </div>

                    <div className="app-sidebar-profile-box">
                        <Avatar
                            name={displayName}
                            size={sidebarCollapsed ? "small" : "medium"}
                        />
                        <NavLink
                            to="/profile"
                            title="Mon profil"
                            className={({ isActive }) =>
                                `app-nav-item app-sidebar-profile-btn ${
                                    isActive ? "is-active" : ""
                                }`
                            }
                            onClick={() => setSidebarOpen(false)}
                        >
                            <UserIcon />
                            <span>Mon profil</span>
                        </NavLink>
                    </div>

                    <nav className="app-nav" aria-label="Navigation principale">
                        <NavLink
                            to="/dashboard"
                            title="Tableau de bord"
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
                            title="Mes groupes"
                            className={({ isActive }) =>
                                `app-nav-item ${isActive ? "is-active" : ""}`
                            }
                            onClick={() => setSidebarOpen(false)}
                        >
                            <GroupsIcon />
                            <span>Mes groupes</span>
                            {groups.length > 0 && (
                                <span className="app-nav-badge app-nav-badge-muted">
                                    {groups.length}
                                </span>
                            )}
                        </NavLink>

                        <NavLink
                            to="/activities"
                            title="Activités"
                            className={({ isActive }) =>
                                `app-nav-item ${isActive ? "is-active" : ""}`
                            }
                            onClick={() => setSidebarOpen(false)}
                        >
                            <ActivityIcon />
                            <span>Activités</span>
                        </NavLink>

                        <NavLink
                            to="/notifications"
                            title="Notifications"
                            className={({ isActive }) =>
                                `app-nav-item ${isActive ? "is-active" : ""}`
                            }
                            onClick={() => setSidebarOpen(false)}
                        >
                            <BellIcon />
                            <span>Notifications</span>
                            {unreadCount > 0 && (
                                <span className="app-nav-badge">
                                    {unreadCount}
                                </span>
                            )}
                        </NavLink>

                        <NavLink
                            to="/settings"
                            title="Paramètres"
                            className={({ isActive }) =>
                                `app-nav-item ${isActive ? "is-active" : ""}`
                            }
                            onClick={() => setSidebarOpen(false)}
                        >
                            <SettingsIcon />
                            <span>Paramètres</span>
                        </NavLink>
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

                        <div className="app-notif-wrap" ref={notifDropdownRef}>
                            <button
                                type="button"
                                className="app-notif-btn"
                                aria-label="Notifications"
                                aria-expanded={notifOpen}
                                onClick={handleToggleNotifications}
                            >
                                <BellIcon />
                                {unreadCount > 0 && (
                                    <span className="app-notif-count">
                                        {unreadCount > 99 ? "99+" : unreadCount}
                                    </span>
                                )}
                            </button>

                            {notifOpen && (
                                <div
                                    className="app-notif-dropdown"
                                    role="dialog"
                                    aria-label="Notifications"
                                >
                                    <div className="app-notif-dropdown-head">
                                        <strong>Notifications</strong>
                                        {unreadCount > 0 && (
                                            <button
                                                type="button"
                                                className="app-notif-mark-all"
                                                onClick={handleMarkAllAsRead}
                                            >
                                                Tout marquer comme lu
                                            </button>
                                        )}
                                    </div>

                                    {notifLoading ? (
                                        <div className="app-notif-state">
                                            Chargement...
                                        </div>
                                    ) : notifError ? (
                                        <div className="app-notif-state is-error">
                                            <span>{notifError}</span>
                                            <button
                                                type="button"
                                                className="app-notif-mark-all"
                                                onClick={loadNotificationsList}
                                            >
                                                Réessayer
                                            </button>
                                        </div>
                                    ) : notifications.length === 0 ? (
                                        <div className="app-notif-state">
                                            Aucune notification pour le moment.
                                        </div>
                                    ) : (
                                        <ul className="app-notif-list">
                                            {notifications.map((notif) => (
                                                <li
                                                    key={notif.id}
                                                    className={`app-notif-item ${
                                                        notif.is_read
                                                            ? "is-read"
                                                            : "is-unread"
                                                    }`}
                                                >
                                                    <button
                                                        type="button"
                                                        className="app-notif-item-btn"
                                                        onClick={() =>
                                                            handleNotificationClick(
                                                                notif
                                                            )
                                                        }
                                                    >
                                                        <div className="app-notif-item-top">
                                                            <strong className="app-notif-item-title">
                                                                {notif.title}
                                                            </strong>
                                                            <span className="app-notif-item-date">
                                                                {formatNotificationDate(
                                                                    notif.created_at
                                                                )}
                                                            </span>
                                                        </div>
                                                        <p className="app-notif-item-msg">
                                                            {notif.message}
                                                        </p>
                                                    </button>
                                                    {!notif.is_read && (
                                                        <button
                                                            type="button"
                                                            className="app-notif-read-btn"
                                                            onClick={(e) =>
                                                                handleMarkAsRead(
                                                                    notif,
                                                                    e
                                                                )
                                                            }
                                                            title="Marquer comme lue"
                                                        >
                                                            Lu
                                                        </button>
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                    )}

                                    <div className="app-notif-dropdown-foot">
                                        <Link
                                            to="/notifications"
                                            className="app-notif-view-all"
                                            onClick={() => setNotifOpen(false)}
                                        >
                                            Voir toutes les notifications →
                                        </Link>
                                    </div>
                                </div>
                            )}
                        </div>

                        <Link
                            to="/profile"
                            className="app-header-avatar"
                            aria-label="Mon profil"
                        >
                            <Avatar name={displayName} size="small" />
                        </Link>
                    </div>
                </header>

                <main className="app-content">{children}</main>
            </div>
        </div>
    );
}

export default AppLayout;

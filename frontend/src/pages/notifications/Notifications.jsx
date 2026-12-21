import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "../../layouts/AppLayout";
import Button from "../../components/common/Button";
import Loading from "../../components/common/Loading";
import notificationsService from "../../services/notificationsService";
import "./Notifications.css";

function NotificationTypeIcon({ type }) {
    if (type === "member.joined") {
        return (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <line x1="19" y1="8" x2="19" y2="14" />
                <line x1="22" y1="11" x2="16" y2="11" />
            </svg>
        );
    }

    if (type === "settlement.completed") {
        return (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <path d="m9 12 2 2 4-4" />
            </svg>
        );
    }

    if (type === "settlement.refused") {
        return (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <path d="m15 9-6 6" />
                <path d="m9 9 6 6" />
            </svg>
        );
    }

    if (type === "settlement.declared") {
        return (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m17 2 4 4-4 4" />
                <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
                <path d="m7 22-4-4 4-4" />
                <path d="M21 13v1a4 4 0 0 1-4 4H3" />
            </svg>
        );
    }

    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
            <path d="M8 7h8" />
            <path d="M8 11h8" />
            <path d="M8 15h5" />
        </svg>
    );
}

function getToneForType(type) {
    switch (type) {
        case "settlement.completed":
            return "green";
        case "settlement.refused":
            return "red";
        case "settlement.declared":
            return "amber";
        case "member.joined":
            return "slate";
        default:
            return "teal";
    }
}

function formatRelativeTime(dateStr) {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return "";

    const diffMs = Date.now() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return "À l'instant";
    if (diffMin < 60) return `Il y a ${diffMin} min`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `Il y a ${diffHours} h`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return "Hier";
    return `Il y a ${diffDays} j`;
}

function formatAbsoluteTime(dateStr) {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString("fr-FR", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function getDateBucket(dateStr) {
    if (!dateStr) return "older";
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return "older";

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfYesterday = new Date(startOfToday);
    startOfYesterday.setDate(startOfToday.getDate() - 1);

    if (date >= startOfToday) return "today";
    if (date >= startOfYesterday) return "yesterday";
    return "older";
}

function Notifications() {
    const navigate = useNavigate();

    const [notifications, setNotifications] = useState([]);
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [unreadCount, setUnreadCount] = useState(0);
    const [filter, setFilter] = useState("all"); // all | unread
    const [page, setPage] = useState(1);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");
    const [isMarkingAll, setIsMarkingAll] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);

    const refresh = useCallback(() => {
        setIsLoading(true);
        setError("");
        setReloadKey((prev) => prev + 1);
    }, []);

    useEffect(() => {
        let isMounted = true;

        async function loadData() {
            try {
                const [listRes, count] = await Promise.all([
                    notificationsService.getNotifications(page, 20),
                    notificationsService.getUnreadCount(),
                ]);
                if (isMounted) {
                    setNotifications(listRes?.data || []);
                    setMeta(
                        listRes?.meta || {
                            current_page: 1,
                            last_page: 1,
                            total: (listRes?.data || []).length,
                        }
                    );
                    setUnreadCount(count);
                    setError("");
                }
            } catch (err) {
                if (isMounted) {
                    setError(
                        err?.message || "Impossible de charger vos notifications."
                    );
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        }

        loadData();

        return () => {
            isMounted = false;
        };
    }, [page, reloadKey]);

    const visibleNotifications = useMemo(() => {
        if (filter === "unread") {
            return notifications.filter((n) => !n.is_read);
        }
        return notifications;
    }, [notifications, filter]);

    const groupedSections = useMemo(() => {
        const buckets = { today: [], yesterday: [], older: [] };
        visibleNotifications.forEach((item) => {
            buckets[getDateBucket(item.created_at)].push(item);
        });

        const sections = [];
        if (buckets.today.length > 0) {
            sections.push({ key: "today", label: "Aujourd'hui", items: buckets.today });
        }
        if (buckets.yesterday.length > 0) {
            sections.push({ key: "yesterday", label: "Hier", items: buckets.yesterday });
        }
        if (buckets.older.length > 0) {
            sections.push({ key: "older", label: "Plus ancien", items: buckets.older });
        }
        return sections;
    }, [visibleNotifications]);

    const handleMarkAsRead = async (notif, event) => {
        event?.stopPropagation();
        if (notif.is_read) return;
        try {
            const updated = await notificationsService.markAsRead(notif.id);
            setNotifications((prev) =>
                prev.map((item) => (item.id === notif.id ? updated : item))
            );
            setUnreadCount((prev) => Math.max(0, prev - 1));
        } catch (err) {
            setError(err?.message || "Impossible de marquer la notification comme lue.");
        }
    };

    const handleCardClick = async (notif) => {
        if (!notif.is_read) {
            await handleMarkAsRead(notif);
        }
        if (notif.group_id) {
            navigate(`/groups/${notif.group_id}`);
        }
    };

    const handleMarkAllAsRead = async () => {
        setIsMarkingAll(true);
        try {
            await notificationsService.markAllAsRead();
            setNotifications((prev) =>
                prev.map((item) => ({ ...item, is_read: true }))
            );
            setUnreadCount(0);
        } catch (err) {
            setError(
                err?.message || "Impossible de tout marquer comme lu."
            );
        } finally {
            setIsMarkingAll(false);
        }
    };

    return (
        <AppLayout breadcrumb="Accueil" pageTitle="Notifications">
            <div className="notifications-page">
                {/* Page Header */}
                <section className="notifications-header">
                    <div>
                        <h1 className="notifications-title">Notifications</h1>
                        <p className="notifications-subtitle">
                            Suivez les invitations, remboursements et dépenses de
                            vos groupes.
                        </p>
                    </div>

                    <div className="notifications-header-actions">
                        {unreadCount > 0 && (
                            <span className="notifications-unread-label">
                                {unreadCount}{" "}
                                {unreadCount > 1 ? "non lues" : "non lue"}
                            </span>
                        )}
                        <Button
                            variant="outline"
                            size="small"
                            onClick={handleMarkAllAsRead}
                            disabled={unreadCount === 0 || isMarkingAll}
                        >
                            {isMarkingAll
                                ? "Mise à jour..."
                                : "Tout marquer comme lu"}
                        </Button>
                    </div>
                </section>

                {/* Filter Tabs */}
                <div
                    className="notifications-tabs"
                    role="tablist"
                    aria-label="Filtrer les notifications"
                >
                    <button
                        type="button"
                        role="tab"
                        aria-selected={filter === "all"}
                        className={`notifications-tab ${
                            filter === "all" ? "is-active" : ""
                        }`}
                        onClick={() => setFilter("all")}
                    >
                        Toutes
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={filter === "unread"}
                        className={`notifications-tab ${
                            filter === "unread" ? "is-active" : ""
                        }`}
                        onClick={() => setFilter("unread")}
                    >
                        Non lues ({unreadCount})
                    </button>
                </div>

                {/* Error Banner */}
                {error && (
                    <div className="group-feedback-banner is-error" role="alert">
                        <span>{error}</span>
                        <Button variant="outline" size="small" onClick={refresh}>
                            Réessayer
                        </Button>
                    </div>
                )}

                {/* Content */}
                {isLoading ? (
                    <Loading text="Chargement des notifications..." />
                ) : groupedSections.length === 0 ? (
                    <section className="notifications-empty-wrap">
                        <div className="notifications-empty-card">
                            <span className="notifications-empty-icon">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                                    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                                </svg>
                            </span>
                            <h2>Aucune notification</h2>
                            <p>
                                Vous êtes à jour. Les nouvelles activités
                                apparaîtront ici.
                            </p>
                        </div>
                    </section>
                ) : (
                    <>
                        <div className="notifications-sections">
                            {groupedSections.map((section) => (
                                <section
                                    key={section.key}
                                    className="notifications-section"
                                >
                                    <h2 className="notifications-section-label">
                                        {section.label}
                                    </h2>

                                    <ul className="notifications-list">
                                        {section.items.map((notif) => (
                                            <li
                                                key={notif.id}
                                                className={`notification-card ${
                                                    notif.is_read
                                                        ? "is-read"
                                                        : "is-unread"
                                                }`}
                                                onClick={() =>
                                                    handleCardClick(notif)
                                                }
                                            >
                                                <div className="notification-card-left">
                                                    <span
                                                        className={`notification-icon-box tone-${getToneForType(
                                                            notif.type
                                                        )}`}
                                                    >
                                                        <NotificationTypeIcon
                                                            type={notif.type}
                                                        />
                                                    </span>

                                                    <div className="notification-card-body">
                                                        <div className="notification-card-title-row">
                                                            {!notif.is_read && (
                                                                <span
                                                                    className="notification-unread-dot"
                                                                    aria-label="Non lue"
                                                                />
                                                            )}
                                                            <h3 className="notification-card-title">
                                                                {notif.title}
                                                            </h3>
                                                        </div>
                                                        <p className="notification-card-message">
                                                            {notif.message}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="notification-card-right">
                                                    <span className="notification-time-rel">
                                                        {formatRelativeTime(
                                                            notif.created_at
                                                        )}
                                                    </span>
                                                    <span className="notification-time-abs">
                                                        {formatAbsoluteTime(
                                                            notif.created_at
                                                        )}
                                                    </span>
                                                    {!notif.is_read && (
                                                        <button
                                                            type="button"
                                                            className="notification-mark-btn"
                                                            onClick={(e) =>
                                                                handleMarkAsRead(
                                                                    notif,
                                                                    e
                                                                )
                                                            }
                                                        >
                                                            Marquer comme lue
                                                        </button>
                                                    )}
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            ))}
                        </div>

                        {meta.last_page > 1 && (
                            <div className="notifications-pagination">
                                <span className="finance-meta-text">
                                    Page {meta.current_page} sur {meta.last_page}{" "}
                                    ({meta.total} notifications)
                                </span>
                                <div className="finance-pagination-btns">
                                    <Button
                                        variant="outline"
                                        size="small"
                                        disabled={meta.current_page <= 1}
                                        onClick={() =>
                                            setPage((p) => Math.max(1, p - 1))
                                        }
                                    >
                                        Précédent
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="small"
                                        disabled={
                                            meta.current_page >= meta.last_page
                                        }
                                        onClick={() =>
                                            setPage((p) =>
                                                Math.min(meta.last_page, p + 1)
                                            )
                                        }
                                    >
                                        Suivant
                                    </Button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        </AppLayout>
    );
}

export default Notifications;

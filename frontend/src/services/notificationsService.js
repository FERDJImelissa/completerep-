import authService from "./authService";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function getCookie(name) {
    if (typeof document === "undefined") {
        return null;
    }

    const encodedName = `${encodeURIComponent(name)}=`;
    const cookies = document.cookie ? document.cookie.split(";") : [];

    for (const rawCookie of cookies) {
        const cookie = rawCookie.trim();
        if (cookie.startsWith(encodedName)) {
            return decodeURIComponent(cookie.slice(encodedName.length));
        }
    }

    return null;
}

async function parseJsonSafely(response) {
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
        return null;
    }

    try {
        return await response.json();
    } catch {
        return null;
    }
}

async function request(endpoint, { method = "GET", body, headers = {} } = {}) {
    if (!API_BASE_URL) {
        throw new Error("L'API backend n'est pas configurée (VITE_API_URL manquant).");
    }

    const normalizedMethod = method.toUpperCase();
    const requestHeaders = {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
        ...headers,
    };

    if (body !== undefined) {
        requestHeaders["Content-Type"] = "application/json";
    }

    if (MUTATING_METHODS.has(normalizedMethod)) {
        if (!getCookie("XSRF-TOKEN")) {
            await authService.fetchCsrfCookie();
        }
        const xsrfToken = getCookie("XSRF-TOKEN");
        if (xsrfToken) {
            requestHeaders["X-XSRF-TOKEN"] = xsrfToken;
        }
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: normalizedMethod,
        credentials: "include",
        headers: requestHeaders,
        body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (response.status === 204) {
        return null;
    }

    const data = await parseJsonSafely(response);

    if (!response.ok) {
        throw new Error(
            data?.message || "Impossible de charger les notifications."
        );
    }

    return data;
}

export async function getNotifications(page = 1, perPage = 15) {
    return request(`/api/notifications?page=${page}&per_page=${perPage}`);
}

export async function getUnreadCount() {
    const data = await request("/api/notifications/unread-count");
    return Number(data?.unread_count || 0);
}

export async function markAsRead(notificationId) {
    const res = await request(`/api/notifications/${notificationId}/read`, {
        method: "POST",
    });
    return res?.data || res;
}

export async function markAllAsRead() {
    return request("/api/notifications/read-all", {
        method: "POST",
    });
}

const notificationsService = {
    getNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
};

export default notificationsService;

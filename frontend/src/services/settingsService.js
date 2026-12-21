import authService from "./authService";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export class SettingsApiError extends Error {
    constructor(message, { status = null, errors = null } = {}) {
        super(message);
        this.name = "SettingsApiError";
        this.status = status;
        this.errors = errors;
    }
}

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
        throw new SettingsApiError(
            "L'API backend n'est pas configurée (VITE_API_URL manquant)."
        );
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

    let response;
    try {
        response = await fetch(`${API_BASE_URL}${endpoint}`, {
            method: normalizedMethod,
            credentials: "include",
            headers: requestHeaders,
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });
    } catch {
        throw new SettingsApiError("Impossible de contacter le serveur.");
    }

    const data = await parseJsonSafely(response);

    if (!response.ok) {
        throw new SettingsApiError(
            data?.message || "Une erreur est survenue lors de la requête.",
            {
                status: response.status,
                errors: data?.errors || null,
            }
        );
    }

    return data;
}

export async function getSettings() {
    const res = await request("/api/settings");
    return res?.data || res;
}

export async function updatePreferences(payload) {
    const res = await request("/api/settings/preferences", {
        method: "PUT",
        body: payload,
    });
    return {
        message: res?.message || "Préférences enregistrées.",
        preferences: res?.data || res,
    };
}

export async function deleteAccount(currentPassword) {
    return request("/api/settings/account", {
        method: "DELETE",
        body: { current_password: currentPassword },
    });
}

const settingsService = {
    SettingsApiError,
    getSettings,
    updatePreferences,
    deleteAccount,
};

export default settingsService;

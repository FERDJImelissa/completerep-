import authService from "./authService";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export class ProfileApiError extends Error {
    constructor(message, { status = null, errors = null } = {}) {
        super(message);
        this.name = "ProfileApiError";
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
        throw new ProfileApiError(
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
        throw new ProfileApiError("Impossible de contacter le serveur.");
    }

    const data = await parseJsonSafely(response);

    if (!response.ok) {
        throw new ProfileApiError(
            data?.message || "Une erreur est survenue lors de la requête.",
            {
                status: response.status,
                errors: data?.errors || null,
            }
        );
    }

    return data;
}

export async function getProfile() {
    const res = await request("/api/profile");
    return res?.data || res;
}

export async function updateProfile(payload) {
    const res = await request("/api/profile", {
        method: "PUT",
        body: payload,
    });
    return {
        message: res?.message || "Profil mis à jour avec succès.",
        user: res?.data || res,
    };
}

export async function changePassword(payload) {
    return request("/api/profile/change-password", {
        method: "POST",
        body: payload,
    });
}

const profileService = {
    ProfileApiError,
    getProfile,
    updateProfile,
    changePassword,
};

export default profileService;

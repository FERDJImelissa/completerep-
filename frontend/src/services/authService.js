/**
 * Authentication service prepared for Laravel Sanctum stateful SPA cookie authentication.
 *
 * Security approach:
 * - Uses Sanctum's HttpOnly session cookies via `credentials: "include"` rather than
 *   storing bearer tokens in localStorage/sessionStorage (mitigating XSS token theft).
 * - Fetches the CSRF cookie from `/sanctum/csrf-cookie` before state-changing requests
 *   and echoes the decoded `XSRF-TOKEN` cookie in the `X-XSRF-TOKEN` header.
 *
 * Configuration:
 * - Set `VITE_API_URL` in your Vite environment file (e.g. `.env.local`):
 *   `VITE_API_URL=http://localhost:8000`
 * - Update `AUTH_ENDPOINTS` below if your Laravel routes differ (e.g. Fortify uses
 *   `/login`, `/register`, `/logout`).
 */

const API_BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

export const AUTH_ENDPOINTS = {
    csrfCookie: "/sanctum/csrf-cookie",
    login: "/api/login",
    register: "/api/register",
    logout: "/api/logout",
    currentUser: "/api/user",
    forgotPassword: "/api/forgot-password",
    resetPassword: "/api/reset-password",
};

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export class AuthApiError extends Error {
    constructor(
        message,
        { status = null, errors = null, isNetworkError = false, isUnconfigured = false } = {}
    ) {
        super(message);
        this.name = "AuthApiError";
        this.status = status;
        this.errors = errors;
        this.isNetworkError = isNetworkError;
        this.isUnconfigured = isUnconfigured;
    }
}

export function isApiConfigured() {
    return Boolean(API_BASE_URL);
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

function assertApiConfigured() {
    if (!isApiConfigured()) {
        throw new AuthApiError(
            "L'API backend n'est pas encore configurée (VITE_API_URL manquant).",
            { isUnconfigured: true }
        );
    }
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
    assertApiConfigured();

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
        throw new AuthApiError(
            "Impossible de contacter le serveur d'authentification.",
            { isNetworkError: true }
        );
    }

    if (response.status === 204) {
        return null;
    }

    const data = await parseJsonSafely(response);

    if (!response.ok) {
        const message =
            data?.message ||
            "Une erreur est survenue lors de la requête d'authentification.";
        throw new AuthApiError(message, {
            status: response.status,
            errors: data?.errors || null,
        });
    }

    return data;
}

export async function fetchCsrfCookie() {
    assertApiConfigured();

    try {
        const response = await fetch(`${API_BASE_URL}${AUTH_ENDPOINTS.csrfCookie}`, {
            method: "GET",
            credentials: "include",
            headers: {
                Accept: "application/json",
                "X-Requested-With": "XMLHttpRequest",
            },
        });

        if (!response.ok) {
            throw new AuthApiError(
                "Impossible d'initialiser la protection CSRF.",
                { status: response.status }
            );
        }
    } catch (error) {
        if (error instanceof AuthApiError) {
            throw error;
        }
        throw new AuthApiError(
            "Impossible de contacter le serveur pour initialiser la session.",
            { isNetworkError: true }
        );
    }
}

export async function login(credentials) {
    await fetchCsrfCookie();
    return request(AUTH_ENDPOINTS.login, {
        method: "POST",
        body: credentials,
    });
}

export async function register(payload) {
    await fetchCsrfCookie();
    return request(AUTH_ENDPOINTS.register, {
        method: "POST",
        body: payload,
    });
}

export async function logout() {
    if (!getCookie("XSRF-TOKEN")) {
        await fetchCsrfCookie();
    }

    return request(AUTH_ENDPOINTS.logout, {
        method: "POST",
    });
}

export async function getCurrentUser() {
    if (!isApiConfigured()) {
        return null;
    }

    try {
        const user = await request(AUTH_ENDPOINTS.currentUser, {
            method: "GET",
        });
        return user ?? null;
    } catch (error) {
        if (
            error instanceof AuthApiError &&
            (error.status === 401 || error.status === 419)
        ) {
            return null;
        }
        throw error;
    }
}

export async function forgotPassword(payload) {
    await fetchCsrfCookie();
    return request(AUTH_ENDPOINTS.forgotPassword, {
        method: "POST",
        body: payload,
    });
}

export async function resetPassword(payload) {
    await fetchCsrfCookie();
    return request(AUTH_ENDPOINTS.resetPassword, {
        method: "POST",
        body: payload,
    });
}

const authService = {
    AUTH_ENDPOINTS,
    AuthApiError,
    isApiConfigured,
    fetchCsrfCookie,
    login,
    register,
    logout,
    getCurrentUser,
    forgotPassword,
    resetPassword,
};

export default authService;

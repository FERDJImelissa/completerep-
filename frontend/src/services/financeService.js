import authService from "./authService";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export class FinanceApiError extends Error {
    constructor(message, { status = null, errors = null, isNetworkError = false } = {}) {
        super(message);
        this.name = "FinanceApiError";
        this.status = status;
        this.errors = errors;
        this.isNetworkError = isNetworkError;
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

async function request(endpoint, { method = "GET", body, isFormData = false, headers = {} } = {}) {
    if (!API_BASE_URL) {
        throw new FinanceApiError("L'API backend n'est pas configurée (VITE_API_URL manquant).");
    }

    const normalizedMethod = method.toUpperCase();
    const requestHeaders = {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
        ...headers,
    };

    if (body !== undefined && !isFormData) {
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
            body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
        });
    } catch {
        throw new FinanceApiError("Impossible de contacter le serveur.", { isNetworkError: true });
    }

    if (response.status === 204) {
        return null;
    }

    const data = await parseJsonSafely(response);

    if (!response.ok) {
        throw new FinanceApiError(
            data?.message || "Une erreur est survenue lors de la requête financière.",
            {
                status: response.status,
                errors: data?.errors || null,
            }
        );
    }

    return data;
}

function buildQuery(params = {}) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
            searchParams.set(key, String(value));
        }
    });
    const qs = searchParams.toString();
    return qs ? `?${qs}` : "";
}

export async function getExpenses(groupId, params = {}) {
    return request(`/api/groups/${groupId}/expenses${buildQuery(params)}`);
}

export async function getExpense(groupId, expenseId) {
    const res = await request(`/api/groups/${groupId}/expenses/${expenseId}`);
    return res?.data || res;
}

export async function createExpense(groupId, formData) {
    const res = await request(`/api/groups/${groupId}/expenses`, {
        method: "POST",
        body: formData,
        isFormData: true,
    });
    return res?.data || res;
}

export async function updateExpense(groupId, expenseId, formData) {
    formData.set("_method", "PUT");
    const res = await request(`/api/groups/${groupId}/expenses/${expenseId}`, {
        method: "POST",
        body: formData,
        isFormData: true,
    });
    return res?.data || res;
}

export async function deleteExpense(groupId, expenseId) {
    return request(`/api/groups/${groupId}/expenses/${expenseId}`, {
        method: "DELETE",
    });
}

export function getReceiptDownloadUrl(groupId, expenseId) {
    return `${API_BASE_URL}/api/groups/${groupId}/expenses/${expenseId}/receipt`;
}

export async function getBalances(groupId) {
    const res = await request(`/api/groups/${groupId}/balances`);
    return res?.data || res;
}

export async function getSettlements(groupId, params = {}) {
    return request(`/api/groups/${groupId}/settlements${buildQuery(params)}`);
}

export async function declareSettlement(groupId, payload) {
    const res = await request(`/api/groups/${groupId}/settlements`, {
        method: "POST",
        body: payload,
    });
    return res?.data || res;
}

export async function confirmSettlement(groupId, settlementId) {
    const res = await request(`/api/groups/${groupId}/settlements/${settlementId}/confirm`, {
        method: "POST",
    });
    return res?.data || res;
}

export async function refuseSettlement(groupId, settlementId) {
    const res = await request(`/api/groups/${groupId}/settlements/${settlementId}/refuse`, {
        method: "POST",
    });
    return res?.data || res;
}

export async function getActivity(groupId, params = {}) {
    return request(`/api/groups/${groupId}/activity${buildQuery(params)}`);
}

export async function getGlobalActivity(params = {}) {
    return request(`/api/activities${buildQuery(params)}`);
}

export async function getExchangeRate(currency) {
    const res = await request(`/api/exchange-rates${buildQuery({ currency })}`);
    return res?.data || res;
}

const financeService = {
    FinanceApiError,
    getExpenses,
    getExpense,
    createExpense,
    updateExpense,
    deleteExpense,
    getReceiptDownloadUrl,
    getBalances,
    getSettlements,
    declareSettlement,
    confirmSettlement,
    refuseSettlement,
    getActivity,
    getGlobalActivity,
    getExchangeRate,
};

export default financeService;

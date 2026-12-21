import authService from "./authService";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export class GroupsApiError extends Error {
    constructor(message, { status = null, errors = null, isNetworkError = false } = {}) {
        super(message);
        this.name = "GroupsApiError";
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

async function request(endpoint, { method = "GET", body, headers = {} } = {}) {
    if (!API_BASE_URL) {
        throw new GroupsApiError(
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
        throw new GroupsApiError(
            "Impossible de contacter le serveur pour les groupes.",
            { isNetworkError: true }
        );
    }

    if (response.status === 204) {
        return null;
    }

    const data = await parseJsonSafely(response);

    if (!response.ok) {
        throw new GroupsApiError(
            data?.message || "Une erreur est survenue lors de l'opération sur le groupe.",
            {
                status: response.status,
                errors: data?.errors || null,
            }
        );
    }

    return data;
}

export async function getGroups() {
    const response = await request("/api/groups");
    return Array.isArray(response) ? response : response?.data || [];
}

export async function getGroup(groupId) {
    const response = await request(`/api/groups/${groupId}`);
    return response?.data || response;
}

export async function createGroup(groupInput) {
    const payload = {
        name: groupInput.name?.trim(),
        description: groupInput.description?.trim() || null,
        category: groupInput.category || "Colocation",
        currency: groupInput.currency || "DZD",
        start_date: groupInput.startDate || groupInput.start_date || null,
        end_date: groupInput.endDate || groupInput.end_date || null,
    };

    const response = await request("/api/groups", {
        method: "POST",
        body: payload,
    });

    return response?.data || response;
}

export async function updateGroup(groupId, groupInput) {
    const payload = {
        ...(groupInput.name !== undefined ? { name: groupInput.name.trim() } : {}),
        ...(groupInput.description !== undefined
            ? { description: groupInput.description?.trim() || null }
            : {}),
        ...(groupInput.category !== undefined ? { category: groupInput.category } : {}),
        ...(groupInput.currency !== undefined ? { currency: groupInput.currency } : {}),
        ...(groupInput.startDate !== undefined || groupInput.start_date !== undefined
            ? { start_date: groupInput.startDate ?? groupInput.start_date ?? null }
            : {}),
        ...(groupInput.endDate !== undefined || groupInput.end_date !== undefined
            ? { end_date: groupInput.endDate ?? groupInput.end_date ?? null }
            : {}),
    };

    const response = await request(`/api/groups/${groupId}`, {
        method: "PUT",
        body: payload,
    });

    return response?.data || response;
}

export async function deleteGroup(groupId) {
    return request(`/api/groups/${groupId}`, {
        method: "DELETE",
    });
}

export async function leaveGroup(groupId) {
    return request(`/api/groups/${groupId}/leave`, {
        method: "POST",
    });
}

export async function removeMember(groupId, userId) {
    const response = await request(`/api/groups/${groupId}/members/${userId}`, {
        method: "DELETE",
    });
    return response?.data || response;
}

export async function transferAdmin(groupId, newAdminId) {
    const response = await request(`/api/groups/${groupId}/transfer-admin`, {
        method: "POST",
        body: { new_admin_id: newAdminId },
    });
    return response?.data || response;
}

export async function joinGroupByCode(code) {
    const response = await request("/api/invitations/join", {
        method: "POST",
        body: { code: code?.trim().toUpperCase() },
    });

    return {
        message: response?.message || "Vous avez rejoint le groupe avec succès !",
        group: response?.data || null,
    };
}

const groupsService = {
    GroupsApiError,
    getGroups,
    getGroup,
    createGroup,
    updateGroup,
    deleteGroup,
    leaveGroup,
    removeMember,
    transferAdmin,
    joinGroupByCode,
};

export default groupsService;

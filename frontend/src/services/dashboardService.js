const API_BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

export class DashboardApiError extends Error {
    constructor(message, { status = null } = {}) {
        super(message);
        this.name = "DashboardApiError";
        this.status = status;
    }
}

export async function getDashboard() {
    if (!API_BASE_URL) {
        throw new DashboardApiError(
            "L'API backend n'est pas configurée (VITE_API_URL manquant)."
        );
    }

    let response;
    try {
        response = await fetch(`${API_BASE_URL}/api/dashboard`, {
            method: "GET",
            credentials: "include",
            headers: {
                Accept: "application/json",
                "X-Requested-With": "XMLHttpRequest",
            },
        });
    } catch {
        throw new DashboardApiError(
            "Impossible de contacter le serveur pour le tableau de bord."
        );
    }

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        throw new DashboardApiError(
            data?.message || "Impossible de charger le tableau de bord.",
            { status: response.status }
        );
    }

    return data?.data || data;
}

const dashboardService = {
    DashboardApiError,
    getDashboard,
};

export default dashboardService;

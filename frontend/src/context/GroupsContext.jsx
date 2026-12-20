import { createContext, useCallback, useContext, useMemo, useState } from "react";

const INITIAL_GROUPS = [
    {
        id: "colocation-hydra",
        name: "Colocation Hydra",
        description: "Loyer, courses et charges de l'appartement",
        category: "Colocation",
        currency: "DZD",
        membersCount: 4,
        members: [
            { initials: "MF", tone: "teal" },
            { initials: "AB", tone: "slate" },
            { initials: "SK", tone: "amber" },
            { initials: "YM", tone: "green" },
        ],
        balance: 4250,
        tone: "slate",
        icon: "home",
        createdAt: "2026-03-12",
    },
    {
        id: "voyage-oran-aout",
        name: "Voyage Oran — Août",
        description: "Hôtel, transport et sorties entre amis",
        category: "Voyage",
        currency: "DZD",
        membersCount: 6,
        members: [
            { initials: "YM", tone: "slate" },
            { initials: "MF", tone: "teal" },
            { initials: "LB", tone: "amber" },
            { initials: "AB", tone: "green" },
        ],
        balance: -9800,
        tone: "teal",
        icon: "plane",
        createdAt: "2026-03-10",
    },
    {
        id: "etudiants-estin",
        name: "Étudiants ESTIN",
        description: "Photocopies, projets et repas du campus",
        category: "Études",
        currency: "DZD",
        membersCount: 5,
        members: [
            { initials: "LB", tone: "slate" },
            { initials: "MF", tone: "teal" },
            { initials: "SK", tone: "amber" },
            { initials: "AB", tone: "green" },
        ],
        balance: 1200,
        tone: "amber",
        icon: "book",
        createdAt: "2026-03-09",
    },
];

const GroupsContext = createContext(null);

export function GroupsProvider({ children }) {
    const [groups, setGroups] = useState(INITIAL_GROUPS);

    const addGroup = useCallback((groupInput) => {
        const trimmedName = groupInput.name.trim();
        const newGroup = {
            id: `${trimmedName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`,
            name: trimmedName,
            description:
                groupInput.description?.trim() ||
                "Groupe de dépenses partagées",
            category: "Colocation",
            currency: groupInput.currency || "DZD",
            startDate: groupInput.startDate || "",
            endDate: groupInput.endDate || "",
            membersCount: 1,
            members: [{ initials: "MF", tone: "teal" }],
            balance: 0,
            tone: "teal",
            icon: "home",
            createdAt: new Date().toISOString().slice(0, 10),
        };

        setGroups((prev) => [newGroup, ...prev]);
        return newGroup;
    }, []);

    const value = useMemo(
        () => ({
            groups,
            addGroup,
        }),
        [groups, addGroup]
    );

    return (
        <GroupsContext.Provider value={value}>
            {children}
        </GroupsContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useGroups() {
    const context = useContext(GroupsContext);
    if (!context) {
        throw new Error("useGroups doit être utilisé dans un GroupsProvider.");
    }
    return context;
}

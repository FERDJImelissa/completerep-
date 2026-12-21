import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react";
import { useAuth } from "../hooks/useAuth";
import groupsService from "../services/groupsService";

const GroupsContext = createContext(null);

export function GroupsProvider({ children }) {
    const { isAuthenticated } = useAuth();
    const [groups, setGroups] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);

    const refreshGroups = useCallback(async () => {
        if (!isAuthenticated) {
            setGroups([]);
            return [];
        }

        setIsLoading(true);
        setError(null);
        try {
            const list = await groupsService.getGroups();
            setGroups(list);
            return list;
        } catch (err) {
            setError(err.message || "Impossible de charger vos groupes.");
            return [];
        } finally {
            setIsLoading(false);
        }
    }, [isAuthenticated]);

    useEffect(() => {
        let isMounted = true;

        async function loadGroups() {
            if (!isAuthenticated) {
                if (isMounted) {
                    setGroups([]);
                    setError(null);
                    setIsLoading(false);
                }
                return;
            }

            if (isMounted) {
                setIsLoading(true);
                setError(null);
            }

            try {
                const list = await groupsService.getGroups();
                if (isMounted) {
                    setGroups(list);
                }
            } catch (err) {
                if (isMounted) {
                    setError(err.message || "Impossible de charger vos groupes.");
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        }

        loadGroups();

        return () => {
            isMounted = false;
        };
    }, [isAuthenticated]);

    const addGroup = useCallback(async (groupInput) => {
        setError(null);
        const created = await groupsService.createGroup(groupInput);
        setGroups((prev) => [created, ...prev]);
        return created;
    }, []);

    const updateGroup = useCallback(async (groupId, groupInput) => {
        setError(null);
        const updated = await groupsService.updateGroup(groupId, groupInput);
        setGroups((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item))
        );
        return updated;
    }, []);

    const deleteGroup = useCallback(async (groupId) => {
        setError(null);
        await groupsService.deleteGroup(groupId);
        setGroups((prev) => prev.filter((item) => item.id !== groupId));
    }, []);

    const leaveGroup = useCallback(async (groupId) => {
        setError(null);
        const result = await groupsService.leaveGroup(groupId);
        setGroups((prev) => prev.filter((item) => item.id !== groupId));
        return result;
    }, []);

    const removeMember = useCallback(async (groupId, userId) => {
        setError(null);
        const updated = await groupsService.removeMember(groupId, userId);
        setGroups((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item))
        );
        return updated;
    }, []);

    const transferAdmin = useCallback(async (groupId, newAdminId) => {
        setError(null);
        const updated = await groupsService.transferAdmin(groupId, newAdminId);
        setGroups((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item))
        );
        return updated;
    }, []);

    const joinGroupByCode = useCallback(async (code) => {
        setError(null);
        const result = await groupsService.joinGroupByCode(code);
        if (result.group) {
            setGroups((prev) => {
                const exists = prev.some((item) => item.id === result.group.id);
                if (exists) {
                    return prev.map((item) =>
                        item.id === result.group.id ? result.group : item
                    );
                }
                return [result.group, ...prev];
            });
        }
        return result;
    }, []);

    const value = useMemo(
        () => ({
            groups,
            isLoading,
            error,
            refreshGroups,
            addGroup,
            updateGroup,
            deleteGroup,
            leaveGroup,
            removeMember,
            transferAdmin,
            joinGroupByCode,
        }),
        [
            groups,
            isLoading,
            error,
            refreshGroups,
            addGroup,
            updateGroup,
            deleteGroup,
            leaveGroup,
            removeMember,
            transferAdmin,
            joinGroupByCode,
        ]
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

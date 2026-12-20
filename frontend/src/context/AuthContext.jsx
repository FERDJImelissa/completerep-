import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import authService from "../services/authService";

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);

    const clearError = useCallback(() => {
        setError(null);
    }, []);

    const refreshUser = useCallback(async () => {
        try {
            const currentUser = await authService.getCurrentUser();
            setUser(currentUser);
            return currentUser;
        } catch (err) {
            setUser(null);
            setError(err.message || "Impossible de vérifier la session.");
            return null;
        }
    }, []);

    useEffect(() => {
        let isMounted = true;

        async function initializeAuth() {
            try {
                const currentUser = await authService.getCurrentUser();
                if (isMounted) {
                    setUser(currentUser);
                }
            } catch {
                if (isMounted) {
                    setUser(null);
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        }

        initializeAuth();

        return () => {
            isMounted = false;
        };
    }, []);

    const login = useCallback(async (credentials) => {
        setError(null);
        setIsLoading(true);

        try {
            const response = await authService.login(credentials);
            const currentUser = await authService.getCurrentUser();
            setUser(currentUser);
            return response;
        } catch (err) {
            setUser(null);
            setError(err.message || "Échec de la connexion.");
            throw err;
        } finally {
            setIsLoading(false);
        }
    }, []);

    const register = useCallback(async (payload) => {
        setError(null);
        setIsLoading(true);

        try {
            const response = await authService.register(payload);
            const currentUser = await authService.getCurrentUser();
            setUser(currentUser);
            return response;
        } catch (err) {
            setError(err.message || "Échec de l'inscription.");
            throw err;
        } finally {
            setIsLoading(false);
        }
    }, []);

    const logout = useCallback(async () => {
        setError(null);
        setIsLoading(true);

        try {
            await authService.logout();
        } catch (err) {
            setError(err.message || "Échec de la déconnexion.");
            throw err;
        } finally {
            setUser(null);
            setIsLoading(false);
        }
    }, []);

    const value = useMemo(
        () => ({
            user,
            isAuthenticated: Boolean(user),
            isLoading,
            error,
            login,
            register,
            logout,
            refreshUser,
            clearError,
        }),
        [user, isLoading, error, login, register, logout, refreshUser, clearError]
    );

    return (
        <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
    );
}

export default AuthProvider;

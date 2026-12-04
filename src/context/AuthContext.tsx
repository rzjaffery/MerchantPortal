// src/context/AuthContext.tsx
//
// WHO IS LOGGED IN. Every screen reads it with useAuth().
//
// Gives: user (username, userid, merchantId...), accessToken (the session token),
// picture, loginTime, isAuthenticated, isLoading, sessionExpired, and
// signIn / signOut / updateUser.
//
//   - App start: the saved session is read back from the phone
//     (services/auth/sessionStorage.ts). isLoading is true until then, and
//     _layout.tsx waits for it.
//   - signIn: logs in (services/auth/authService.ts, or the demo login when
//     USE_DEMO_API is true), reads the name / email from the profile, saves
//     the session on the phone.
//   - signOut: tells the server ("logout"), then always clears the phone.
//   - Session expired: apiClient.ts calls the handler registered here when the
//     server answers 1006 (for example after a login somewhere else). The session
//     is cleared, sessionExpired becomes true, and the protected routes in
//     _layout.tsx send the user to Login, which explains why.

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from 'react';

import { signInWithDemo } from '@/services/auth/demoAuthService';
import { signInWithApi, signOutWithApi } from '@/services/auth/authService';
import { USE_DEMO_API } from '@/constants/api';
import { getMerchantProfile } from '@/services/profile/profileService';

import {
    clearSession,
    getSession,
    saveSession,
} from '@/services/auth/sessionStorage';

import type {
    AuthSession,
    LoginCredentials,
    MerchantUser,
} from '@/types/auth';
import { setSessionExpiredHandler } from '@/services/api/apiClient';

interface AuthContextValue {
    user: MerchantUser | null;
    accessToken: string | null;
    picture: string | null;
    loginTime: string | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    sessionExpired: boolean;
    signIn: (credentials: LoginCredentials) => Promise<void>;
    signOut: () => Promise<void>;
    updateUser: (changes: Partial<MerchantUser>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
    children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
    const [session, setSession] = useState<AuthSession | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    // True when the server ended the session, so Login can explain why.
    const [sessionExpired, setSessionExpired] = useState(false);

    // When any server call reports an expired session, sign out on the phone.
    // The protected routes then send the user back to Login automatically.
    useEffect(() => {
        setSessionExpiredHandler(() => {
            void clearSession();
            setSession(null);
            setSessionExpired(true);
        });

        return () => setSessionExpiredHandler(null);
    }, []);

    // Restore the previous session when the application starts.
    useEffect(() => {
        let isActive = true;

        async function restoreSession() {
            try {
                const savedSession = await getSession();

                if (isActive) {
                    setSession(savedSession);
                }
            } catch (error) {
                console.warn('Unable to restore merchant session:', error);

                if (isActive) {
                    setSession(null);
                }
            } finally {
                if (isActive) {
                    setIsLoading(false);
                }
            }
        }

        void restoreSession();

        return () => {
            isActive = false;
        };
    }, []);

    // Authenticate and persist the returned session.
    const signIn = useCallback(
        async (credentials: LoginCredentials) => {
            let newSession = USE_DEMO_API
                ? await signInWithDemo(credentials)
                : await signInWithApi(credentials);

            // Login has no name or email, so read them from the profile.
            // If this fails, the user still gets in and sees their username.
            if (!USE_DEMO_API && newSession.user.merchantId) {
                try {
                    const profile = await getMerchantProfile(
                        newSession.user.merchantId
                    );

                    newSession = {
                        ...newSession,
                        user: {
                            ...newSession.user,
                            fullName: profile.fullName,
                            email: profile.email,
                        },
                    };
                } catch (error) {
                    console.warn(
                        'Profile load failed:',
                        error instanceof Error
                            ? error.message
                            : 'Unknown error'
                    );
                }
            }
            await saveSession(newSession);

            setSession(newSession);
            setSessionExpired(false);
        },
        []
    );

    // Remove the session and reset authentication state.
    const signOut = useCallback(async () => {
        // Tell the server first, so the account isn't left logged in.
        if (session !== null && !USE_DEMO_API) {
            try {
                await signOutWithApi(
                    session.user.username,
                    session.accessToken
                );
            } catch (error) {
                // Log the reason only. Never log the token.
                console.warn(
                    'Server logout failed:',
                    error instanceof Error ? error.message : 'Unknown error'
                );
            }
        }

        // Always clear the phone, even if the server call failed.
        await clearSession();

        setSession(null);
    }, [session]);

    // Update some of the merchant's details, on screen and in storage.
    const updateUser = useCallback(
        async (changes: Partial<MerchantUser>) => {
            if (session === null) {
                return;
            }

            const updatedSession: AuthSession = {
                ...session,
                user: { ...session.user, ...changes },
            };

            await saveSession(updatedSession);

            setSession(updatedSession);
        },
        [session]
    );

    const value = useMemo<AuthContextValue>(
        () => ({
            user: session?.user ?? null,
            accessToken: session?.accessToken ?? null,
            picture: session?.picture ?? null,
            loginTime: session?.loginTime ?? null,
            isAuthenticated: session !== null,
            isLoading,
            sessionExpired,
            signIn,
            signOut,
            updateUser,
        }),
        [session, isLoading, sessionExpired, signIn, signOut, updateUser]
    );

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

// Custom hook for accessing authentication state.
export function useAuth(): AuthContextValue {
    const context = useContext(AuthContext);

    if (context === null) {
        throw new Error(
            'useAuth must be used inside an AuthProvider.'
        );
    }

    return context;
}

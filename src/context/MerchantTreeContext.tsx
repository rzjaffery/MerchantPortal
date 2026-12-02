// src/context/MerchantTreeContext.tsx
//
// Keeps the Merchant -> Branch -> Shop -> Till tree in memory, so opening a
// branch or shop doesn't load it again. It is cleared at logout, and when a
// different user logs in.
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';

import { useAuth } from '@/context/AuthContext';
import { loadMerchantTree } from '@/services/merchants/merchantTreeService';

import type { MerchantNode, MerchantTree } from '@/types/merchantTree';

interface MerchantTreeContextValue {
    tree: MerchantTree | null;
    isLoading: boolean;
    error: string;
    // Loads the tree if it isn't loaded yet.
    ensureLoaded: () => void;
    // Loads it again (pull to refresh).
    reload: () => Promise<void>;
    // A node of the user's own tree, or null (also for anything outside it).
    getNode: (id: string) => MerchantNode | null;
}

const MerchantTreeContext = createContext<MerchantTreeContextValue | null>(null);

export function MerchantTreeProvider({ children }: { children: ReactNode }) {
    const { user, accessToken } = useAuth();

    const [tree, setTree] = useState<MerchantTree | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    // Counts the requests, so a late answer for an old login is thrown away.
    const latestRequest = useRef(0);

    const username = user?.username ?? '';
    const userId = user?.id ?? '';
    const merchantId = user?.merchantId ?? '';

    // A different user (or logout): forget the old tree.
    useEffect(() => {
        latestRequest.current += 1;
        setTree(null);
        setError('');
        setIsLoading(false);
    }, [username, merchantId, accessToken]);

    const reload = useCallback(async () => {
        if (!username || !accessToken || !merchantId) {
            return;
        }

        latestRequest.current += 1;
        const thisRequest = latestRequest.current;

        setIsLoading(true);
        setError('');

        try {
            const result = await loadMerchantTree({
                username,
                token: accessToken,
                userId,
                merchantId,
            });

            if (thisRequest === latestRequest.current) {
                setTree(result);
            }
        } catch (loadError) {
            if (thisRequest === latestRequest.current) {
                setError(loadError instanceof Error ? loadError.message : '');
            }
        } finally {
            if (thisRequest === latestRequest.current) {
                setIsLoading(false);
            }
        }
    }, [username, accessToken, userId, merchantId]);

    const ensureLoaded = useCallback(() => {
        if (!tree && !isLoading && !error) {
            void reload();
        }
    }, [tree, isLoading, error, reload]);

    const getNode = useCallback(
        (id: string) => tree?.nodes[id] ?? null,
        [tree]
    );

    const value = useMemo<MerchantTreeContextValue>(
        () => ({ tree, isLoading, error, ensureLoaded, reload, getNode }),
        [tree, isLoading, error, ensureLoaded, reload, getNode]
    );

    return (
        <MerchantTreeContext.Provider value={value}>
            {children}
        </MerchantTreeContext.Provider>
    );
}

export function useMerchantTree(): MerchantTreeContextValue {
    const context = useContext(MerchantTreeContext);

    if (context === null) {
        throw new Error('useMerchantTree must be used inside a MerchantTreeProvider.');
    }

    return context;
}

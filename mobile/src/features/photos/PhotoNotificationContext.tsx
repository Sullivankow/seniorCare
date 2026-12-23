import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from 'react';
import { AppState } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { router, usePathname } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { familyPhotosApi } from '../../api/endpoints';
import { RealtimeEvents } from '../../api/events';
import { useRealtime } from '../../hooks/useRealtime';
import {
    FAMILY_PHOTO_TYPE,
    clearFamilyPhotoUnread,
    markFamilyPhotosUnread,
    refreshFamilyPhotoUnread,
} from '../../services/notificationBadge';

interface PhotoNotificationContextValue {
    hasUnreadPhotos: boolean;
    unreadPhotoCount: number;
    checkForNewPhotos: () => Promise<void>;
    clearUnreadPhotos: (latestPhotoId?: string | null) => Promise<void>;
}

const PhotoNotificationContext = createContext<PhotoNotificationContextValue | null>(null);

function lastSeenPhotoKey(userId: string) {
    return `izivey.last-seen-family-photo.${userId}`;
}

// Clé historique (ancien nom SeniorCare) : relue une fois pour migrer les appareils existants.
function legacyLastSeenPhotoKey(userId: string) {
    return `seniorcare.last-seen-family-photo.${userId}`;
}

/** Lit la nouvelle clé puis, une fois, la clé historique, qui est alors migrée. */
async function getItemWithLegacy(key: string, legacyKey: string) {
    const stored = await SecureStore.getItemAsync(key);
    if (stored !== null) return stored;
    const legacy = await SecureStore.getItemAsync(legacyKey).catch(() => null);
    if (legacy === null) return null;
    await SecureStore.setItemAsync(key, legacy).catch(() => undefined);
    await SecureStore.deleteItemAsync(legacyKey).catch(() => undefined);
    return legacy;
}

export function PhotoNotificationProvider({
    userId,
    children,
}: {
    readonly userId: string;
    readonly children: React.ReactNode;
}) {
    const [hasUnreadPhotos, setHasUnreadPhotos] = useState(false);
    const [unreadPhotoCount, setUnreadPhotoCount] = useState(0);
    const isAlbumOpen = usePathname().endsWith('/photos');

    const updateUnread = useCallback(async (count: number) => {
        if (count > 0) await markFamilyPhotosUnread(userId);
        else await clearFamilyPhotoUnread(userId);
        setHasUnreadPhotos(count > 0);
        setUnreadPhotoCount(count);
    }, [userId]);

    const checkForNewPhotos = useCallback(async () => {
        try {
            const [photos, lastSeenId] = await Promise.all([
                familyPhotosApi.listMine(),
                getItemWithLegacy(lastSeenPhotoKey(userId), legacyLastSeenPhotoKey(userId)),
            ]);
            const lastSeenIndex = lastSeenId
                ? photos.findIndex((photo) => photo.id === lastSeenId)
                : -1;
            const count = lastSeenIndex < 0 ? photos.length : lastSeenIndex;
            await updateUnread(count);
        } catch {
            // Socket.IO et la push restent disponibles si la vérification API échoue.
        }
    }, [updateUnread, userId]);

    const handlePhotoCreated = useCallback(() => {
        if (isAlbumOpen) {
            void updateUnread(0).catch(() => undefined);
            return;
        }
        void checkForNewPhotos();
    }, [checkForNewPhotos, isAlbumOpen, updateUnread]);

    useRealtime({
        [RealtimeEvents.PHOTO_CREATED]: handlePhotoCreated,
        [RealtimeEvents.PHOTO_DELETED]: () => {
            if (isAlbumOpen) {
                void updateUnread(0).catch(() => undefined);
                return;
            }
            void checkForNewPhotos();
        },
    });

    const refresh = useCallback(async () => {
        try {
            setHasUnreadPhotos(await refreshFamilyPhotoUnread(userId));
        } catch {
            // L'indicateur reste secondaire et ne bloque pas la navigation.
        }
    }, [userId]);

    useEffect(() => {
        let active = true;
        const refreshIfMounted = async () => {
            try {
                const unread = await refreshFamilyPhotoUnread(userId);
                if (active) setHasUnreadPhotos(unread);
            } catch {
                // Le stockage de badge peut être indisponible sur certains appareils.
            }
        };
        void (async () => {
            await refreshIfMounted();
            if (active) await checkForNewPhotos();
        })();

        const received = Notifications.addNotificationReceivedListener((notification) => {
            const data = notification.request.content.data;
            if (data?.type !== FAMILY_PHOTO_TYPE || data.userId !== userId) return;
            if (isAlbumOpen) void updateUnread(0).catch(() => undefined);
            else void checkForNewPhotos();
        });
        const response = Notifications.addNotificationResponseReceivedListener((event) => {
            const data = event.notification.request.content.data;
            if (data?.type !== FAMILY_PHOTO_TYPE || data.userId !== userId) return;
            if (isAlbumOpen) void updateUnread(0).catch(() => undefined);
            else {
                void checkForNewPhotos();
                router.push('/photos');
            }
        });
        const appState = AppState.addEventListener('change', (state) => {
            if (state === 'active') void refresh().then(checkForNewPhotos);
        });

        return () => {
            active = false;
            received.remove();
            response.remove();
            appState.remove();
        };
    }, [checkForNewPhotos, isAlbumOpen, refresh, updateUnread, userId]);

    const clearUnreadPhotos = useCallback(async (latestPhotoId?: string | null) => {
        let photoId = latestPhotoId;
        if (photoId === undefined) {
            try {
                const photos = await familyPhotosApi.listMine();
                photoId = photos[0]?.id ?? null;
            } catch {
                // Une erreur réseau ne doit pas empêcher l'acquittement visuel.
            }
        }
        if (photoId !== undefined) {
            await SecureStore.setItemAsync(lastSeenPhotoKey(userId), photoId ?? '');
            await SecureStore.deleteItemAsync(legacyLastSeenPhotoKey(userId)).catch(() => undefined);
        }
        await updateUnread(0);
    }, [updateUnread, userId]);

    const value = useMemo(
        () => ({ hasUnreadPhotos, unreadPhotoCount, checkForNewPhotos, clearUnreadPhotos }),
        [hasUnreadPhotos, unreadPhotoCount, checkForNewPhotos, clearUnreadPhotos],
    );

    return (
        <PhotoNotificationContext.Provider value={value}>
            {children}
        </PhotoNotificationContext.Provider>
    );
}

export function usePhotoNotifications() {
    const context = useContext(PhotoNotificationContext);
    if (!context) {
        throw new Error('usePhotoNotifications doit être utilisé dans PhotoNotificationProvider.');
    }
    return context;
}
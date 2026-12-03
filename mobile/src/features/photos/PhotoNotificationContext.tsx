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
    checkForNewPhotos: () => Promise<void>;
    clearUnreadPhotos: (latestPhotoId?: string | null) => Promise<void>;
}

const PhotoNotificationContext = createContext<PhotoNotificationContextValue | null>(null);

function lastSeenPhotoKey(userId: string) {
    return `seniorcare.last-seen-family-photo.${userId}`;
}

export function PhotoNotificationProvider({
    userId,
    children,
}: {
    readonly userId: string;
    readonly children: React.ReactNode;
}) {
    const [hasUnreadPhotos, setHasUnreadPhotos] = useState(false);
    const isAlbumOpen = usePathname().endsWith('/photos');

    const updateUnread = useCallback(async (unread: boolean) => {
        if (unread) await markFamilyPhotosUnread(userId);
        else await clearFamilyPhotoUnread(userId);
        setHasUnreadPhotos(unread);
    }, [userId]);

    const handlePhotoCreated = useCallback(() => {
        void updateUnread(!isAlbumOpen).catch(() => undefined);
    }, [isAlbumOpen, updateUnread]);

    useRealtime({ [RealtimeEvents.PHOTO_CREATED]: handlePhotoCreated });

    const checkForNewPhotos = useCallback(async () => {
        try {
            const [photos, lastSeenId] = await Promise.all([
                familyPhotosApi.listMine(),
                SecureStore.getItemAsync(lastSeenPhotoKey(userId)),
            ]);
            const latestPhotoId = photos[0]?.id;
            if (latestPhotoId && latestPhotoId !== lastSeenId) {
                await updateUnread(true);
            }
        } catch {
            // Socket.IO et la push restent disponibles si la vérification API échoue.
        }
    }, [updateUnread, userId]);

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
            void updateUnread(!isAlbumOpen).then(() => {
                if (active) setHasUnreadPhotos(!isAlbumOpen);
            }).catch(() => undefined);
        });
        const response = Notifications.addNotificationResponseReceivedListener((event) => {
            const data = event.notification.request.content.data;
            if (data?.type !== FAMILY_PHOTO_TYPE || data.userId !== userId) return;
            void updateUnread(!isAlbumOpen).then(() => {
                if (active) {
                    setHasUnreadPhotos(!isAlbumOpen);
                    if (!isAlbumOpen) router.push('/photos');
                }
            }).catch(() => undefined);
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
        }
        await updateUnread(false);
    }, [updateUnread, userId]);

    const value = useMemo(
        () => ({ hasUnreadPhotos, checkForNewPhotos, clearUnreadPhotos }),
        [hasUnreadPhotos, checkForNewPhotos, clearUnreadPhotos],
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
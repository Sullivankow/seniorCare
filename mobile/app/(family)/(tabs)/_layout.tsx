import React, { useCallback, useState } from 'react';
import { Tabs } from 'expo-router';
import { CalendarDays, ClipboardList, Ellipsis, House, UsersRound } from 'lucide-react-native';
import { FloatingTabs } from '../../../src/components/navigation/FloatingTabs';
import { familyApi, helpRequestsApi } from '../../../src/api/endpoints';
import { useRealtime } from '../../../src/hooks/useRealtime';
import { RealtimeEvents } from '../../../src/api/events';
import { useAppearance } from '../../../src/context/AppearanceContext';
import { useAuth } from '../../../src/context/AuthContext';

/** Navigation famille : Aujourd'hui · Famille · Agenda · Plus. Les alertes vivent dans Plus, avec badge. */
export default function FamilyTabsLayout() {
    const { colors } = useAppearance();
    const { user } = useAuth();
    const [urgentCount, setUrgentCount] = useState(0);
    const [requestCount, setRequestCount] = useState(0);

    const loadBadge = useCallback(async () => {
        if (!user?.premiumAccess) return;
        try {
            const [summaries, requests] = await Promise.all([familyApi.listSeniors(), helpRequestsApi.listForFamily()]);
            setUrgentCount(summaries.filter((s) => s.activeAlert).length);
            setRequestCount(requests.filter((request) => request.status === 'PENDING').length);
        } catch {
            // Le badge est un repère, jamais un blocage de navigation.
        }
    }, [user?.premiumAccess]);

    React.useEffect(() => { void loadBadge(); }, [loadBadge]);
    useRealtime({
        [RealtimeEvents.ALERT_CREATED]: () => { void loadBadge(); },
        [RealtimeEvents.ALERT_RESOLVED]: () => { void loadBadge(); },
        [RealtimeEvents.ALERT_UPDATED]: () => { void loadBadge(); },
        [RealtimeEvents.HELP_REQUEST_UPDATED]: () => { void loadBadge(); },
    });

    return (
        <FloatingTabs headerShown={false}>
            <Tabs.Screen name="index" options={{ title: "Aujourd'hui", tabBarIcon: ({ color, size }) => <House color={color} size={size} /> }} />
            <Tabs.Screen name="family" options={{ title: 'Famille', tabBarIcon: ({ color, size }) => <UsersRound color={color} size={size} /> }} />
            <Tabs.Screen name="agenda" options={{ title: 'Agenda', tabBarIcon: ({ color, size }) => <CalendarDays color={color} size={size} /> }} />
            <Tabs.Screen name="requests" options={{ title: 'Demandes', tabBarIcon: ({ color, size }) => <ClipboardList color={color} size={size} />, tabBarBadge: requestCount > 0 ? requestCount : undefined, tabBarBadgeStyle: { backgroundColor: colors.primary, color: colors.white, fontSize: 11, fontWeight: '700' } }} />
            <Tabs.Screen
                name="more"
                options={{
                    title: 'Plus',
                    tabBarIcon: ({ color, size }) => <Ellipsis color={color} size={size} />,
                    tabBarBadge: urgentCount > 0 ? urgentCount : undefined,
                    tabBarBadgeStyle: { backgroundColor: colors.danger, color: colors.white, fontSize: 11, fontWeight: '700' },
                }}
            />
            {/* Routes secondaires conservées hors barre de navigation. */}
            <Tabs.Screen name="photos" options={{ href: null, title: 'Photos' }} />
        </FloatingTabs>
    );
}

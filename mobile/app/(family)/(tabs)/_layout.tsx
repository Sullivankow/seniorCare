import React, { useCallback, useState } from 'react';
import { Tabs } from 'expo-router';
import { CalendarDays, Ellipsis, House, UsersRound } from 'lucide-react-native';
import { FloatingTabs } from '../../../src/components/navigation/FloatingTabs';
import { familyApi } from '../../../src/api/endpoints';
import { useRealtime } from '../../../src/hooks/useRealtime';
import { RealtimeEvents } from '../../../src/api/events';
import { useAppearance } from '../../../src/context/AppearanceContext';

/** Navigation famille : Aujourd'hui · Famille · Agenda · Plus. Les alertes vivent dans Plus, avec badge. */
export default function FamilyTabsLayout() {
    const { colors } = useAppearance();
    const [urgentCount, setUrgentCount] = useState(0);

    const loadBadge = useCallback(async () => {
        try {
            const summaries = await familyApi.listSeniors();
            setUrgentCount(summaries.filter((s) => s.activeAlert).length);
        } catch {
            // Le badge est un repère, jamais un blocage de navigation.
        }
    }, []);

    React.useEffect(() => { void loadBadge(); }, [loadBadge]);
    useRealtime({
        [RealtimeEvents.ALERT_CREATED]: () => { void loadBadge(); },
        [RealtimeEvents.ALERT_RESOLVED]: () => { void loadBadge(); },
        [RealtimeEvents.ALERT_UPDATED]: () => { void loadBadge(); },
    });

    return (
        <FloatingTabs headerShown={false}>
            <Tabs.Screen name="index" options={{ title: "Aujourd'hui", tabBarIcon: ({ color, size }) => <House color={color} size={size} /> }} />
            <Tabs.Screen name="family" options={{ title: 'Famille', tabBarIcon: ({ color, size }) => <UsersRound color={color} size={size} /> }} />
            <Tabs.Screen name="agenda" options={{ title: 'Agenda', tabBarIcon: ({ color, size }) => <CalendarDays color={color} size={size} /> }} />
            <Tabs.Screen
                name="more"
                options={{
                    title: 'Plus',
                    tabBarIcon: ({ color, size }) => <Ellipsis color={color} size={size} />,
                    tabBarBadge: urgentCount > 0 ? urgentCount : undefined,
                    tabBarBadgeStyle: { backgroundColor: colors.danger, color: colors.white, fontSize: 11, fontWeight: '700' },
                }}
            />
            {/* Anciennes routes conservées hors barre : alertes graduées, urgences passées, album. */}
            <Tabs.Screen name="alerts" options={{ href: null, title: 'Alertes' }} />
            <Tabs.Screen name="archive" options={{ href: null, title: 'Urgences passées' }} />
            <Tabs.Screen name="photos" options={{ href: null, title: 'Photos' }} />
        </FloatingTabs>
    );
}

import React from 'react';
import { Tabs } from 'expo-router';
import { Bell, Camera, House, Settings2, UserRound } from 'lucide-react-native';
import { FloatingTabs } from '../../../src/components/navigation/FloatingTabs';

export default function FamilyTabsLayout() {
    return (
        <FloatingTabs>
            <Tabs.Screen name="index" options={{ title: 'Accueil', tabBarIcon: ({ color, size }) => <House color={color} size={size} /> }} />
            <Tabs.Screen name="alerts" options={{ title: 'Alertes', tabBarIcon: ({ color, size }) => <Bell color={color} size={size} /> }} />
            <Tabs.Screen name="photos" options={{ title: 'Photos', tabBarIcon: ({ color, size }) => <Camera color={color} size={size} /> }} />
            <Tabs.Screen name="settings" options={{ title: 'Réglages', tabBarIcon: ({ color, size }) => <Settings2 color={color} size={size} /> }} />
            <Tabs.Screen name="profile" options={{ title: 'Profil', tabBarIcon: ({ color, size }) => <UserRound color={color} size={size} /> }} />
        </FloatingTabs>
    );
}
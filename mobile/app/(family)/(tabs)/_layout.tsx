import React from 'react';
import { Tabs } from 'expo-router';
import { Archive, Bell, Camera, House } from 'lucide-react-native';
import { FloatingTabs } from '../../../src/components/navigation/FloatingTabs';

export default function FamilyTabsLayout() {
    return (
        <FloatingTabs>
            <Tabs.Screen name="index" options={{ title: 'Accueil', tabBarIcon: ({ color, size }) => <House color={color} size={size} /> }} />
            <Tabs.Screen name="alerts" options={{ title: 'Alertes', tabBarIcon: ({ color, size }) => <Bell color={color} size={size} /> }} />
            <Tabs.Screen name="photos" options={{ title: 'Photos', tabBarIcon: ({ color, size }) => <Camera color={color} size={size} /> }} />
            <Tabs.Screen name="archive" options={{ title: 'Archives', tabBarIcon: ({ color, size }) => <Archive color={color} size={size} /> }} />
        </FloatingTabs>
    );
}
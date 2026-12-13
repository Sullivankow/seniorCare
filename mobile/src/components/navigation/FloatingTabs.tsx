import React from 'react';
import { StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppearance } from '../../context/AppearanceContext';
import { useInterfaceDensity } from '../../context/InterfaceDensityContext';
import { AccountMenu } from './AccountMenu';

interface Props {
    readonly children: React.ReactNode;
    readonly headerShown?: boolean;
}

export function FloatingTabs({ children, headerShown = true }: Props) {
    const { colors, mode } = useAppearance();
    const density = useInterfaceDensity();
    const insets = useSafeAreaInsets();

    return (
        <Tabs
            screenOptions={{
                headerShown,
                headerLeft: headerShown ? () => <AccountMenu alignment="start" /> : undefined,
                headerStyle: { backgroundColor: colors.bg },
                headerShadowVisible: false,
                headerTitleStyle: { color: colors.ink, fontSize: 18, fontWeight: '700' },
                tabBarActiveTintColor: colors.primary,
                tabBarInactiveTintColor: colors.inkSoft,
                // Les libellés restent visibles dans l'espace senior : les icônes seules
                // sont difficiles à mémoriser et à distinguer rapidement.
                tabBarShowLabel: true,
                tabBarItemStyle: { alignItems: 'center', justifyContent: 'center', paddingVertical: density === 'family' ? 0 : 2, borderRadius: density === 'family' ? 0 : 20, marginHorizontal: density === 'family' ? 0 : 3, marginVertical: density === 'family' ? 0 : 2 },
                tabBarIconStyle: density === 'family'
                    ? { margin: 0 }
                    : { width: '100%', height: 24, marginTop: 8, marginBottom: 0, alignItems: 'center', justifyContent: 'center' },
                tabBarLabelStyle: density === 'family' ? styles.familyLabel : styles.seniorLabel,
                tabBarBackground: () => (
                    <BlurView
                        tint={mode === 'dark' ? 'dark' : 'light'}
                        intensity={80}
                        style={[
                            StyleSheet.absoluteFill,
                            styles.glassBackground,
                            { backgroundColor: mode === 'dark' ? 'rgba(20, 25, 24, 0.56)' : 'rgba(255, 255, 255, 0.56)' },
                        ]}
                    />
                ),
                tabBarStyle: {
                    backgroundColor: 'transparent',
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: mode === 'dark' ? 'rgba(255, 255, 255, 0.16)' : 'rgba(30, 42, 40, 0.10)',
                    borderRadius: density === 'family' ? 18 : 28,
                    bottom: Math.max(insets.bottom, 8) + 8,
                    elevation: 8,
                    height: density === 'family' ? 64 : 76,
                    left: 12,
                    overflow: 'hidden',
                    paddingVertical: 0,
                    position: 'absolute',
                    right: 12,
                    shadowColor: '#1E2A28',
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 0.14,
                    shadowRadius: 14,
                },
            }}
        >
            {children}
        </Tabs>
    );
}

const styles = StyleSheet.create({
    glassBackground: { borderRadius: 28 },
    familyLabel: { fontSize: 11, fontWeight: '600', marginBottom: 4 },
    seniorLabel: { fontSize: 12.5, lineHeight: 16, fontWeight: '700', marginBottom: 0 },
});

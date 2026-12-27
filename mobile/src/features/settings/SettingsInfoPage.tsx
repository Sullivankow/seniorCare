import React from 'react';
import { router } from 'expo-router';
import { AppText, Button, Card, Screen } from '../../components/ui';

export interface SettingsInfoSection {
    readonly title: string;
    readonly body: string;
}

export function SettingsInfoPage({ title, sections, reserveTabBarSpace = false, backLabel = 'Retour aux paramètres' }: { readonly title: string; readonly sections: readonly SettingsInfoSection[]; readonly reserveTabBarSpace?: boolean; readonly backLabel?: string }) {
    return (
        <Screen reserveTabBarSpace={reserveTabBarSpace}>
            <Button label={backLabel} variant="ghost" onPress={() => router.back()} />
            <AppText variant="huge">{title}</AppText>
            {sections.map((section) => (
                <Card key={section.title}>
                    <AppText variant="title">{section.title}</AppText>
                    <AppText>{section.body}</AppText>
                </Card>
            ))}
        </Screen>
    );
}

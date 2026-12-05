import React from 'react';
import { SettingsInfoPage } from '../../../src/features/settings/SettingsInfoPage';

const sections = [
    {
        title: 'À rédiger',
        body: 'Les conditions d’utilisation doivent être rédigées et validées avant publication. Elles devront préciser les règles d’accès au service, les rôles des utilisateurs, les limites du service, les responsabilités, le support et les modalités de suspension ou de fermeture d’un compte.',
    },
];

export default function FamilyTermsSettingsScreen() {
    return <SettingsInfoPage title="Conditions d’utilisation" sections={sections} reserveTabBarSpace />;
}
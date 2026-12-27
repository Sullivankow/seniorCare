import React from 'react';
import { SettingsInfoPage } from '../../../src/features/settings/SettingsInfoPage';
import { termsSections } from '../../../src/features/settings/legalDocuments';

export default function FamilyTermsSettingsScreen() {
    return <SettingsInfoPage title="Conditions d’utilisation" sections={termsSections} reserveTabBarSpace />;
}

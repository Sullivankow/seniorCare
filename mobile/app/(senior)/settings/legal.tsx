import React from 'react';
import { SettingsInfoPage } from '../../../src/features/settings/SettingsInfoPage';
import { legalSections } from '../../../src/features/settings/legalDocuments';

export default function LegalSettingsScreen() {
    return <SettingsInfoPage title="Mentions légales" sections={legalSections} reserveTabBarSpace />;
}

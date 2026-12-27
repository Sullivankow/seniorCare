import React from 'react';
import { SettingsInfoPage } from '../../../src/features/settings/SettingsInfoPage';
import { privacySections } from '../../../src/features/settings/legalDocuments';

export default function PrivacySettingsScreen() {
    return <SettingsInfoPage title="Confidentialité" sections={privacySections} reserveTabBarSpace />;
}

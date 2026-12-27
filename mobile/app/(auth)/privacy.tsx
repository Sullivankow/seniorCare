import React from 'react';
import { SettingsInfoPage } from '../../src/features/settings/SettingsInfoPage';
import { privacySections } from '../../src/features/settings/legalDocuments';

/** Politique de confidentialité accessible avant connexion, depuis les cases de consentement. */
export default function PublicPrivacyScreen() {
    return <SettingsInfoPage title="Confidentialité" sections={privacySections} backLabel="Retour" />;
}

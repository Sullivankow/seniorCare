import React from 'react';
import { SettingsInfoPage } from '../../src/features/settings/SettingsInfoPage';
import { termsSections } from '../../src/features/settings/legalDocuments';

/** Conditions d'utilisation accessibles avant connexion, depuis les cases de consentement. */
export default function PublicTermsScreen() {
    return <SettingsInfoPage title="Conditions d’utilisation" sections={termsSections} backLabel="Retour" />;
}

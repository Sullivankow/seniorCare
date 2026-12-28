import React from 'react';
import { SettingsInfoPage } from '../../../src/features/settings/SettingsInfoPage';
import { salesSections } from '../../../src/features/settings/legalDocuments';

export default function FamilySalesSettingsScreen() {
    return <SettingsInfoPage title="Conditions de vente" sections={salesSections} reserveTabBarSpace />;
}

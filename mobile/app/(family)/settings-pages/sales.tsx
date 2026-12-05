import React from 'react';
import { SettingsInfoPage } from '../../../src/features/settings/SettingsInfoPage';

const sections = [
    {
        title: 'À compléter avant toute offre payante',
        body: 'Aucune condition de vente n’est publiée ici. Si des achats ou abonnements sont proposés, les conditions générales de vente devront être rédigées et validées avant leur mise en vente, notamment les informations sur le vendeur, les prix, le paiement, la résiliation, les remboursements et la médiation.',
    },
];

export default function FamilySalesSettingsScreen() {
    return <SettingsInfoPage title="Conditions de vente" sections={sections} reserveTabBarSpace />;
}
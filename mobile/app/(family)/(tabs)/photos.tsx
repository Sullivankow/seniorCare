import { Redirect } from 'expo-router';

/** Ancienne route Photos : le mur familial vit désormais dans l'onglet Famille. */
export default function LegacyFamilyPhotos() {
    return <Redirect href="/family" />;
}

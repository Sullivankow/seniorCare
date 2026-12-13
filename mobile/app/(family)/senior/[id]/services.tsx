import React from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';

/** Ancien écran Services : tout vit désormais dans la fiche du proche. */
export default function LegacySeniorServices() {
    const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
    return <Redirect href={{ pathname: '/senior/[id]', params: { id, name } }} />;
}

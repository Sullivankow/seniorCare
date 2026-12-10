import React from 'react';
import { Stack, useLocalSearchParams } from 'expo-router';
import { SharedCalendar } from '../../../../src/features/calendar/SharedCalendar';

/** Famille et senior utilisent le même agenda et les mêmes fiches d'événement. */
export default function FamilyDayPlanScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  return (
    <>
      <Stack.Screen options={{ title: name ? `Agenda de ${name}` : 'Agenda partagé', headerRight: () => null }} />
      <SharedCalendar seniorId={id} seniorName={name} actor="family" />
    </>
  );
}

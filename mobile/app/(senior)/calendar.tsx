import React from 'react';
import { Stack } from 'expo-router';
import { SharedCalendar } from '../../src/features/calendar/SharedCalendar';
import { useAuth } from '../../src/context/AuthContext';

export default function SeniorCalendarScreen() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <>
      <Stack.Screen options={{ title: 'Agenda partagé' }} />
      <SharedCalendar seniorId={user.id} seniorName={user.fullName} actor="senior" />
    </>
  );
}

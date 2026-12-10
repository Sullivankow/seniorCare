import React from 'react';
import { Stack } from 'expo-router';
import SeniorProfile from '../profile';

/** Use the settings stack for profile navigation; it stays out of the main tab bar. */
export default function SeniorProfileSettingsRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: 'Mon profil' }} />
      <SeniorProfile />
    </>
  );
}

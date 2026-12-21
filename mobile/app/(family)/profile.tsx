import React from 'react';
import { AppText, Screen } from '../../src/components/ui';
import { useAuth } from '../../src/context/AuthContext';
import { useAppearance } from '../../src/context/AppearanceContext';
import { ProfileDetailsForm } from '../../src/features/profile/ProfileDetailsForm';
import { ProfilePhotoEditor } from '../../src/features/profile/ProfilePhotoEditor';
import { PasswordChangeForm } from '../../src/features/profile/PasswordChangeForm';
import { AccountDeletionForm } from '../../src/features/profile/AccountDeletionForm';
import { BetaBadge } from '../../src/components/BetaBadge';

export default function FamilyProfileScreen() {
    const { user, updateUser } = useAuth();
    const { colors } = useAppearance();

    return (
        <Screen reserveTabBarSpace>
            <AppText variant="huge">Mon profil</AppText>
            {user?.isBetaTester && <BetaBadge />}
            <AppText color={colors.inkSoft}>Vos informations personnelles et les réglages de votre compte.</AppText>
            {user && (
                <>
                    <ProfilePhotoEditor user={user} onUpdated={updateUser} />
                    <ProfileDetailsForm user={user} onUpdated={updateUser} profileCard />
                    <PasswordChangeForm />
                </>
            )}
            <AccountDeletionForm />
        </Screen>
    );
}

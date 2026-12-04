import React from 'react';
import { Alert as NativeAlert } from 'react-native';
import { AppText, Button, Screen } from '../../../src/components/ui';
import { useAuth } from '../../../src/context/AuthContext';
import { ProfileDetailsForm } from '../../../src/features/profile/ProfileDetailsForm';
import { ProfilePhotoEditor } from '../../../src/features/profile/ProfilePhotoEditor';
import { PasswordChangeForm } from '../../../src/features/profile/PasswordChangeForm';
import { AccountDeletionForm } from '../../../src/features/profile/AccountDeletionForm';

export default function FamilyProfileScreen() {
    const { user, signOut, updateUser } = useAuth();

    const confirmSignOut = () => NativeAlert.alert(
        'Se déconnecter ?',
        'Vous pourrez vous reconnecter à votre espace famille à tout moment.',
        [
            { text: 'Annuler', style: 'cancel' },
            { text: 'Se déconnecter', style: 'destructive', onPress: signOut },
        ],
    );

    return (
        <Screen reserveTabBarSpace>
            <AppText variant="title">Mon profil</AppText>
            {user && (
                <>
                    <ProfilePhotoEditor user={user} onUpdated={updateUser} />
                    <ProfileDetailsForm user={user} onUpdated={updateUser} />
                    <PasswordChangeForm />
                </>
            )}
            <AccountDeletionForm />
            <Button variant="danger" label="Se déconnecter" onPress={confirmSignOut} />
        </Screen>
    );
}
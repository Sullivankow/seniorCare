import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Card, ErrorText } from '../../components/ui';
import { userApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage } from '../../utils/errorMessage';
import { useAppearance } from '../../context/AppearanceContext';
import { radius, spacing } from '../../theme';

/** Affiche le code à communiquer à la famille pour qu'elle puisse suivre ce senior. */
export function InviteCodeCard({ code, expiresAt }: { code?: string | null; expiresAt?: string | null }) {
  const { user, updateUser } = useAuth();
  const { colors } = useAppearance();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const renew = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const next = await userApi.renewInviteCode();
      await updateUser({ ...user, ...next });
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };
  return (
    <Card>
      {code ? <>
        <AppText variant="small">Code à donner à votre famille</AppText>
        <View style={[styles.codeBox, { backgroundColor: colors.primarySoft }]}>
          <AppText variant="huge" color={colors.primary} center style={{ letterSpacing: 6 }}>{code}</AppText>
        </View>
        {!!expiresAt && <AppText variant="small">Valable jusqu’au {new Date(expiresAt).toLocaleDateString('fr-FR')}</AppText>}
      </> : <AppText>Aucun code actif. Générez-en un pour rattacher un proche.</AppText>}
      <ErrorText message={error} />
      <Button label="Renouveler le code" variant="ghost" onPress={() => void renew()} loading={loading} />
    </Card>
  );
}

const styles = StyleSheet.create({
  codeBox: { borderRadius: radius.md, paddingVertical: spacing.md, paddingHorizontal: spacing.sm },
});

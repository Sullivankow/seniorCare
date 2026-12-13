import { Alert, Platform } from 'react-native';

/** Même confirmation destructive sur le web et les plateformes natives. */
export function confirmDestructiveAction(
  title: string,
  message: string,
  onConfirm: () => void,
  confirmLabel = 'Supprimer',
): void {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.confirm(`${title}\n${message}`)) onConfirm();
    return;
  }

  Alert.alert(title, message, [
    { text: 'Annuler', style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}

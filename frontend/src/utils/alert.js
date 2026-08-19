import { Alert, Platform } from 'react-native';

// Alert.alert is a silent no-op on react-native-web, which leaves flows that
// depend on its buttons (confirm dialogs, "Saved → OK" continuations) stuck.
// These helpers branch per platform so every dialog actually works.

const isWeb = () => Platform.OS === 'web' && typeof window !== 'undefined';

/**
 * Cross-platform Alert.alert.
 * - Native: forwards title/message/buttons unchanged.
 * - Web: no buttons → window.alert; Cancel + action pair → window.confirm;
 *   otherwise alert() followed by the first non-cancel action's onPress.
 */
export function showAlert(title, message, buttons) {
  if (!isWeb()) {
    Alert.alert(title, message, buttons);
    return;
  }

  const actions = (buttons || []).filter(b => b && b.style !== 'cancel');
  const cancelAction = (buttons || []).find(b => b && b.style === 'cancel');
  const text = `${title ? `${title}\n\n` : ''}${message || ''}`;

  if (!buttons || buttons.length === 0) {
    window.alert(text);
    return;
  }

  if (cancelAction && actions.length === 1) {
    if (window.confirm(message || title || '')) actions[0].onPress?.();
    else cancelAction.onPress?.();
    return;
  }

  window.alert(text);
  const primary = actions[0] || cancelAction;
  primary?.onPress?.();
}

/**
 * Cross-platform confirmation returning a Promise<boolean>.
 * Web uses window.confirm; native uses Alert.alert with OK/Cancel buttons.
 */
export function confirmAsync(
  title,
  message,
  { confirmText = 'OK', cancelText = 'Cancel', destructive = false } = {}
) {
  if (isWeb()) {
    return Promise.resolve(window.confirm(message || title || ''));
  }
  return new Promise(resolve => {
    Alert.alert(title, message, [
      { text: cancelText, style: 'cancel', onPress: () => resolve(false) },
      {
        text: confirmText,
        style: destructive ? 'destructive' : 'default',
        onPress: () => resolve(true),
      },
    ]);
  });
}

import { registerRootComponent } from 'expo';
import { Text, TextInput } from 'react-native';

import App from './App';
import { FONT_FAMILIES } from './src/constants/theme';

// Two-family typography system: default every <Text>/<TextInput> to Inter.
// Headings override per-element with FONT_FAMILIES.heading (Space Grotesk).
// Avoids a per-style fontFamily pass across ~30 files and guarantees no
// third font family can sneak in.
if (Text) {
  const orig = Text.defaultProps || {};
  Text.defaultProps = { ...orig, fontFamily: FONT_FAMILIES.body };
}
if (TextInput) {
  const orig = TextInput.defaultProps || {};
  TextInput.defaultProps = { ...orig, fontFamily: FONT_FAMILIES.body };
}

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);

import { MD3LightTheme, MD3DarkTheme } from 'react-native-paper';

export const lightColors = {
  primary: '#006B5B',
  onPrimary: '#FFFFFF',
  primaryContainer: '#9CF4DE',
  onPrimaryContainer: '#00201A',
  secondary: '#4A635D',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#CCE8E0',
  onSecondaryContainer: '#06201B',
  tertiary: '#7D5700',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#FFDEA6',
  onTertiaryContainer: '#271900',
  error: '#BA1A1A',
  onError: '#FFFFFF',
  errorContainer: '#FFDAD6',
  onErrorContainer: '#410002',
  surface: '#F7FAF8',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#F1F5F3',
  surfaceContainer: '#EBF0EE',
  surfaceContainerHigh: '#E5EBE8',
  onSurface: '#171D1B',
  onSurfaceVariant: '#3F4946',
  outline: '#6F7976',
  outlineVariant: '#BFC9C5',
};

export const darkColors = {
  primary: '#5DDBBF',
  onPrimary: '#00382E',
  primaryContainer: '#005144',
  onPrimaryContainer: '#9CF4DE',
  secondary: '#B1CCC4',
  onSecondary: '#1C352F',
  secondaryContainer: '#334B45',
  onSecondaryContainer: '#CCE8E0',
  tertiary: '#F7BD48',
  onTertiary: '#422C00',
  tertiaryContainer: '#5F4100',
  onTertiaryContainer: '#FFDEA6',
  error: '#FFB4AB',
  onError: '#690005',
  errorContainer: '#93000A',
  onErrorContainer: '#FFDAD6',
  surface: '#0F1513',
  surfaceContainerLowest: '#0A0F0E',
  surfaceContainerLow: '#171D1B',
  surfaceContainer: '#1B211F',
  surfaceContainerHigh: '#252B29',
  onSurface: '#DFE4E1',
  onSurfaceVariant: '#BFC9C5',
  outline: '#89938F',
  outlineVariant: '#3F4946',
};

export const lightTheme = {
  ...MD3LightTheme,
  colors: { ...MD3LightTheme.colors, ...lightColors },
};

export const darkTheme = {
  ...MD3DarkTheme,
  colors: { ...MD3DarkTheme.colors, ...darkColors },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 8, md: 12, lg: 16, xl: 24, full: 999 };
export const layout = {
  navRailWidth: 80,
  supportingPaneWidth: 380,
  touchMin: 48,
};

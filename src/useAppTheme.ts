import { MD3DarkTheme, MD3LightTheme, MD3Theme, useTheme } from 'react-native-paper';

export type ExtraColors = {
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  onTertiary: string;
};

export type AppTheme = Omit<MD3Theme, 'colors'> & {
  colors: MD3Theme['colors'] & ExtraColors;
};

export function useAppTheme(): AppTheme {
  return useTheme<AppTheme>();
}

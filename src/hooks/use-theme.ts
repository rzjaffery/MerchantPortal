// src/hooks/use-theme.ts
//
// NOT USED by the app (only by the unused Expo template files).
// The app's colours come from context/ThemeContext.tsx (useAppTheme).

/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function useTheme() {
  const scheme = useColorScheme();
  const theme = scheme === 'dark' ? 'dark' : 'light';

  return Colors[theme];
}

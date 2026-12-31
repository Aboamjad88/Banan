import { Platform } from 'react-native';
import { backendUrl } from './backend';
export const pushEnabled = Platform.OS === 'ios' &&
  backendUrl === 'https://cfusfmmlvifkfjymhexo.supabase.co' &&
  process.env.EXPO_PUBLIC_BANANA_PUSH_NOTIFICATIONS === 'true';

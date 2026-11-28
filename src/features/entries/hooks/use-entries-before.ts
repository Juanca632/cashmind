import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';

import { getEntriesBefore } from '@/features/entries/repository';
import type { Entry } from '@/features/entries/rules';
import { useFocusedData, type Loadable } from '@/shared/hooks/use-focused-data';

/** Every entry dated before `month` ('YYYY-MM'), reloaded when the screen gets focus or `refresh` changes. */
export function useEntriesBefore(month: string, refresh = 0): Loadable<Entry[]> {
  const db = useSQLiteContext();
  const load = useCallback(() => getEntriesBefore(db, month), [db, month]);
  return useFocusedData(`before:${month}:${refresh}`, load);
}

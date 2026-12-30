'use client';

import { createContext, useContext, useEffect } from 'react';
import { SWRConfig, preload } from 'swr';
import { createClient } from '@/lib/supabase/client';

interface AppUserContextValue {
  userId: string | null;
  displayName: string;
}

const AppUserContext = createContext<AppUserContextValue>({
  userId: null,
  displayName: 'Teman',
});

export function useAppUser() {
  return useContext(AppUserContext);
}

export async function supabaseFetcher(key: string) {
  const supabase = createClient();
  const [table, userId] = key.split(':');

  if (!userId) return [];

  if (table === 'projects') {
    const { data, error } = await supabase
      .from('projects')
      .select('*, tasks(*)')
      .eq('user_id', userId)
      .order('last_touched_date', { ascending: false });
    if (error) throw error;
    return data ?? [];
  }

  if (table === 'daily_tasks') {
    const { data, error } = await supabase
      .from('daily_tasks')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data ?? [];
  }

  if (table === 'tasks') {
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data ?? [];
  }

  if (table === 'focus_sessions') {
    const { data, error } = await supabase
      .from('focus_sessions')
      .select('*')
      .eq('user_id', userId)
      .order('session_date', { ascending: false });
    if (error) throw error;
    return data ?? [];
  }

  return [];
}

export function SWRProvider({
  userId,
  displayName = 'Teman',
  children,
}: {
  userId: string | null;
  displayName?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!userId) return;
    // Preload semua data utama di latar belakang begitu aplikasi terbuka
    preload(`projects:${userId}`, supabaseFetcher);
    preload(`daily_tasks:${userId}`, supabaseFetcher);
    preload(`tasks:${userId}`, supabaseFetcher);
    preload(`focus_sessions:${userId}`, supabaseFetcher);
  }, [userId]);

  return (
    <AppUserContext.Provider value={{ userId, displayName }}>
      <SWRConfig
        value={{
          fetcher: supabaseFetcher,
          revalidateOnFocus: false,
          revalidateOnReconnect: true,
          revalidateIfStale: false, // Data hanya refresh saat dipanggil mutate()
          dedupingInterval: 10_000,
        }}
      >
        {children}
      </SWRConfig>
    </AppUserContext.Provider>
  );
}
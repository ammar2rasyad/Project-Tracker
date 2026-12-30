'use client';

import { useEffect } from 'react';
import { SWRConfig, preload } from 'swr';
import { createClient } from '@/lib/supabase/client';

async function supabaseFetcher(key: string) {
  const supabase = createClient();
  const [table, userId] = key.split(':');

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

  return [];
}

export function SWRProvider({
  userId,
  children,
}: {
  userId: string | null;
  children: React.ReactNode;
}) {
  // Preload data tab lain di latar belakang begitu aplikasi terbuka
  useEffect(() => {
    if (!userId) return;
    const timer = setTimeout(() => {
      preload(`projects:${userId}`, supabaseFetcher);
      preload(`daily_tasks:${userId}`, supabaseFetcher);
      preload(`tasks:${userId}`, supabaseFetcher);
    }, 300);
    return () => clearTimeout(timer);
  }, [userId]);

  return (
    <SWRConfig
      value={{
        fetcher: supabaseFetcher,
        revalidateOnFocus: false,      // Jangan fetch ulang hanya karena ganti tab browser
        revalidateOnReconnect: true,
        dedupingInterval: 10_000,      // Cegah request ganda dalam 10 detik
      }}
    >
      {children}
    </SWRConfig>
  );
}
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { DailySpaceClient } from '@/components/daily/DailySpaceClient';
import type { DailyTask } from '@/types/database';

export default async function DailyPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data } = await supabase
    .from('daily_tasks')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true });

  return <DailySpaceClient initialTasks={(data as DailyTask[]) || []} userId={user.id} />;
}
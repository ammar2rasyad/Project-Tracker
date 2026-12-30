// import { redirect } from 'next/navigation';
// import { createClient } from '@/lib/supabase/server';
// import { DailySpaceClient } from '@/components/daily/DailySpaceClient';
// import type { DailyTask } from '@/types/database';
// import { getCachedUser } from '@/lib/supabase/get-user';

// export default async function DailyPage() {
//   const supabase = await createClient();
//   const user = await getCachedUser();

//   if (!user) redirect('/login');

//   const { data } = await supabase
//     .from('daily_tasks')
//     .select('*')
//     .eq('user_id', user.id)
//     .order('created_at', { ascending: true });

//   return <DailySpaceClient initialTasks={(data as DailyTask[]) || []} userId={user.id} />;
// }

import { DailySpaceClient } from '@/components/daily/DailySpaceClient';

export default function DailyPage() {
  return <DailySpaceClient />;
}

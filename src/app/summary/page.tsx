// import { redirect } from 'next/navigation';
// import { createClient } from '@/lib/supabase/server';
// import { DailySummaryClient } from '@/components/summary/DailySummaryClient';
// import type { DailyTask, FocusSession, Project, Task } from '@/types/database';
// import { getCachedUser } from '@/lib/supabase/get-user';

// export default async function SummaryPage() {
//   const supabase = await createClient();
//   const user = await getCachedUser();

//   if (!user) redirect('/login');

//   const [profRes, projRes, taskRes, sessRes, dailyRes] = await Promise.all([
//     supabase.from('profiles').select('display_name').eq('id', user.id).single(),
//     supabase.from('projects').select('*').eq('user_id', user.id),
//     supabase.from('tasks').select('*').eq('user_id', user.id),
//     supabase.from('focus_sessions').select('*').eq('user_id', user.id),
//     supabase.from('daily_tasks').select('*').eq('user_id', user.id),
//   ]);

//   return (
//     <DailySummaryClient
//       projects={(projRes.data as Project[]) || []}
//       tasks={(taskRes.data as Task[]) || []}
//       sessions={(sessRes.data as FocusSession[]) || []}
//       dailyTasks={(dailyRes.data as DailyTask[]) || []}
//       displayName={profRes.data?.display_name || 'Teman'}
//     />
//   );
// }

import { DailySummaryClient } from '@/components/summary/DailySummaryClient';

export default function SummaryPage() {
  return <DailySummaryClient />;
}

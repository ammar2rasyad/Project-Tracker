// import { redirect } from 'next/navigation';
// import { createClient } from '@/lib/supabase/server';
// import { FlowmodoroRoomClient } from '@/components/flowmodoro/FlowmodoroRoomClient';
// import type { Project, Task, TrackType } from '@/types/database';
// import { getCachedUser } from '@/lib/supabase/get-user';
// import { Suspense } from 'react';

// interface PageProps {
//   searchParams: Promise<{ project?: string; track?: string; task?: string }>;
// }

// export default async function FlowmodoroPage({ searchParams }: PageProps) {
//   const sp = await searchParams;
//   const supabase = await createClient();

//   const user = await getCachedUser();

//   if (!user) redirect('/login');

//   const [projRes, taskRes] = await Promise.all([
//     supabase
//       .from('projects')
//       .select('*')
//       .eq('user_id', user.id)
//       .order('last_touched_date', { ascending: false }),
//     supabase
//       .from('tasks')
//       .select('*')
//       .eq('user_id', user.id)
//       .order('created_at', { ascending: true }),
//   ]);

//   const validTrack: TrackType | undefined =
//     sp.track === 'logic' || sp.track === 'visual' || sp.track === 'verbal'
//       ? sp.track
//       : undefined;

//   return (
//     <FlowmodoroRoomClient
//       projects={(projRes.data as Project[]) || []}
//       tasks={(taskRes.data as Task[]) || []}
//       initialProjectId={sp.project}
//       initialTrack={validTrack}
//       initialTaskId={sp.task}
//     />
//   );
// }

import { Suspense } from 'react';
import { FlowmodoroRoomClient } from '@/components/flowmodoro/FlowmodoroRoomClient';

export default function FlowmodoroPage() {
  return (
    <Suspense fallback={null}>
      <FlowmodoroRoomClient />
    </Suspense>
  );
}

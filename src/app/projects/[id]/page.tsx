// import { notFound, redirect } from 'next/navigation';
// import { createClient } from '@/lib/supabase/server';
// import { ProjectDetailClient } from '@/components/projects/ProjectDetailClient';
// import type { FocusSession, Project, Task, TrackType } from '@/types/database';
// import { getCachedUser } from '@/lib/supabase/get-user';

// interface PageProps {
//   params: Promise<{ id: string }>;
//   searchParams: Promise<{ track?: string }>;
// }

// export default async function ProjectDetailPage({ params, searchParams }: PageProps) {
//   const { id } = await params;
//   const sp = await searchParams;
//   const supabase = await createClient();

//   const user = await getCachedUser();

//   if (!user) redirect('/login');

//   const [projRes, taskRes, sessRes] = await Promise.all([
//     supabase.from('projects').select('*').eq('id', id).eq('user_id', user.id).single(),
//     supabase
//       .from('tasks')
//       .select('*')
//       .eq('project_id', id)
//       .order('created_at', { ascending: true }),
//     supabase
//       .from('focus_sessions')
//       .select('*')
//       .eq('project_id', id)
//       .order('session_date', { ascending: false }),
//   ]);

//   if (!projRes.data) notFound();

//   const validTrack: TrackType =
//     sp.track === 'visual' || sp.track === 'verbal' ? sp.track : 'logic';

//   return (
//     <ProjectDetailClient
//       initialProject={projRes.data as Project}
//       initialTasks={(taskRes.data as Task[]) || []}
//       initialSessions={(sessRes.data as FocusSession[]) || []}
//       initialTrack={validTrack}
//       userId={user.id}
//     />
//   );
// }

import { Suspense } from 'react';
import { ProjectDetailClient } from '@/components/projects/ProjectDetailClient';

export default function ProjectDetailPage() {
  return (
    <Suspense fallback={null}>
      <ProjectDetailClient />
    </Suspense>
  );
}

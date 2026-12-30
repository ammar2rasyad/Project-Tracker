// import { redirect } from 'next/navigation';
// import { createClient } from '@/lib/supabase/server';
// import { ProjectsClient } from '@/components/projects/ProjectsClient';
// import type { Project } from '@/types/database';
// import { getCachedUser } from '@/lib/supabase/get-user';

// export default async function ProjectsPage() {
//   const supabase = await createClient();
//   const user = await getCachedUser();

//   if (!user) redirect('/login');

//   const { data: projects } = await supabase
//     .from('projects')
//     .select('*, tasks(*)')
//     .eq('user_id', user.id)
//     .order('created_at', { ascending: false });

//   return <ProjectsClient initialProjects={(projects as Project[]) || []} userId={user.id} />;
// }

import { ProjectsClient } from '@/components/projects/ProjectsClient';

export default function ProjectsPage() {
  return <ProjectsClient />;
}

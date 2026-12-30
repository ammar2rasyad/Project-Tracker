import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ProjectsClient } from '@/components/projects/ProjectsClient';
import type { Project } from '@/types/database';

export default async function ProjectsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: projects } = await supabase
    .from('projects')
    .select('*, tasks(*)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  return <ProjectsClient initialProjects={(projects as Project[]) || []} userId={user.id} />;
}
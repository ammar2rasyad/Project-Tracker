import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { IncubatorClient } from '@/components/incubator/IncubatorClient';
import type { IncubatorIdea, Project } from '@/types/database';
import { getCachedUser } from '@/lib/supabase/get-user';

export default async function IncubatorPage() {
  const supabase = await createClient();
 const user = await getCachedUser();

  if (!user) redirect('/login');

  const [ideasRes, projRes] = await Promise.all([
    supabase
      .from('incubator_ideas')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('projects')
      .select('*')
      .eq('user_id', user.id)
      .order('title', { ascending: true }),
  ]);

  return (
    <IncubatorClient
      initialIdeas={(ideasRes.data as IncubatorIdea[]) || []}
      projects={(projRes.data as Project[]) || []}
      userId={user.id}
    />
  );
}
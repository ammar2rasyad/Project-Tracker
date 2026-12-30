// import { redirect } from 'next/navigation';
// import { createClient } from '@/lib/supabase/server';
// import { FocusMenuClient } from '@/components/focus/FocusMenuClient';
// import type { Project } from '@/types/database';
// import { getCachedUser } from '@/lib/supabase/get-user';

// export default async function HomePage() {
//   const supabase = await createClient();
//   const user = await getCachedUser();

//   if (!user) redirect('/login');

//   const [profRes, projRes] = await Promise.all([
//     supabase.from('profiles').select('display_name').eq('id', user.id).single(),
//     supabase
//       .from('projects')
//       .select('*, tasks(*)')
//       .eq('user_id', user.id)
//       .order('last_touched_date', { ascending: false }),
//   ]);

//   return (
//     <FocusMenuClient
//       initialProjects={(projRes.data as Project[]) || []}
//       displayName={profRes.data?.display_name || 'Teman'}
//       userId={user.id}
//     />
//   );
// }

import { FocusMenuClient } from '@/components/focus/FocusMenuClient';

export default function HomePage() {
  return <FocusMenuClient />;
}

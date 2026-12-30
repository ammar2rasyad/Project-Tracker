import './globals.css';
import { createClient } from '@/lib/supabase/server';
import { AppNavbar } from '@/components/layout/AppNavbar';
import { FlowmodoroProvider } from '@/components/flowmodoro/FlowmodoroProvider';
import { SmartFloatingBar } from '@/components/flowmodoro/SmartFloatingBar';
import { LogOutRitualModal } from '@/components/flowmodoro/LogOutRitualModal';
import type { Metadata, Viewport } from 'next';
import { getCachedUser } from '@/lib/supabase/get-user';
import { SWRProvider } from '@/components/providers/SWRProvider';

export const viewport: Viewport = {
  themeColor: '#2563EB',
};

export const metadata: Metadata = {
  title: 'Focus Menu',
  description: 'Gentle project tracker & daily focus space',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Focus Menu',
  },
  icons: {
    apple: '/api/pwa-icon?size=180',
  },
};


export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const user = await getCachedUser();

  let displayName: string | null = null;
  if (user) {
    const { data } = await supabase
      .from('profiles')
      .select('display_name')
      .eq('id', user.id)
      .single();
    displayName = data?.display_name || null;
  }

  return (
    <html lang="id" suppressHydrationWarning>
      <body
        className="antialiased min-h-screen"
        style={{ backgroundColor: 'var(--bg-main)', color: 'var(--text-primary)' }}
      >
        <SWRProvider userId={user?.id ?? null} displayName={displayName ?? undefined}>
        <FlowmodoroProvider userId={user?.id ?? null}>
          <AppNavbar
            initialDisplayName={displayName}
            initialEmail={user?.email ?? null}
          />
          <main className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-32">
            {children}
          </main>
          <SmartFloatingBar />
          <LogOutRitualModal />
        </FlowmodoroProvider>
        </SWRProvider>
      </body>
    </html>
  );
}
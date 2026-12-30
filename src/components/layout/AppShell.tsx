'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Moon, Sun, Target } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { Profile } from '@/types/database';

interface AppShellProps {
  profile: Profile | null;
  activeProjectCount: number;
  incubatorCount: number;
  children: React.ReactNode;
}

export function AppShell({
  profile,
  activeProjectCount,
  incubatorCount,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const [theme, setTheme] = useState<'light' | 'dark'>(profile?.theme || 'light');
  const [appMode, setAppMode] = useState<'projects' | 'daily'>(
    pathname.startsWith('/daily') ? 'daily' : 'projects'
  );
  const [popoverOpen, setPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Sinkronkan atribut HTML untuk CSS variables
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    const mode = pathname.startsWith('/daily') ? 'daily' : appMode;
    document.documentElement.setAttribute('data-app', mode);
  }, [appMode, pathname]);

  // Tutup popover saat klik di luar
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Halaman login tidak menampilkan navbar
  if (pathname.startsWith('/login') || !profile) {
    return <>{children}</>;
  }

  async function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    await supabase.from('profiles').update({ theme: next }).eq('id', profile!.id);
  }

  function handleSwitchApp(mode: 'projects' | 'daily') {
    setAppMode(mode);
    document.documentElement.setAttribute('data-app', mode);
    if (mode === 'daily') {
      router.push('/daily');
    } else if (pathname.startsWith('/daily')) {
      router.push('/');
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setPopoverOpen(false);
    router.push('/login');
    router.refresh();
  }

  const isDaily = appMode === 'daily';
  const initials = (profile.display_name || profile.username || 'U').slice(0, 1).toUpperCase();

  const navLinkClass = (active: boolean) =>
    `px-3.5 py-2 rounded-full text-sm font-semibold inline-flex items-center gap-1.5 transition ${
      active ? 'shadow-sm' : 'opacity-70 hover:opacity-100'
    }`;

  return (
    <>
      {/* Open Topbar — di luar container agar lega & tidak terpotong */}
      <header className="w-full max-w-[1120px] mx-auto px-6 pt-5 pb-2 flex items-center justify-between gap-4 flex-wrap relative z-40">
        <div className="flex items-center gap-3.5 flex-wrap">
          <Link href={isDaily ? '/daily' : '/'} className="flex items-center gap-2.5 font-bold text-base tracking-tight">
            <span
              className="w-9 h-9 rounded-[11px] grid place-items-center"
              style={{
                backgroundColor: 'var(--accent-primary-soft)',
                color: 'var(--accent-primary)',
              }}
            >
              <Target className="w-4 h-4" />
            </span>
            <span>{isDaily ? 'Daily Space' : 'Focus Menu'}</span>
          </Link>

          <div
            className="inline-flex items-center gap-1 p-1 rounded-full"
            style={{ backgroundColor: 'var(--surface-pill)' }}
          >
            <button
              type="button"
              onClick={() => handleSwitchApp('projects')}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer"
              style={{
                backgroundColor: !isDaily ? 'var(--surface-card)' : 'transparent',
                color: !isDaily ? 'var(--text-primary)' : 'var(--text-muted)',
              }}
            >
              Proyek
            </button>
            <button
              type="button"
              onClick={() => handleSwitchApp('daily')}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer"
              style={{
                backgroundColor: isDaily ? 'var(--surface-card)' : 'transparent',
                color: isDaily ? 'var(--text-primary)' : 'var(--text-muted)',
              }}
            >
              Harian
            </button>
          </div>
        </div>

        <nav className="flex items-center gap-1.5 flex-wrap">
          {!isDaily ? (
            <>
              <Link
                href="/"
                className={navLinkClass(pathname === '/')}
                style={{
                  backgroundColor: pathname === '/' ? 'var(--surface-card)' : 'transparent',
                }}
              >
                Focus
              </Link>
              <Link
                href="/projects"
                className={navLinkClass(pathname.startsWith('/projects'))}
                style={{
                  backgroundColor: pathname.startsWith('/projects') ? 'var(--surface-card)' : 'transparent',
                }}
              >
                Proyek
                <span
                  className="text-[11px] px-2 py-0.5 rounded-full font-bold"
                  style={{
                    backgroundColor: pathname.startsWith('/projects')
                      ? 'var(--accent-primary-soft)'
                      : 'var(--surface-pill)',
                    color: pathname.startsWith('/projects')
                      ? 'var(--accent-primary)'
                      : 'var(--text-secondary)',
                  }}
                >
                  {activeProjectCount}
                </span>
              </Link>
              <Link
                href="/flowmodoro"
                className={navLinkClass(pathname.startsWith('/flowmodoro'))}
                style={{
                  backgroundColor: pathname.startsWith('/flowmodoro') ? 'var(--surface-card)' : 'transparent',
                }}
              >
                Flowmodoro
              </Link>
              <Link
                href="/incubator"
                className={navLinkClass(pathname.startsWith('/incubator'))}
                style={{
                  backgroundColor: pathname.startsWith('/incubator') ? 'var(--surface-card)' : 'transparent',
                }}
              >
                Incubator
                <span
                  className="text-[11px] px-2 py-0.5 rounded-full font-bold"
                  style={{ backgroundColor: 'var(--surface-pill)', color: 'var(--text-secondary)' }}
                >
                  {incubatorCount}
                </span>
              </Link>
            </>
          ) : (
            <Link
              href="/daily"
              className={navLinkClass(pathname.startsWith('/daily'))}
              style={{
                backgroundColor: pathname.startsWith('/daily') ? 'var(--surface-card)' : 'transparent',
              }}
            >
              Daftar Hari Ini
            </Link>
          )}

          <Link
            href="/summary"
            className={navLinkClass(pathname.startsWith('/summary'))}
            style={{
              backgroundColor: pathname.startsWith('/summary') ? 'var(--surface-card)' : 'transparent',
            }}
          >
            Rekap
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            title="Ganti Tema Terang / Gelap"
            className="w-9 h-9 rounded-full grid place-items-center transition hover:opacity-80 cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setPopoverOpen((v) => !v)}
              className="w-9 h-9 rounded-full text-white font-bold text-sm grid place-items-center cursor-pointer transition hover:scale-105"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              {initials}
            </button>

            {popoverOpen && (
              <div
                className="absolute right-0 mt-2.5 w-60 rounded-2xl p-3.5 flex flex-col gap-2.5 z-50 border"
                style={{
                  backgroundColor: 'var(--surface-card)',
                  borderColor: 'var(--border-subtle)',
                  boxShadow: '0 12px 32px -6px rgba(0,0,0,0.18)',
                }}
              >
                <div>
                  <div className="font-bold text-sm">{profile.display_name}</div>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    @{profile.username}
                  </div>
                </div>
                <div
                  className="text-xs px-2.5 py-1.5 rounded-xl flex items-center gap-2"
                  style={{ backgroundColor: 'var(--surface-secondary)', color: 'var(--text-secondary)' }}
                >
                  <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: 'var(--accent-verbal)' }} />
                  Tersinkronisasi ke Cloud
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full py-2 rounded-full text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--surface-pill)' }}
                >
                  Keluar / Ganti Akun
                </button>
              </div>
            )}
          </div>
        </nav>
      </header>

      <main className="w-full max-w-[940px] mx-auto px-5 pt-4 pb-32">{children}</main>
    </>
  );
}
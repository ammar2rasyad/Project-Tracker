'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LogOut, Moon, Sun } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface AppNavbarProps {
  initialDisplayName: string | null;
  initialEmail: string | null;
}

const PROJECT_LINKS = [
  { href: '/', label: 'Focus' },
  { href: '/projects', label: 'Proyek' },
  { href: '/flowmodoro', label: 'Flowmodoro' },
  { href: '/incubator', label: 'Incubator' },
  { href: '/summary', label: 'Rekap' },
];

const DAILY_LINKS = [
  { href: '/daily', label: 'Hari Ini' },
  { href: '/summary', label: 'Rekap' },
];

export function AppNavbar({ initialDisplayName, initialEmail }: AppNavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const [mounted, setMounted] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [menuOpen, setMenuOpen] = useState(false);
  const [displayName, setDisplayName] = useState(initialDisplayName || '');
  const [email, setEmail] = useState(initialEmail || '');
  const menuRef = useRef<HTMLDivElement>(null);

  const isDaily = pathname.startsWith('/daily');
  const navLinks = isDaily ? DAILY_LINKS : PROJECT_LINKS;

  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem('focus_menu_theme');
    const initialTheme =
      saved === 'dark' || saved === 'light'
        ? saved
        : document.documentElement.getAttribute('data-theme') === 'dark'
        ? 'dark'
        : 'light';
    setTheme(initialTheme);
    document.documentElement.setAttribute('data-theme', initialTheme);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-space', isDaily ? 'daily' : 'projects');
  }, [isDaily]);

  useEffect(() => {
    setDisplayName(initialDisplayName || '');
    setEmail(initialEmail || '');
  }, [initialDisplayName, initialEmail]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (pathname.startsWith('/login')) return null;

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('focus_menu_theme', next);
  }

  async function handleLogout() {
    setMenuOpen(false);
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  const labelName = displayName || email.split('@')[0] || 'Teman';
  const initial = labelName.charAt(0).toUpperCase();

  return (
    <header
      className="sticky top-0 z-40 w-full backdrop-blur-sm border-b"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-main) 88%, transparent)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4 flex-wrap">
        {/* Kiri: Brand + App Switcher (Proyek | Harian) */}
        <div className="flex items-center gap-3">
          <Link href={isDaily ? '/daily' : '/'} className="font-bold text-sm tracking-tight flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full inline-block"
              style={{
                backgroundColor: isDaily ? 'var(--accent-verbal)' : 'var(--accent-primary)',
              }}
            />
            {isDaily ? 'Daily Space' : 'Focus Menu'}
          </Link>

          <div
            className="inline-flex items-center p-0.5 rounded-full text-xs font-semibold"
            style={{ backgroundColor: 'var(--surface-pill)' }}
          >
            <Link
              href="/"
              className="px-3 py-1 rounded-full transition"
              style={{
                backgroundColor: !isDaily ? 'var(--surface-card)' : 'transparent',
                color: !isDaily ? 'var(--text-primary)' : 'var(--text-muted)',
              }}
            >
              Proyek
            </Link>
            <Link
              href="/daily"
              className="px-3 py-1 rounded-full transition"
              style={{
                backgroundColor: isDaily ? 'var(--accent-verbal)' : 'transparent',
                color: isDaily ? '#ffffff' : 'var(--text-muted)',
              }}
            >
              Harian
            </Link>
          </div>
        </div>

        {/* Kanan: Menu Terbuka (tanpa box pembungkus) + Tema + Akun */}
        <div className="flex items-center gap-4 flex-wrap">
          <nav className="flex items-center gap-4">
            {navLinks.map((item) => {
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="text-sm font-semibold transition pb-0.5 border-b-2"
                  style={{
                    color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                    borderColor: active
                      ? isDaily
                        ? 'var(--accent-verbal)'
                        : 'var(--accent-primary)'
                      : 'transparent',
                  }}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Ganti tema"
              className="w-8 h-8 rounded-full grid place-items-center cursor-pointer"
              style={{ backgroundColor: 'var(--surface-pill)', color: 'var(--text-secondary)' }}
            >
              {mounted && theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Menu akun"
                className="w-8 h-8 rounded-full text-xs font-bold grid place-items-center cursor-pointer text-white"
                style={{
                  backgroundColor: isDaily ? 'var(--accent-verbal)' : 'var(--accent-primary)',
                }}
              >
                {initial}
              </button>

              {menuOpen && (
                <div
                  className="absolute right-0 mt-2 w-52 rounded-2xl p-3 z-50 flex flex-col gap-2"
                  style={{
                    backgroundColor: 'var(--surface-card)',
                    boxShadow: 'var(--shadow-card)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div className="px-1">
                    <div className="text-sm font-bold truncate">{labelName}</div>
                    {email && (
                      <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                        {email}
                      </div>
                    )}
                  </div>
                  <Link
  href="/settings"
  onClick={() => setMenuOpen(false)}
  className="w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2"
  style={{
    backgroundColor: 'var(--surface-secondary)',
    color: 'var(--text-primary)',
  }}
>
  Pengaturan &amp; Notifikasi
</Link>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--surface-secondary)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <LogOut className="w-3.5 h-3.5" /> Keluar / Ganti Akun
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
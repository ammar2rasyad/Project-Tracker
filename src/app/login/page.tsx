'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Target } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'register') {
        const cleanUser = username.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '');
        if (cleanUser.length < 2) {
          throw new Error('Username minimal 2 karakter (huruf/angka).');
        }

        const { error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              username: cleanUser,
              display_name: displayName.trim() || cleanUser,
            },
          },
        });
        if (signUpErr) throw signUpErr;
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
      }

      router.push('/');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat autentikasi.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-5">
      <div
        className="w-full max-w-[420px] rounded-[20px] p-7 flex flex-col gap-5"
        style={{
          backgroundColor: 'var(--surface-card)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="text-center">
          <div
            className="w-11 h-11 rounded-[14px] mx-auto mb-3 flex items-center justify-center"
            style={{
              backgroundColor: 'var(--accent-primary-soft)',
              color: 'var(--accent-primary)',
            }}
          >
            <Target className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">Focus Menu</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            Progres proyek & Daily Space tersimpan terpisah per akun.
          </p>
        </div>

        <div
          className="grid grid-cols-2 gap-1 p-1 rounded-full"
          style={{ backgroundColor: 'var(--surface-pill)' }}
        >
          <button
            type="button"
            onClick={() => { setMode('login'); setError(''); }}
            className="py-2 rounded-full text-sm font-semibold transition cursor-pointer"
            style={{
              backgroundColor: mode === 'login' ? 'var(--surface-card)' : 'transparent',
              color: mode === 'login' ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setError(''); }}
            className="py-2 rounded-full text-sm font-semibold transition cursor-pointer"
            style={{
              backgroundColor: mode === 'register' ? 'var(--surface-card)' : 'transparent',
              color: mode === 'register' ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            Daftar Akun
          </button>
        </div>

        {error && (
          <div
            className="px-3.5 py-2.5 rounded-xl text-sm font-medium"
            style={{ backgroundColor: 'var(--urgency-bg)', color: 'var(--urgency-text)' }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="misal: rizki atau nadia"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none"
                  style={{ backgroundColor: 'var(--surface-secondary)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  Nama Panggilan
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Nama yang tampil di layar"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none"
                  style={{ backgroundColor: 'var(--surface-secondary)' }}
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none"
              style={{ backgroundColor: 'var(--surface-secondary)' }}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Kata Sandi
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none"
              style={{ backgroundColor: 'var(--surface-secondary)' }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-full text-sm font-semibold text-white mt-2 transition hover:opacity-90 disabled:opacity-50 cursor-pointer"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            {loading
              ? 'Memproses...'
              : mode === 'register'
              ? 'Buat Akun & Mulai'
              : 'Masuk ke Ruang Fokus'}
          </button>
        </form>
      </div>
    </main>
  );
}
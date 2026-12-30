import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { PushNotificationPanel } from '@/components/settings/PushNotificationPanel';
import { getCachedUser } from '@/lib/supabase/get-user';

export default async function SettingsPage() {
  const supabase = await createClient();
 const user = await getCachedUser();

  if (!user) redirect('/login');

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Pengaturan &amp; PWA</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
          Pasang Focus Menu ke layar utama dan aktifkan notifikasi di perangkatmu.
        </p>
      </div>

      <PushNotificationPanel />

      <div
        className="rounded-[20px] p-6 flex flex-col gap-2.5 text-sm"
        style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
      >
        <h2 className="font-bold text-base">Cara Install di HP</h2>
        <p style={{ color: 'var(--text-secondary)' }}>
          <strong>Android (Chrome/Edge):</strong> buka link Vercel → menu ⋮ →{' '}
          <em>Install app</em> / <em>Add to Home screen</em>.
        </p>
        <p style={{ color: 'var(--text-secondary)' }}>
          <strong>iOS (Safari):</strong> buka link Vercel → ikon Share →{' '}
          <em>Add to Home Screen</em>.
        </p>
        <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
          Catatan: pengingat otomatis terjadwal (mis. deadline H-3 atau Daily Anchors pagi)
          bisa ditambah nanti lewat Cron (Vercel Cron / Supabase Cron) yang memanggil API push
          dengan header rahasia.
        </p>
      </div>
    </div>
  );
}
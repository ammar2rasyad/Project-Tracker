'use client';

import { useState } from 'react';
import useSWR from 'swr';
import { Check, Plus, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getTodayYMD, type DailyTask } from '@/types/database';

import { useAppUser } from '@/components/providers/SWRProvider';

export function DailySpaceClient() {
  const supabase = createClient();
  const today = getTodayYMD();
  const { userId } = useAppUser();

  const { data: tasks = [], isLoading, mutate } = useSWR<DailyTask[]>(
    userId ? `daily_tasks:${userId}` : null
  );

  const [title, setTitle] = useState('');
  const [isRoutine, setIsRoutine] = useState(false);

  if (!userId || (isLoading && tasks.length === 0)) {
    return (
      <div className="space-y-4 animate-pulse max-w-2xl mx-auto py-2">
        <div className="h-8 w-44 rounded-xl" style={{ backgroundColor: 'var(--surface-secondary)' }} />
        <div className="h-28 w-full rounded-2xl" style={{ backgroundColor: 'var(--surface-secondary)' }} />
        <div className="h-40 w-full rounded-2xl" style={{ backgroundColor: 'var(--surface-secondary)' }} />
      </div>
    );
  }

  const routines = tasks.filter((t) => t.is_routine);
  const oneOffs = tasks.filter((t) => !t.is_routine);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    const { data, error } = await supabase
      .from('daily_tasks')
      .insert({
        user_id: userId,
        title: title.trim(),
        is_routine: isRoutine,
        done_dates: [],
      })
      .select()
      .single();

    if (!error && data) {
      await mutate((prev = []) => [...prev, data as DailyTask], {
        revalidate: false,
      });
      setTitle('');
    }
  }

  async function handleToggle(task: DailyTask) {
    const dates = task.done_dates || [];
    const isDoneToday = dates.includes(today);
    const nextDates = isDoneToday ? dates.filter((d) => d !== today) : [...dates, today];

    // Update cache & UI seketika
    await mutate(
      (prev = []) =>
        prev.map((t) => (t.id === task.id ? { ...t, done_dates: nextDates } : t)),
      { revalidate: false }
    );

    const { error } = await supabase
      .from('daily_tasks')
      .update({ done_dates: nextDates })
      .eq('id', task.id);

    // Jika gagal simpan ke database, sinkronkan ulang dari server
    if (error) await mutate();
  }

  async function handleDelete(id: string) {
    // Hapus dari cache & UI seketika
    await mutate((prev = []) => prev.filter((t) => t.id !== id), {
      revalidate: false,
    });

    const { error } = await supabase.from('daily_tasks').delete().eq('id', id);
    if (error) await mutate();
  }

  const renderItem = (t: DailyTask) => {
    const done = (t.done_dates || []).includes(today);
    return (
      <div
        key={t.id}
        className={`rounded-2xl p-3.5 flex items-center justify-between gap-3 transition ${
          done ? 'opacity-60' : ''
        }`}
        style={{ backgroundColor: 'var(--surface-secondary)' }}
      >
        <button
          type="button"
          onClick={() => handleToggle(t)}
          className="flex items-center gap-3 flex-1 text-left cursor-pointer"
        >
          <span
            className="w-5 h-5 rounded-md border-2 grid place-items-center shrink-0"
            style={{
              borderColor: done ? 'var(--accent-verbal)' : 'var(--text-muted)',
              backgroundColor: done ? 'var(--accent-verbal)' : 'transparent',
              color: '#fff',
            }}
          >
            {done && <Check className="w-3.5 h-3.5" />}
          </span>
          <span className={`text-sm font-semibold ${done ? 'line-through' : ''}`}>
            {t.title}
          </span>
        </button>
        <button
          type="button"
          onClick={() => handleDelete(t.id)}
          className="p-1.5 rounded-full cursor-pointer"
          style={{ color: 'var(--text-muted)' }}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-5 max-w-2xl mx-auto">
      <div>
        <span
          className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full"
          style={{ backgroundColor: 'var(--accent-verbal-soft)', color: 'var(--accent-verbal)' }}
        >
          Daily Space · {today}
        </span>
        <h1 className="text-2xl font-bold tracking-tight mt-2">Tugas Harian</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
          Ruang tenang terpisah dari proyek. Cukup pilih 3–5 hal penting hari ini.
        </p>
      </div>

      {/* Composer */}
      <form
        onSubmit={handleAdd}
        className="rounded-[20px] p-4 flex flex-col gap-3"
        style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex gap-2">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tambah tugas harian atau rutinitas..."
            className="flex-1 px-4 py-2.5 rounded-xl text-sm outline-none"
            style={{ backgroundColor: 'var(--surface-secondary)' }}
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-full text-sm font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
            style={{ backgroundColor: 'var(--accent-verbal)' }}
          >
            <Plus className="w-4 h-4" /> Tambah
          </button>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer w-fit">
          <input
            type="checkbox"
            checked={isRoutine}
            onChange={(e) => setIsRoutine(e.target.checked)}
          />
          Jadikan Rutin Harian (reset otomatis tiap hari)
        </label>
      </form>

      {/* Daily Anchors (Rutin) */}
      <div
        className="rounded-[20px] p-5 flex flex-col gap-2.5"
        style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
      >
        <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
          Daily Anchors (Rutin Harian)
        </h2>
        {routines.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Belum ada rutinitas harian.
          </p>
        ) : (
          routines.map(renderItem)
        )}
      </div>

      {/* Sekali Jalan */}
      <div
        className="rounded-[20px] p-5 flex flex-col gap-2.5"
        style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Daftar Hari Ini (Sekali Jalan)
          </h2>
          {oneOffs.filter((t) => !(t.done_dates || []).includes(today)).length > 5 && (
            <span className="text-[11px] font-semibold" style={{ color: 'var(--urgency-text)' }}>
              Tips: jaga ≤ 5 item agar tidak overwhelm
            </span>
          )}
        </div>
        {oneOffs.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Belum ada tugas sekali jalan.
          </p>
        ) : (
          oneOffs.map(renderItem)
        )}
      </div>
    </div>
  );
}
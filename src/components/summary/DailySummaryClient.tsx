'use client';

import { useState } from 'react';
import useSWR from 'swr';
import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import {
  formatMinutes,
  offsetYMD,
  type DailyTask,
  type FocusSession,
  type Project,
  type Task,
} from '@/types/database';
import { useAppUser } from '@/components/providers/SWRProvider';

export function DailySummaryClient() {
  const { userId, displayName } = useAppUser();
  const [selectedDate, setSelectedDate] = useState(offsetYMD(0));

  const { data: projects = [], isLoading: loadProj } = useSWR<Project[]>(
    userId ? `projects:${userId}` : null
  );
  const { data: tasks = [], isLoading: loadTasks } = useSWR<Task[]>(
    userId ? `tasks:${userId}` : null
  );
  const { data: sessions = [], isLoading: loadSess } = useSWR<FocusSession[]>(
    userId ? `focus_sessions:${userId}` : null
  );
  const { data: dailyTasks = [], isLoading: loadDaily } = useSWR<DailyTask[]>(
    userId ? `daily_tasks:${userId}` : null
  );

  const isInitialLoading =
    !userId ||
    ((loadProj || loadTasks || loadSess || loadDaily) &&
      projects.length === 0 &&
      tasks.length === 0 &&
      sessions.length === 0 &&
      dailyTasks.length === 0);

  if (isInitialLoading) {
    return (
      <div className="space-y-4 animate-pulse py-2">
        <div className="h-8 w-48 rounded-xl" style={{ backgroundColor: 'var(--surface-secondary)' }} />
        <div className="h-16 w-full rounded-2xl" style={{ backgroundColor: 'var(--surface-secondary)' }} />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="h-24 rounded-2xl" style={{ backgroundColor: 'var(--surface-secondary)' }} />
          <div className="h-24 rounded-2xl" style={{ backgroundColor: 'var(--surface-secondary)' }} />
          <div className="h-24 rounded-2xl" style={{ backgroundColor: 'var(--surface-secondary)' }} />
        </div>
      </div>
    );
  }

  const daySessions = sessions.filter((s) => s.session_date === selectedDate);
  const totalMins = daySessions.reduce((a, b) => a + (b.minutes || 0), 0);
  const doneProjectTasks = tasks.filter((t) => t.done && t.completed_date === selectedDate);
  const doneDailyTasks = dailyTasks.filter((t) => (t.done_dates || []).includes(selectedDate));

  function shiftDate(delta: number) {
    const d = new Date(`${selectedDate}T00:00:00`);
    d.setDate(d.getDate() + delta);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    setSelectedDate(`${y}-${m}-${day}`);
  }

  function downloadStory916() {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background Warm Paper
    ctx.fillStyle = '#F7F5F0';
    ctx.fillRect(0, 0, 1080, 1920);

    // Header
    ctx.fillStyle = '#1E1E24';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText('Daily Focus Recap', 90, 180);

    ctx.fillStyle = '#6B7280';
    ctx.font = '32px sans-serif';
    ctx.fillText(`${displayName} · ${selectedDate}`, 90, 240);

    // Stats Card
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(90, 310, 900, 220, 36);
    ctx.fill();

    ctx.fillStyle = '#2563EB';
    ctx.font = 'bold 72px monospace';
    ctx.fillText(formatMinutes(totalMins), 140, 425);
    ctx.fillStyle = '#6B7280';
    ctx.font = '28px sans-serif';
    ctx.fillText('Total Waktu Fokus', 140, 475);

    ctx.fillStyle = '#10B981';
    ctx.font = 'bold 72px monospace';
    ctx.fillText(String(doneProjectTasks.length + doneDailyTasks.length), 600, 425);
    ctx.fillStyle = '#6B7280';
    ctx.font = '28px sans-serif';
    ctx.fillText('Tugas Selesai', 600, 475);

    // Completed List
    ctx.fillStyle = '#1E1E24';
    ctx.font = 'bold 36px sans-serif';
    ctx.fillText('Yang Diselesaikan Hari Ini:', 90, 640);

    const allItems = [
      ...doneProjectTasks.map((t) => {
        const p = projects.find((pr) => pr.id === t.project_id);
        return `✓ [${p?.title || 'Proyek'}] ${t.title}`;
      }),
      ...doneDailyTasks.map((t) => `✓ [Harian] ${t.title}`),
    ];

    ctx.font = '30px sans-serif';
    ctx.fillStyle = '#374151';
    let y = 710;
    (allItems.length ? allItems : ['Tetap bergerak perlahan hari ini.']).slice(0, 14).forEach((line) => {
      const clipped = line.length > 52 ? `${line.slice(0, 52)}...` : line;
      ctx.fillText(clipped, 90, y);
      y += 64;
    });

    // Footer
    ctx.fillStyle = '#9CA3AF';
    ctx.font = '26px sans-serif';
    ctx.fillText('Focus Menu · Gentle Productivity', 90, 1810);

    const link = document.createElement('a');
    link.download = `focus-recap-${selectedDate}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Rekap Harian</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            Gabungan progres semua proyek dan Daily Space pada tanggal pilihanmu.
          </p>
        </div>

        <button
          type="button"
          onClick={downloadStory916}
          className="px-4 py-2.5 rounded-full text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          <Download className="w-4 h-4" /> Bagikan Story (9:16)
        </button>
      </div>

      {/* Navigasi Tanggal */}
      <div
        className="rounded-[20px] p-4 flex items-center justify-between gap-3"
        style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
      >
        <button
          type="button"
          onClick={() => shiftDate(-1)}
          className="p-2 rounded-full cursor-pointer"
          style={{ backgroundColor: 'var(--surface-secondary)' }}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="text-sm font-bold font-mono-num bg-transparent outline-none cursor-pointer"
        />
        <button
          type="button"
          onClick={() => shiftDate(1)}
          className="p-2 rounded-full cursor-pointer"
          style={{ backgroundColor: 'var(--surface-secondary)' }}
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Ringkasan Angka */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { label: 'Total Waktu Fokus', val: formatMinutes(totalMins) },
          { label: 'Task Proyek Selesai', val: String(doneProjectTasks.length) },
          { label: 'Daily Space Selesai', val: String(doneDailyTasks.length) },
        ].map((st) => (
          <div
            key={st.label}
            className="rounded-[20px] p-5"
            style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
          >
            <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              {st.label}
            </div>
            <div className="text-2xl font-bold font-mono-num mt-1">{st.val}</div>
          </div>
        ))}
      </div>

      {/* Daftar Selesai */}
      <div
        className="rounded-[20px] p-6 flex flex-col gap-3"
        style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
      >
        <h2 className="font-bold text-base">Pekerjaan Selesai ({selectedDate})</h2>
        {doneProjectTasks.length === 0 && doneDailyTasks.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Belum ada tugas yang ditandai selesai pada tanggal ini.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {doneProjectTasks.map((t) => {
              const p = projects.find((pr) => pr.id === t.project_id);
              return (
                <div
                  key={t.id}
                  className="rounded-xl p-3 text-sm flex items-center justify-between gap-2"
                  style={{ backgroundColor: 'var(--surface-secondary)' }}
                >
                  <span className="font-semibold">{t.title}</span>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {p?.title || 'Proyek'}
                  </span>
                </div>
              );
            })}
            {doneDailyTasks.map((t) => (
              <div
                key={t.id}
                className="rounded-xl p-3 text-sm flex items-center justify-between gap-2"
                style={{ backgroundColor: 'var(--accent-verbal-soft)' }}
              >
                <span className="font-semibold">{t.title}</span>
                <span className="text-xs font-semibold" style={{ color: 'var(--accent-verbal)' }}>
                  Daily Space
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
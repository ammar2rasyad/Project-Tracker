'use client';

import { useState } from 'react';
import { formatMinutes } from '@/types/database';
import { formatHMS, useFlowmodoro } from './FlowmodoroProvider';

export function LogOutRitualModal() {
  const fm = useFlowmodoro();
  const [note, setNote] = useState('');
  const [nextBreadcrumb, setNextBreadcrumb] = useState('');
  const [markTaskDone, setMarkTaskDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  if (!fm.logoutOpen) return null;

  const minutesPreview = Math.max(1, Math.round(fm.elapsedSec / 60));
  const breakPreview = Math.max(1, Math.round(minutesPreview / 5));

    async function submit(startBreakAfter: boolean) {
    setSaving(true);
    setErrMsg('');
    const err = await fm.saveSession({
      note,
      nextBreadcrumb,
      markTaskDone,
      startBreakAfter,
    });
    setSaving(false);
    if (err) {
      setErrMsg(err);
      return;
    }
    setNote('');
    setNextBreadcrumb('');
    setMarkTaskDone(false);
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        className="w-full max-w-[460px] rounded-[20px] p-6 flex flex-col gap-4"
        style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
      >
        <div>
          <h2 className="text-lg font-bold">Park & Simpan Sesi</h2>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            Durasi tercatat:{' '}
            <strong className="font-mono-num">{formatHMS(fm.elapsedSec)}</strong> (disimpan sebagai{' '}
            <strong>{formatMinutes(minutesPreview)}</strong>)
            {fm.projectTitle ? ` · ${fm.projectTitle} (${fm.track})` : ''}
          </p>
        </div>

        {errMsg && (
          <div
            className="text-xs font-semibold px-3.5 py-2.5 rounded-xl"
            style={{ backgroundColor: 'var(--urgency-bg)', color: 'var(--urgency-text)' }}
          >
            {errMsg}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
            Apa yang barusan dikerjakan? (Opsional)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Misal: Merapikan query halaman proyek"
            className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none"
            style={{ backgroundColor: 'var(--surface-secondary)' }}
          />
        </div>

        {fm.projectId && (
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Breadcrumb langkah 5 menit berikutnya (Opsional)
            </label>
            <input
              type="text"
              value={nextBreadcrumb}
              onChange={(e) => setNextBreadcrumb(e.target.value)}
              placeholder="Misal: Cek responsivitas tombol edit di HP"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none"
              style={{ backgroundColor: 'var(--surface-secondary)' }}
            />
          </div>
        )}

        {fm.taskId && (
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer w-fit">
            <input
              type="checkbox"
              checked={markTaskDone}
              onChange={(e) => setMarkTaskDone(e.target.checked)}
            />
            Tandai task &quot;{fm.taskTitle}&quot; sebagai selesai
          </label>
        )}

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={() => submit(true)}
            className="w-full py-2.5 rounded-full text-sm font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            {saving ? 'Menyimpan...' : `Simpan & Istirahat Proporsional (~${breakPreview}m)`}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => submit(false)}
            className="w-full py-2.5 rounded-full text-sm font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--surface-pill)' }}
          >
            Simpan & Selesai
          </button>
        </div>

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => {
              if (confirm('Buang sesi ini tanpa menyimpan waktu?')) fm.discardSession();
            }}
            className="text-xs font-semibold cursor-pointer"
            style={{ color: 'var(--urgency-text)' }}
          >
            Buang Sesi
          </button>
          <button
            type="button"
            onClick={fm.closeLogout}
            className="text-xs font-semibold cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            Kembali ke Timer
          </button>
        </div>
      </div>
    </div>
  );
}
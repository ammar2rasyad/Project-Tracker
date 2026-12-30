'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChevronUp,
  Maximize2,
  Pause,
  PictureInPicture2,
  Play,
  Plus,
  Send,
  Square,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { TrackType } from '@/types/database';
import { formatHMS, useFlowmodoro } from './FlowmodoroProvider';
import { PitterpatStage } from './PitterpatStage';

interface SimpleProject {
  id: string;
  title: string;
}

export function SmartFloatingBar() {
  const pathname = usePathname();
  const fm = useFlowmodoro();
  const supabase = createClient();

  const isHiddenRoute = pathname.startsWith('/login') || pathname.startsWith('/daily');
  const canShowTimer = fm.status !== 'idle' && !pathname.startsWith('/flowmodoro');
  const canShowIdea = !pathname.startsWith('/incubator') && Boolean(fm.userId);

  const [mode, setMode] = useState<'timer' | 'idea'>('idea');
  const [projects, setProjects] = useState<SimpleProject[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedProjId, setSelectedProjId] = useState('');
  const [selectedTrack, setSelectedTrack] = useState<TrackType>('logic');
  const [ideaText, setIdeaText] = useState('');
  const [savingIdea, setSavingIdea] = useState(false);

  const touchStartYRef = useRef<number | null>(null);

  // Otomatis pilih bar timer saat timer mulai aktif
  useEffect(() => {
    if (canShowTimer) setMode('timer');
    else setMode('idea');
  }, [canShowTimer]);

  // Ambil daftar proyek untuk pemilih ide cepat
  useEffect(() => {
    if (!fm.userId || isHiddenRoute) return;
    supabase
      .from('projects')
      .select('id, title')
      .eq('user_id', fm.userId)
      .order('title', { ascending: true })
      .then(({ data }) => {
        if (data) setProjects(data as SimpleProject[]);
      });
  }, [fm.userId, isHiddenRoute, pickerOpen, supabase]);

  if (isHiddenRoute || (!canShowTimer && !canShowIdea)) return null;

  const activeBar: 'timer' | 'idea' =
    canShowTimer && canShowIdea ? mode : canShowTimer ? 'timer' : 'idea';

  function toggleBar() {
    if (!canShowTimer || !canShowIdea) return;
    setPickerOpen(false);
    setMode((m) => (m === 'timer' ? 'idea' : 'timer'));
  }

  function onTouchStart(e: React.TouchEvent) {
    touchStartYRef.current = e.touches[0].clientY;
  }

  function onTouchEnd(e: React.TouchEvent) {
    if (touchStartYRef.current === null || !canShowTimer || !canShowIdea) return;
    const deltaY = touchStartYRef.current - e.changedTouches[0].clientY;
    if (Math.abs(deltaY) >= 24) toggleBar();
    touchStartYRef.current = null;
  }

  async function handleAddIdea(e: React.FormEvent) {
    e.preventDefault();
    if (!ideaText.trim() || !fm.userId) return;
    setSavingIdea(true);

    const { error } = await supabase.from('incubator_ideas').insert({
      user_id: fm.userId,
      project_id: selectedProjId || null,
      track: selectedTrack,
      text: ideaText.trim(),
    });

    setSavingIdea(false);
    if (error) {
      fm.showToast(`Gagal menyimpan ide: ${error.message}`);
      return;
    }

    setIdeaText('');
    setPickerOpen(false);
    fm.showToast('Ide diparkir ke Incubator!');
  }

  const chosenProjTitle =
    projects.find((p) => p.id === selectedProjId)?.title || 'Umum';

  return (
    <div
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-xl flex flex-col items-center gap-1.5"
    >
      {/* Indikator Ganti Bar (Swipe Atas/Bawah atau Klik) */}
      {canShowTimer && canShowIdea && (
        <button
          type="button"
          onClick={toggleBar}
          className="px-3 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          style={{
            backgroundColor: 'var(--surface-card)',
            color: 'var(--text-muted)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <ChevronUp className="w-3 h-3" />
          {activeBar === 'timer' ? 'Geser / klik ke Ide Cepat' : 'Geser / klik ke Flowmodoro'}
          <span className="flex items-center gap-1 ml-0.5">
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{
                backgroundColor:
                  activeBar === 'timer' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              }}
            />
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{
                backgroundColor:
                  activeBar === 'idea' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              }}
            />
          </span>
        </button>
      )}

      {/* Popover pemilih proyek untuk tombol + di Quick Capture */}
      {activeBar === 'idea' && pickerOpen && (
        <div
          className="w-full rounded-2xl p-3.5 flex flex-col gap-2.5"
          style={{
            backgroundColor: 'var(--surface-card)',
            boxShadow: 'var(--shadow-card)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Pilih Proyek & Track untuk Ide
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={selectedProjId}
              onChange={(e) => setSelectedProjId(e.target.value)}
              className="px-3 py-2 rounded-xl text-xs font-semibold outline-none"
              style={{ backgroundColor: 'var(--surface-secondary)' }}
            >
              <option value="">Tanpa Proyek (Umum)</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <select
              value={selectedTrack}
              onChange={(e) => setSelectedTrack(e.target.value as TrackType)}
              className="px-3 py-2 rounded-xl text-xs font-semibold outline-none"
              style={{ backgroundColor: 'var(--surface-secondary)' }}
            >
              <option value="logic">Track: Logic</option>
              <option value="visual">Track: Visual</option>
              <option value="verbal">Track: Verbal</option>
            </select>
          </div>
        </div>
      )}

      {activeBar === 'timer' ? (
        <div
          className="w-full rounded-full px-3.5 py-2.5 flex items-center justify-between gap-2.5"
          style={{
            backgroundColor: 'var(--surface-card)',
            boxShadow: 'var(--shadow-card)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <PitterpatStage compact />
            <div className="min-w-0">
              <div className="text-sm font-bold font-mono-num leading-none">
                {fm.status === 'break'
                  ? formatHMS(fm.breakRemainingSec)
                  : formatHMS(fm.elapsedSec)}
              </div>
              <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {fm.status === 'break'
                  ? 'Istirahat'
                  : `${fm.projectTitle || 'Fokus Bebas'} · ${fm.track}`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {fm.status !== 'break' && (
              <>
                <button
                  type="button"
                  onClick={fm.togglePlayPause}
                  aria-label={fm.status === 'running' ? 'Jeda' : 'Lanjut'}
                  className="w-8 h-8 rounded-full grid place-items-center text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                >
                  {fm.status === 'running' ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={fm.openLogout}
                  aria-label="Park & Simpan"
                  className="w-8 h-8 rounded-full grid place-items-center cursor-pointer"
                  style={{ backgroundColor: 'var(--surface-pill)' }}
                >
                  <Square className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={fm.togglePiP}
              aria-label="Picture in Picture"
              className="w-8 h-8 rounded-full grid place-items-center cursor-pointer"
              style={{
                backgroundColor: fm.pipActive
                  ? 'var(--accent-logic-soft)'
                  : 'var(--surface-pill)',
                color: fm.pipActive ? 'var(--accent-logic)' : 'var(--text-secondary)',
              }}
            >
              <PictureInPicture2 className="w-3.5 h-3.5" />
            </button>

            <Link
              href="/flowmodoro"
              aria-label="Perbesar Flowmodoro"
              className="w-8 h-8 rounded-full grid place-items-center"
              style={{ backgroundColor: 'var(--surface-pill)', color: 'var(--text-secondary)' }}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleAddIdea}
          className="w-full rounded-full px-2.5 py-2 flex items-center gap-2"
          style={{
            backgroundColor: 'var(--surface-card)',
            boxShadow: 'var(--shadow-card)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            title={`Tujuan: ${chosenProjTitle} (${selectedTrack})`}
            aria-label="Pilih proyek tujuan ide"
            className="w-8 h-8 rounded-full grid place-items-center shrink-0 cursor-pointer"
            style={{
              backgroundColor: pickerOpen ? 'var(--text-primary)' : 'var(--surface-pill)',
              color: pickerOpen ? 'var(--bg-main)' : 'var(--text-primary)',
            }}
          >
            <Plus className="w-4 h-4" />
          </button>

          <input
            type="text"
            value={ideaText}
            onChange={(e) => setIdeaText(e.target.value)}
            placeholder={`Parkir ide ke ${chosenProjTitle}...`}
            className="flex-1 text-sm bg-transparent outline-none min-w-0"
          />

          <button
            type="submit"
            disabled={savingIdea || !ideaText.trim()}
            aria-label="Simpan ide"
            className="w-8 h-8 rounded-full grid place-items-center shrink-0 text-white cursor-pointer disabled:opacity-40"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      )}
    </div>
  );
}

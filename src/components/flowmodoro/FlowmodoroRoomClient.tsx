'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import useSWR from 'swr';
import {
  Coffee,
  Pause,
  PictureInPicture2,
  Play,
  Square,
  Volume2,
} from 'lucide-react';
import type { Project, Task, TrackType } from '@/types/database';
import { useAppUser } from '@/components/providers/SWRProvider';
import {
  formatHMS,
  useFlowmodoro,
  type SoundType,
} from './FlowmodoroProvider';
import { PitterpatStage } from './PitterpatStage';

export function FlowmodoroRoomClient() {
  const fm = useFlowmodoro();
  const searchParams = useSearchParams();
  const { userId } = useAppUser();

  const initialProjectId = searchParams.get('project') || undefined;
  const rawTrack = searchParams.get('track');
  const initialTrack: TrackType | undefined =
    rawTrack === 'logic' || rawTrack === 'visual' || rawTrack === 'verbal'
      ? rawTrack
      : undefined;
  const initialTaskId = searchParams.get('task') || undefined;

  const { data: projects = [] } = useSWR<Project[]>(
    userId ? `projects:${userId}` : null
  );
  const { data: tasks = [] } = useSWR<Task[]>(
    userId ? `tasks:${userId}` : null
  );

  const [appliedInit, setAppliedInit] = useState(false);

  // Set target dari query URL hanya saat timer idle & daftar proyek sudah siap
  useEffect(() => {
    if (appliedInit) return;
    if (!initialProjectId || fm.status !== 'idle') {
      setAppliedInit(true);
      return;
    }
    if (projects.length === 0) return;

    const proj = projects.find((p) => p.id === initialProjectId);
    setAppliedInit(true);
    if (!proj) return;

    const tr = initialTrack || 'logic';
    const task = tasks.find((t) => t.id === initialTaskId);

    fm.setTarget({
      projectId: proj.id,
      projectTitle: proj.title,
      taskId: task?.id || '',
      taskTitle: task?.title || '',
      track: tr,
    });
  }, [appliedInit, fm, initialProjectId, initialTrack, initialTaskId, projects, tasks]);

  const activeTasksForProj = tasks.filter(
    (t) => !t.done && t.project_id === fm.projectId && t.track === fm.track
  );

  const proportionalBreakSec = Math.max(10, Math.round(fm.elapsedSec / 5));

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Flowmodoro Room</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            Kerja mengalir tanpa batas kaku — istirahat proporsional 1/5 dari durasi fokus.
          </p>
        </div>

        <button
          type="button"
          onClick={fm.togglePiP}
          className="px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          style={{
            backgroundColor: fm.pipActive ? 'var(--accent-logic-soft)' : 'var(--surface-pill)',
            color: fm.pipActive ? 'var(--accent-logic)' : 'var(--text-primary)',
          }}
        >
          <PictureInPicture2 className="w-4 h-4" />
          {fm.pipActive ? 'Tutup PiP' : 'Mode Picture-in-Picture'}
        </button>
      </div>

      {fm.pipError && (
        <div
          className="rounded-2xl px-4 py-3 text-xs font-semibold"
          style={{ backgroundColor: 'var(--urgency-bg)', color: 'var(--urgency-text)' }}
        >
          {fm.pipError}
        </div>
      )}

      {fm.nudgeShown && fm.status === 'running' && (
        <div
          className="rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 flex-wrap text-xs font-semibold"
          style={{ backgroundColor: 'var(--urgency-bg)', color: 'var(--urgency-text)' }}
        >
          <span>Sudah 25+ menit fokus. Cek postur duduk & minum air sejenak?</span>
          <button
            type="button"
            onClick={fm.dismissNudge}
            className="px-3 py-1 rounded-full cursor-pointer"
            style={{ backgroundColor: 'var(--text-primary)', color: 'var(--bg-main)' }}
          >
            Oke, lanjut
          </button>
        </div>
      )}

      {/* Kartu Utama Timer + Slot Pitterpat WASM */}
      <div
        className="rounded-[24px] p-6 sm:p-8 flex flex-col items-center gap-6"
        style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
      >
        <PitterpatStage />

        {/* Pemilih Pet & Coat Dinamis */}
        <div className="w-full flex flex-col items-center gap-3">
          {fm.availableAnimals.length > 0 && (
            <div className="flex items-center gap-2">
              <label
                htmlFor="pet-select"
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                Pet
              </label>
              <select
                id="pet-select"
                value={fm.animal}
                onChange={(e) => fm.setAnimal(e.target.value)}
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold outline-none cursor-pointer"
                style={{
                  backgroundColor: 'var(--surface-pill)',
                  color: 'var(--text-primary)',
                }}
              >
                {fm.availableAnimals.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {fm.availableCoats.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap justify-center">
              <span
                className="text-[11px] font-bold uppercase tracking-wider mr-1"
                style={{ color: 'var(--text-muted)' }}
              >
                Coat
              </span>
              {fm.availableCoats.map((c) => (
                <button
                  key={`${fm.animal}-${c.index}`}
                  type="button"
                  onClick={() => fm.setCoatIndex(c.index)}
                  className="px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                  style={{
                    backgroundColor:
                      fm.coatIndex === c.index ? 'var(--text-primary)' : 'var(--surface-pill)',
                    color:
                      fm.coatIndex === c.index ? 'var(--bg-main)' : 'var(--text-secondary)',
                  }}
                >
                  {c.swatch && (
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/15"
                      style={{ background: c.swatch }}
                    />
                  )}
                  {c.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Display Timer */}
        <div className="text-center">
          <div
            className="text-xs font-bold uppercase tracking-widest"
            style={{
              color:
                fm.status === 'running'
                  ? 'var(--accent-primary)'
                  : fm.status === 'break'
                  ? 'var(--accent-verbal)'
                  : 'var(--text-muted)',
            }}
          >
            {fm.status === 'running'
              ? 'Sedang Fokus'
              : fm.status === 'paused'
              ? 'Dijeda'
              : fm.status === 'break'
              ? 'Istirahat Proporsional'
              : 'Siap Mulai'}
          </div>
          <div className="text-6xl sm:text-7xl font-bold font-mono-num tracking-tight mt-2">
            {fm.status === 'break' ? formatHMS(fm.breakRemainingSec) : formatHMS(fm.elapsedSec)}
          </div>
          {fm.status !== 'break' && fm.elapsedSec > 0 && (
            <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
              Hak istirahat proporsional (1/5):{' '}
              <strong className="font-mono-num">{formatHMS(proportionalBreakSec)}</strong>
            </p>
          )}
        </div>

        {/* Tombol Kontrol */}
        <div className="flex items-center justify-center gap-2.5 flex-wrap">
          {fm.status === 'idle' && (
            <button
              type="button"
              onClick={fm.start}
              className="px-6 py-3 rounded-full text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <Play className="w-4 h-4 fill-current" /> Mulai Fokus
            </button>
          )}

          {fm.status === 'running' && (
            <>
              <button
                type="button"
                onClick={fm.pause}
                className="px-5 py-2.5 rounded-full text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Pause className="w-4 h-4" /> Jeda
              </button>
              <button
                type="button"
                onClick={fm.openLogout}
                className="px-5 py-2.5 rounded-full text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                style={{ backgroundColor: 'var(--surface-pill)' }}
              >
                <Square className="w-4 h-4" /> Park & Simpan
              </button>
            </>
          )}

          {fm.status === 'paused' && (
            <>
              <button
                type="button"
                onClick={fm.resume}
                className="px-5 py-2.5 rounded-full text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Play className="w-4 h-4 fill-current" /> Lanjut
              </button>
              <button
                type="button"
                onClick={fm.openLogout}
                className="px-5 py-2.5 rounded-full text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                style={{ backgroundColor: 'var(--surface-pill)' }}
              >
                <Square className="w-4 h-4" /> Park & Simpan
              </button>
              <button
                type="button"
                onClick={fm.startBreak}
                className="px-4 py-2.5 rounded-full text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-verbal-soft)',
                  color: 'var(--accent-verbal)',
                }}
              >
                <Coffee className="w-4 h-4" /> Istirahat Dulu
              </button>
            </>
          )}

          {fm.status === 'break' && (
            <button
              type="button"
              onClick={fm.start}
              className="px-6 py-2.5 rounded-full text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <Play className="w-4 h-4 fill-current" /> Mulai Sesi Baru
            </button>
          )}
        </div>
      </div>

      {/* Pilihan Target Proyek / Track / Task */}
      <div
        className="rounded-[20px] p-5 flex flex-col gap-3"
        style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
      >
        <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
          Target Sesi
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={fm.projectId}
            onChange={(e) => {
              const p = projects.find((pr) => pr.id === e.target.value);
              fm.setTarget({
                projectId: p?.id || '',
                projectTitle: p?.title || '',
                taskId: '',
                taskTitle: '',
                track: fm.track,
              });
            }}
            className="px-3.5 py-2.5 rounded-xl text-sm outline-none"
            style={{ backgroundColor: 'var(--surface-secondary)' }}
          >
            <option value="">Fokus Bebas (Tanpa Proyek)</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>

          <select
            value={fm.track}
            onChange={(e) => {
              const nextTrack = e.target.value as TrackType;
              fm.setTarget({
                projectId: fm.projectId,
                projectTitle: fm.projectTitle,
                taskId: '',
                taskTitle: '',
                track: nextTrack,
              });
            }}
            className="px-3.5 py-2.5 rounded-xl text-sm outline-none"
            style={{ backgroundColor: 'var(--surface-secondary)' }}
          >
            <option value="logic">Track: Logic</option>
            <option value="visual">Track: Visual</option>
            <option value="verbal">Track: Verbal</option>
          </select>
        </div>

        {fm.projectId && (
          <select
            value={fm.taskId}
            onChange={(e) => {
              const t = activeTasksForProj.find((tk) => tk.id === e.target.value);
              fm.setTarget({
                projectId: fm.projectId,
                projectTitle: fm.projectTitle,
                taskId: t?.id || '',
                taskTitle: t?.title || '',
                track: fm.track,
              });
            }}
            className="px-3.5 py-2.5 rounded-xl text-sm outline-none"
            style={{ backgroundColor: 'var(--surface-secondary)' }}
          >
            <option value="">Bebas tanpa task spesifik</option>
            {activeTasksForProj.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title} ({t.energy})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Suara Fokus (Web Audio API) */}
      <div
        className="rounded-[20px] p-5 flex flex-col gap-3"
        style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            <Volume2 className="w-4 h-4" /> Focus Sound
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={fm.volume}
            onChange={(e) => fm.setVolume(parseFloat(e.target.value))}
            className="w-32 accent-blue-600 cursor-pointer"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {(
            [
              { id: 'off', label: 'Mati' },
              { id: 'brown', label: 'Brown Noise' },
              { id: 'rain', label: 'Soft Rain' },
              { id: 'drone', label: 'Warm Drone' },
            ] as { id: SoundType; label: string }[]
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => fm.setSoundType(s.id)}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor:
                  fm.soundType === s.id ? 'var(--text-primary)' : 'var(--surface-pill)',
                color: fm.soundType === s.id ? 'var(--bg-main)' : 'var(--text-secondary)',
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

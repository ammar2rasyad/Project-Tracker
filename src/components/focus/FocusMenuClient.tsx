'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import { Play, Plus } from 'lucide-react';
import {
  daysBetween,
  getProjectProgress,
  offsetYMD,
  type EnergyType,
  type Project,
  type Task,
  type TrackType,
} from '@/types/database';
import { ProjectModal } from '@/components/projects/ProjectModal';

import { useAppUser } from '@/components/providers/SWRProvider';

const TRACK_LABELS: Record<TrackType, string> = {
  logic: 'Logic',
  visual: 'Visual',
  verbal: 'Verbal',
};

const TRACK_COLORS: Record<TrackType, string> = {
  logic: 'var(--accent-logic)',
  visual: 'var(--accent-visual)',
  verbal: 'var(--accent-verbal)',
};

export function FocusMenuClient() {
  const router = useRouter();
  const { userId, displayName } = useAppUser();

  const { data: projects = [], isLoading, mutate } = useSWR<Project[]>(
    userId ? `projects:${userId}` : null
  );

  const [filterTrack, setFilterTrack] = useState<'all' | TrackType>('all');
  const [filterEnergy, setFilterEnergy] = useState<'all' | EnergyType>('all');
  const [deadlineOverride, setDeadlineOverride] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const today = offsetYMD(0);
  const activeProjects = projects.filter((p) => p.status === 'Active');

  const getDeadlineLeft = (p: Project) =>
    p.deadline_date ? daysBetween(today, p.deadline_date) : null;

  const urgentProjects = activeProjects.filter((p) => {
    const dl = getDeadlineLeft(p);
    return dl !== null && dl <= 5;
  });

  const pool = deadlineOverride && urgentProjects.length ? urgentProjects : activeProjects;

  const picks: { project: Project; track: TrackType; task: Task | null }[] = [];

  pool.forEach((proj) => {
    const tasks = proj.tasks || [];
    const tracksToTry: TrackType[] =
      filterTrack === 'all' ? ['logic', 'visual', 'verbal'] : [filterTrack];

    let matchedTrack: TrackType | null = null;
    let matchedTask: Task | null = null;

    for (const tr of tracksToTry) {
      const openTasks = tasks.filter(
        (t) => !t.done && t.track === tr && (filterEnergy === 'all' || t.energy === filterEnergy)
      );
      if (openTasks.length) {
        matchedTrack = tr;
        matchedTask = openTasks[0];
        break;
      }
    }

    if (!matchedTrack && filterEnergy === 'all') {
      matchedTrack = tracksToTry[0];
    }

    if (matchedTrack) {
      picks.push({ project: proj, track: matchedTrack, task: matchedTask });
    }
  });

  picks.sort((a, b) => {
    const dlA = getDeadlineLeft(a.project);
    const dlB = getDeadlineLeft(b.project);
    const uA = dlA !== null && dlA <= 5 ? dlA : 999;
    const uB = dlB !== null && dlB <= 5 ? dlB : 999;
    if (uA !== uB) return uA - uB;
    return (b.project.last_touched_date || '').localeCompare(a.project.last_touched_date || '');
  });

    if (!userId || (isLoading && projects.length === 0)) {
    return (
      <div className="space-y-4 animate-pulse py-2">
        <div className="h-8 w-64 rounded-xl" style={{ backgroundColor: 'var(--surface-secondary)' }} />
        <div className="h-28 w-full rounded-2xl" style={{ backgroundColor: 'var(--surface-secondary)' }} />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-56 rounded-2xl" style={{ backgroundColor: 'var(--surface-secondary)' }} />
          <div className="h-56 rounded-2xl" style={{ backgroundColor: 'var(--surface-secondary)' }} />
          <div className="h-56 rounded-2xl" style={{ backgroundColor: 'var(--surface-secondary)' }} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Halo {displayName}, mau kerjakan apa?
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            Pilih suasana hati & energi — fokus pada 1 langkah fisik terkecil.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="px-4 py-2 rounded-full text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          style={{ backgroundColor: 'var(--surface-pill)' }}
        >
          <Plus className="w-4 h-4" /> Proyek Baru
        </button>
      </div>

      {urgentProjects.length > 0 && (
        <div
          className="rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 flex-wrap text-sm font-semibold"
          style={{ backgroundColor: 'var(--urgency-bg)', color: 'var(--urgency-text)' }}
        >
          <span>{urgentProjects.length} proyek aktif mendekati tenggat waktu (≤ 5 hari).</span>
          <button
            type="button"
            onClick={() => setDeadlineOverride((v) => !v)}
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--text-primary)', color: 'var(--bg-main)' }}
          >
            {deadlineOverride ? 'Matikan Mode Tenggat' : 'Aktifkan Mode Fokus Tenggat'}
          </button>
        </div>
      )}

      {/* Mood & Energy Filter */}
      <div
        className="rounded-[20px] p-5 flex flex-col gap-3"
        style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex items-center gap-2.5 flex-wrap">
          <span
            className="text-xs font-bold uppercase tracking-wider w-16"
            style={{ color: 'var(--text-muted)' }}
          >
            Mood
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {(['all', 'logic', 'visual', 'verbal'] as const).map((tr) => (
              <button
                key={tr}
                type="button"
                onClick={() => setFilterTrack(tr)}
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                style={{
                  backgroundColor:
                    filterTrack === tr ? 'var(--text-primary)' : 'var(--surface-pill)',
                  color: filterTrack === tr ? 'var(--bg-main)' : 'var(--text-secondary)',
                }}
              >
                {tr !== 'all' && (
                  <span
                    className="w-2 h-2 rounded-full inline-block"
                    style={{ backgroundColor: TRACK_COLORS[tr] }}
                  />
                )}
                {tr === 'all' ? 'Bebas' : TRACK_LABELS[tr]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <span
            className="text-xs font-bold uppercase tracking-wider w-16"
            style={{ color: 'var(--text-muted)' }}
          >
            Energi
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {(['all', 'Deep', 'Light', 'Prep', 'Quick Win'] as const).map((en) => (
              <button
                key={en}
                type="button"
                onClick={() => setFilterEnergy(en)}
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition"
                style={{
                  backgroundColor:
                    filterEnergy === en ? 'var(--text-primary)' : 'var(--surface-pill)',
                  color: filterEnergy === en ? 'var(--bg-main)' : 'var(--text-secondary)',
                }}
              >
                {en === 'all' ? 'Semua' : en}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Focus Deck (Maksimal 3 Kartu) */}
      {picks.length === 0 ? (
        <div
          className="rounded-[20px] p-10 text-center flex flex-col items-center gap-3"
          style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
        >
          <p className="font-bold">Belum ada proyek yang cocok dengan filter ini</p>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Coba ubah filter ke &quot;Semua&quot; atau buat proyek aktif pertamamu.
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="px-5 py-2.5 rounded-full text-sm font-semibold text-white cursor-pointer mt-1"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            + Buat Proyek Pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {picks.slice(0, 3).map(({ project, track, task }) => {
            const prog = getProjectProgress(project.tasks);
            const daysStale = project.last_touched_date
              ? daysBetween(project.last_touched_date, today)
              : 0;
            const isStale = daysStale >= 10;
            const dl = getDeadlineLeft(project);
            const isUrgent = dl !== null && dl <= 5;
            const bc = project.breadcrumbs?.[track] || {
              text: 'Tentukan langkah 5 menit pertama',
              path: '',
            };

            const focusUrl = `/flowmodoro?project=${project.id}&track=${track}${
              task ? `&task=${task.id}` : ''
            }`;

            return (
              <article
                key={project.id}
                onClick={() => router.push(`/projects/${project.id}?track=${track}`)}
                className={`rounded-[20px] p-5 flex flex-col gap-4 cursor-pointer transition hover:-translate-y-0.5 border ${
                  isStale ? 'opacity-70 hover:opacity-100' : ''
                }`}
                style={{
                  backgroundColor: 'var(--surface-card)',
                  boxShadow: 'var(--shadow-card)',
                  borderColor: isUrgent ? 'rgba(245, 158, 11, 0.5)' : 'transparent',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-bold text-base leading-snug">{project.title}</h2>
                    <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                      {dl !== null && (
                        <span
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: isUrgent
                              ? 'var(--urgency-bg)'
                              : 'var(--surface-secondary)',
                            color: isUrgent ? 'var(--urgency-text)' : 'var(--text-muted)',
                          }}
                        >
                          {dl < 0 ? `Lewat ${Math.abs(dl)}h` : `H-${dl}`}
                        </span>
                      )}
                      {isStale && (
                        <span
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: 'var(--surface-secondary)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          {daysStale}h lalu
                        </span>
                      )}
                      {task && (
                        <span
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: 'var(--surface-secondary)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {task.energy}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-xs font-bold font-mono-num" style={{ color: 'var(--text-muted)' }}>
                    {prog.overall}%
                  </span>
                </div>

                {/* 3 Mini Progress Bars */}
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { label: 'Logic', val: prog.logic, color: 'var(--accent-logic)' },
                      { label: 'Visual', val: prog.visual, color: 'var(--accent-visual)' },
                      { label: 'Verbal', val: prog.verbal, color: 'var(--accent-verbal)' },
                    ] as const
                  ).map((bar) => (
                    <div key={bar.label} className="flex flex-col gap-1">
                      <div
                        className="flex justify-between text-[11px] font-semibold"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <span>{bar.label}</span>
                        <span className="font-mono-num">{bar.val}%</span>
                      </div>
                      <div
                        className="h-1.5 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--surface-secondary)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${bar.val}%`, backgroundColor: bar.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Next Tiny Step Breadcrumb */}
                <div
                  className="rounded-2xl p-3.5 flex flex-col gap-1.5"
                  style={{ backgroundColor: 'var(--surface-secondary)' }}
                >
                  <div
                    className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <span
                      className="w-2 h-2 rounded-full inline-block"
                      style={{ backgroundColor: TRACK_COLORS[track] }}
                    />
                    Next Step ({TRACK_LABELS[track]})
                  </div>
                  <div className="text-sm font-semibold leading-snug">
                    {task ? task.title : bc.text}
                  </div>
                  {bc.path && (
                    <div
                      className="text-[11px] font-mono-num px-2 py-0.5 rounded-md truncate w-fit max-w-full"
                      style={{
                        backgroundColor: 'var(--surface-card)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {bc.path}
                    </div>
                  )}
                </div>

                <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Klik kartu → Cockpit
                  </span>
                  <Link
                    href={focusUrl}
                    onClick={(e) => e.stopPropagation()}
                    className="px-3.5 py-2 rounded-full text-xs font-semibold text-white inline-flex items-center gap-1.5"
                    style={{ backgroundColor: 'var(--accent-primary)' }}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Start Focus
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <ProjectModal
          project={null}
          userId={userId}
          onClose={() => setModalOpen(false)}
          onSaved={async () => {
            setModalOpen(false);
            await mutate();
            // router.refresh();
          }}
        />
      )}
    </div>
  );
}
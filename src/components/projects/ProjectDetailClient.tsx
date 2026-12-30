'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import useSWR, { mutate } from 'swr';
import { ArrowLeft, Check, Copy, Play } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useAppUser } from '@/components/providers/SWRProvider';
import {
  formatMinutes,
  getProjectProgress,
  getTodayYMD,
  offsetYMD,
  slugify,
  type EnergyType,
  type FocusSession,
  type Project,
  type ProjectStatus,
  type Task,
  type TrackType,
} from '@/types/database';
import { ProjectModal } from './ProjectModal';
import { TaskEditModal } from './TaskEditModal';

const ROADMAP_PHASES = ['Konsep & Skema', 'Core MVP', 'Polish & Konten', 'Rilis'];

export function ProjectDetailClient() {
  const supabase = createClient();
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { userId } = useAppUser();

  const id = params.id;
  const rawTrack = searchParams.get('track');
  const initialTrack: TrackType =
    rawTrack === 'visual' || rawTrack === 'verbal' ? rawTrack : 'logic';

  const { data: projects = [], isLoading: loadProj } = useSWR<Project[]>(
    userId ? `projects:${userId}` : null
  );
  const { data: allTasks = [], isLoading: loadTasks } = useSWR<Task[]>(
    userId ? `tasks:${userId}` : null
  );
  const { data: allSessions = [] } = useSWR<FocusSession[]>(
    userId ? `focus_sessions:${userId}` : null
  );

  const project = projects.find((p) => p.id === id) ?? null;
  const tasks =
    loadTasks && allTasks.length === 0
      ? project?.tasks || []
      : allTasks.filter((t) => t.project_id === id);
  const sessions = allSessions.filter((s) => s.project_id === id);

  const [activeTab, setActiveTab] = useState<'execution' | 'analytics'>('execution');
  const [activeTrack, setActiveTrack] = useState<TrackType>(initialTrack);
  const [chartMode, setChartMode] = useState<'daily' | 'weekly'>('daily');
  const [hmHover, setHmHover] = useState('Arahkan kursor ke kotak untuk lihat detail');
  const [copiedMsg, setCopiedMsg] = useState('');

  // Form tambah task
  const [newTitle, setNewTitle] = useState('');
  const [newSubArea, setNewSubArea] = useState('');
  const [newEnergy, setNewEnergy] = useState<EnergyType>('Light');

  // Modals
  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  useEffect(() => {
    setActiveTrack(initialTrack);
  }, [id, initialTrack]);

  if (!userId || (loadProj && !project)) {
    return (
      <div className="space-y-4 animate-pulse py-2">
        <div className="h-9 w-32 rounded-full" style={{ backgroundColor: 'var(--surface-secondary)' }} />
        <div className="h-36 w-full rounded-[20px]" style={{ backgroundColor: 'var(--surface-secondary)' }} />
        <div className="h-64 w-full rounded-[20px]" style={{ backgroundColor: 'var(--surface-secondary)' }} />
      </div>
    );
  }

  if (!project) {
    return (
      <div
        className="rounded-[20px] p-10 text-center flex flex-col items-center gap-3"
        style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
      >
        <p className="font-bold">Proyek tidak ditemukan</p>
        <Link
          href="/projects"
          className="px-4 py-2 rounded-full text-sm font-semibold"
          style={{ backgroundColor: 'var(--surface-pill)' }}
        >
          Kembali ke Daftar Proyek
        </Link>
      </div>
    );
  }

  const prog = getProjectProgress(tasks);
  const ringCirc = 2 * Math.PI * 48;
  const ringOffset = ringCirc * (1 - prog.overall / 100);

  async function refreshAll() {
    if (!userId) return;
    await Promise.all([
      mutate(`projects:${userId}`),
      mutate(`tasks:${userId}`),
    ]);
  }

  function copyWithToast(text: string, label: string) {
    navigator.clipboard.writeText(text);
    setCopiedMsg(label);
    setTimeout(() => setCopiedMsg(''), 2200);
  }

  async function handleStatusChange(newStatus: ProjectStatus) {
    if (!project || !userId) return;
    const today = getTodayYMD();

    await mutate<Project[]>(
      `projects:${userId}`,
      (prev = []) =>
        prev.map((p) =>
          p.id === project.id ? { ...p, status: newStatus, last_touched_date: today } : p
        ),
      { revalidate: false }
    );

    const { error } = await supabase
      .from('projects')
      .update({ status: newStatus, last_touched_date: today })
      .eq('id', project.id);

    if (error) {
      await mutate(`projects:${userId}`);
    }
  }

  async function handlePhaseChange(phaseIdx: number) {
    if (!project || !userId) return;
    const today = getTodayYMD();

    await mutate<Project[]>(
      `projects:${userId}`,
      (prev = []) =>
        prev.map((p) =>
          p.id === project.id ? { ...p, roadmap_phase: phaseIdx, last_touched_date: today } : p
        ),
      { revalidate: false }
    );

    const { error } = await supabase
      .from('projects')
      .update({ roadmap_phase: phaseIdx, last_touched_date: today })
      .eq('id', project.id);

    if (error) {
      await mutate(`projects:${userId}`);
    }
  }

  async function handleToggleTask(task: Task) {
    if (!project || !userId) return;
    const nextDone = !task.done;
    const completedDate = nextDone ? getTodayYMD() : null;
    const today = getTodayYMD();

    // Update cache tasks & projects (karena projects memuat tasks(*)) seketika
    await Promise.all([
      mutate<Task[]>(
        `tasks:${userId}`,
        (prev = []) =>
          prev.map((t) =>
            t.id === task.id ? { ...t, done: nextDone, completed_date: completedDate } : t
          ),
        { revalidate: false }
      ),
      mutate<Project[]>(
        `projects:${userId}`,
        (prev = []) =>
          prev.map((p) =>
            p.id === project.id
              ? {
                  ...p,
                  last_touched_date: today,
                  tasks: (p.tasks || []).map((t) =>
                    t.id === task.id
                      ? { ...t, done: nextDone, completed_date: completedDate }
                      : t
                  ),
                }
              : p
          ),
        { revalidate: false }
      ),
    ]);

    const [taskRes, projRes] = await Promise.all([
      supabase
        .from('tasks')
        .update({ done: nextDone, completed_date: completedDate })
        .eq('id', task.id),
      supabase
        .from('projects')
        .update({ last_touched_date: today })
        .eq('id', project.id),
    ]);

    if (taskRes.error || projRes.error) {
      await Promise.all([
        mutate(`tasks:${userId}`),
        mutate(`projects:${userId}`),
      ]);
    }
  }

  async function handleBreakDownTask(task: Task) {
    if (!project || !userId) return;
    const base = task.title.replace(/^(Langkah \d+.*:\s*)/i, '');
    await supabase.from('tasks').insert([
      {
        user_id: userId,
        project_id: project.id,
        title: `Langkah 1 (5m): Siapkan konteks untuk "${base}"`,
        track: task.track,
        sub_area: task.sub_area || 'Umum',
        energy: 'Quick Win',
      },
      {
        user_id: userId,
        project_id: project.id,
        title: `Langkah 2 (20m): Eksekusi inti "${base}"`,
        track: task.track,
        sub_area: task.sub_area || 'Umum',
        energy: task.energy,
      },
    ]);
    await refreshAll();
  }

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!project || !userId || !newTitle.trim()) return;
    await supabase.from('tasks').insert({
      user_id: userId,
      project_id: project.id,
      title: newTitle.trim(),
      track: activeTrack,
      sub_area: newSubArea.trim() || 'Umum',
      energy: newEnergy,
    });
    await supabase
      .from('projects')
      .update({ last_touched_date: getTodayYMD() })
      .eq('id', project.id);
    setNewTitle('');
    setNewSubArea('');
    await refreshAll();
  }

  // Group task per sub-area pada track aktif
  const trackTasks = tasks.filter((t) => t.track === activeTrack);
  const subAreas: Record<string, Task[]> = {};
  trackTasks.forEach((t) => {
    const key = t.sub_area || 'Umum';
    if (!subAreas[key]) subAreas[key] = [];
    subAreas[key].push(t);
  });

  const activeBc = project.breadcrumbs?.[activeTrack] || {
    text: 'Belum ada breadcrumb untuk track ini.',
    path: '',
  };

  // Hitung Heatmap 12 Minggu & Rekap Waktu (otomatis ikut live dari SWR)
  const hmMap: Record<string, number> = {};
  sessions.forEach((s) => {
    hmMap[s.session_date] = (hmMap[s.session_date] || 0) + (s.minutes || 0);
  });
  const totalMins = sessions.reduce((a, b) => a + (b.minutes || 0), 0);
  const todayYmd = offsetYMD(0);
  const todayMins = hmMap[todayYmd] || 0;
  const weekStart = offsetYMD(-6);
  const weekMins = sessions
    .filter((s) => s.session_date >= weekStart)
    .reduce((a, b) => a + (b.minutes || 0), 0);

  const heatmapCells = [];
  for (let i = 83; i >= 0; i--) {
    const ymd = offsetYMD(-i);
    const m = hmMap[ymd] || 0;
    const lvl = m === 0 ? 0 : m < 20 ? 1 : m < 45 ? 2 : m < 90 ? 3 : 4;
    heatmapCells.push({ ymd, m, lvl });
  }

  const chartBars: { label: string; mins: number; isToday: boolean }[] = [];
  if (chartMode === 'daily') {
    for (let i = 6; i >= 0; i--) {
      const ymd = offsetYMD(-i);
      const d = new Date(`${ymd}T00:00:00`);
      chartBars.push({
        label: d.toLocaleDateString('id-ID', { weekday: 'short' }),
        mins: hmMap[ymd] || 0,
        isToday: i === 0,
      });
    }
  } else {
    for (let w = 3; w >= 0; w--) {
      let sum = 0;
      for (let d = 0; d < 7; d++) sum += hmMap[offsetYMD(-(w * 7 + d))] || 0;
      chartBars.push({ label: w === 0 ? 'Minggu Ini' : `M-${w}`, mins: sum, isToday: w === 0 });
    }
  }
  const maxBar = Math.max(30, ...chartBars.map((b) => b.mins));

  const taskTimeList = [...tasks]
    .filter((t) => (t.minutes || 0) > 0)
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, 6);
  const maxTaskMin = Math.max(15, ...taskTimeList.map((t) => t.minutes || 0));

  const openTrackTask = trackTasks.find((t) => !t.done);
  const trackColorVar =
    activeTrack === 'logic'
      ? 'var(--accent-logic)'
      : activeTrack === 'visual'
      ? 'var(--accent-visual)'
      : 'var(--accent-verbal)';

  return (
    <div className="flex flex-col gap-5">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link
          href="/projects"
          className="px-4 py-2 rounded-full text-sm font-semibold inline-flex items-center gap-1.5"
          style={{ backgroundColor: 'var(--surface-pill)' }}
        >
          <ArrowLeft className="w-4 h-4" /> Kembali
        </Link>

        <div className="flex items-center gap-2">
          {copiedMsg && (
            <span
              className="text-xs font-semibold px-3 py-1.5 rounded-full"
              style={{ backgroundColor: 'var(--accent-verbal-soft)', color: 'var(--accent-verbal)' }}
            >
              {copiedMsg}
            </span>
          )}
          <button
            type="button"
            onClick={() => setEditProjectOpen(true)}
            className="px-4 py-2 rounded-full text-sm font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--surface-pill)' }}
          >
            Edit Detail Proyek
          </button>
        </div>
      </div>

      {/* Header + Quick Launch Dock */}
      <div
        className="rounded-[20px] p-6 flex flex-col gap-4"
        style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-bold tracking-tight">{project.title}</h1>
              <select
                value={project.status}
                onChange={(e) => handleStatusChange(e.target.value as ProjectStatus)}
                className="px-3 py-1 rounded-full text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--surface-secondary)' }}
              >
                <option value="Active">Active</option>
                <option value="Hibernating">Hibernating</option>
                <option value="Shipped">Shipped</option>
              </select>
            </div>
            <p className="text-sm mt-1.5" style={{ color: 'var(--text-muted)' }}>
              {project.description || 'Belum ada deskripsi proyek.'}
            </p>
          </div>
          {project.deadline_date && (
            <span
              className="text-xs font-semibold px-3 py-1 rounded-full"
              style={{ backgroundColor: 'var(--urgency-bg)', color: 'var(--urgency-text)' }}
            >
              Deadline: {project.deadline_date}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {project.links?.live && (
            <a
              href={project.links.live}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-full text-xs font-semibold"
              style={{ backgroundColor: 'var(--surface-secondary)', color: 'var(--text-secondary)' }}
            >
              Live / Vercel ↗
            </a>
          )}
          {project.links?.github && (
            <a
              href={project.links.github}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-full text-xs font-semibold"
              style={{ backgroundColor: 'var(--surface-secondary)', color: 'var(--text-secondary)' }}
            >
              GitHub Repo ↗
            </a>
          )}
          {project.links?.figma && (
            <a
              href={project.links.figma}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-full text-xs font-semibold"
              style={{ backgroundColor: 'var(--surface-secondary)', color: 'var(--text-secondary)' }}
            >
              Design / Figma ↗
            </a>
          )}
          {project.links?.localPath && (
            <button
              type="button"
              onClick={() => copyWithToast(project.links.localPath, 'Path lokal disalin!')}
              className="px-3 py-1.5 rounded-full text-xs font-semibold font-mono-num inline-flex items-center gap-1 cursor-pointer"
              style={{ backgroundColor: 'var(--surface-secondary)', color: 'var(--text-secondary)' }}
            >
              <Copy className="w-3 h-3" /> {project.links.localPath}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const s = slugify(project.title);
              copyWithToast(
                `$p="${s}"; mkdir "$p/01_logic_code","$p/02_visual_assets","$p/03_verbal_content","$p/04_resources_links" | Out-Null`,
                'Perintah PowerShell PARA disalin!'
              );
            }}
            className="px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent-logic-soft)', color: 'var(--accent-logic)' }}
          >
            Copy PowerShell PARA
          </button>
        </div>
      </div>

      {/* Sub-Tab Switcher */}
      <div
        className="inline-flex items-center gap-1 p-1 rounded-full self-start"
        style={{ backgroundColor: 'var(--surface-pill)' }}
      >
        {(
          [
            { key: 'execution', label: 'Eksekusi & Tasks' },
            { key: 'analytics', label: 'Statistik & Heatmap' },
          ] as const
        ).map((tb) => (
          <button
            key={tb.key}
            type="button"
            onClick={() => setActiveTab(tb.key)}
            className="px-4 py-2 rounded-full text-sm font-semibold cursor-pointer transition"
            style={{
              backgroundColor: activeTab === tb.key ? 'var(--surface-card)' : 'transparent',
              color: activeTab === tb.key ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {activeTab === 'execution' ? (
        <>
          {/* 3 Track Tabs + Tasks */}
          <div
            className="rounded-[20px] p-6 flex flex-col gap-5"
            style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
          >
            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  { key: 'logic', label: `Logic (${prog.logic}%)`, color: 'var(--accent-logic)' },
                  { key: 'visual', label: `Visual (${prog.visual}%)`, color: 'var(--accent-visual)' },
                  { key: 'verbal', label: `Verbal (${prog.verbal}%)`, color: 'var(--accent-verbal)' },
                ] as const
              ).map((tr) => (
                <button
                  key={tr.key}
                  type="button"
                  onClick={() => setActiveTrack(tr.key)}
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                  style={{
                    backgroundColor:
                      activeTrack === tr.key ? 'var(--text-primary)' : 'var(--surface-pill)',
                    color: activeTrack === tr.key ? 'var(--bg-main)' : 'var(--text-secondary)',
                  }}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: tr.color }} />
                  {tr.label}
                </button>
              ))}
            </div>

            {/* Active Breadcrumb Spotlight */}
            <div
              className="rounded-2xl p-4 flex items-center justify-between gap-4 flex-wrap"
              style={{ backgroundColor: 'var(--surface-secondary)' }}
            >
              <div className="flex-1 min-w-[200px]">
                <div
                  className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: trackColorVar }} />
                  Active Breadcrumb ({activeTrack})
                </div>
                <div className="font-semibold text-sm mt-1">{activeBc.text}</div>
                {activeBc.path && (
                  <div
                    className="text-xs font-mono-num px-2 py-0.5 rounded-md mt-1.5 w-fit"
                    style={{ backgroundColor: 'var(--surface-card)', color: 'var(--text-muted)' }}
                  >
                    {activeBc.path}
                  </div>
                )}
              </div>
              <Link
                href={`/flowmodoro?project=${project.id}&track=${activeTrack}${
                  openTrackTask ? `&task=${openTrackTask.id}` : ''
                }`}
                className="px-4 py-2 rounded-full text-xs font-semibold text-white inline-flex items-center gap-1.5"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Fokus Track Ini
              </Link>
            </div>

            {/* Sub-Area Grouped Tasks */}
            {Object.keys(subAreas).length === 0 ? (
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                Belum ada task di track ini. Tambahkan langkah kecil pertamamu di bawah.
              </p>
            ) : (
              Object.entries(subAreas).map(([area, list]) => (
                <div key={area} className="flex flex-col gap-2">
                  <div
                    className="text-xs font-bold uppercase tracking-wider flex items-center gap-2"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {area}
                    <span
                      className="px-2 py-0.5 rounded-full text-[11px]"
                      style={{ backgroundColor: 'var(--surface-secondary)' }}
                    >
                      {list.length}
                    </span>
                  </div>
                  {list.map((t) => (
                    <div
                      key={t.id}
                      className={`rounded-[14px] p-3.5 flex items-center justify-between gap-3 flex-wrap transition ${
                        t.done ? 'opacity-60' : ''
                      }`}
                      style={{ backgroundColor: 'var(--surface-secondary)' }}
                    >
                      <div className="flex items-start gap-3 flex-1 min-w-[200px]">
                        <button
                          type="button"
                          onClick={() => handleToggleTask(t)}
                          className="w-5 h-5 rounded-md border-2 grid place-items-center shrink-0 mt-0.5 cursor-pointer"
                          style={{
                            borderColor: t.done ? 'var(--accent-verbal)' : 'var(--text-muted)',
                            backgroundColor: t.done ? 'var(--accent-verbal)' : 'transparent',
                            color: '#fff',
                          }}
                        >
                          {t.done && <Check className="w-3.5 h-3.5" />}
                        </button>
                        <div>
                          <div className={`text-sm font-semibold ${t.done ? 'line-through' : ''}`}>
                            {t.title}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap mt-1">
                            <span
                              className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: 'var(--surface-card)', color: 'var(--text-secondary)' }}
                            >
                              {t.energy}
                            </span>
                            <span
                              className="text-[11px] font-mono-num px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: 'var(--surface-card)', color: 'var(--text-muted)' }}
                            >
                              {formatMinutes(t.minutes || 0)}
                            </span>
                            {t.output_link && (
                              <a
                                href={t.output_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                                style={{
                                  backgroundColor: 'var(--accent-logic-soft)',
                                  color: 'var(--accent-logic)',
                                }}
                              >
                                Output ↗
                              </a>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {!t.done && (
                          <Link
                            href={`/flowmodoro?project=${project.id}&track=${t.track}&task=${t.id}`}
                            className="px-2.5 py-1 rounded-full text-xs font-semibold"
                            style={{
                              backgroundColor: 'var(--accent-primary-soft)',
                              color: 'var(--accent-primary)',
                            }}
                          >
                            Fokus
                          </Link>
                        )}
                        {!t.done && (
                          <button
                            type="button"
                            onClick={() => handleBreakDownTask(t)}
                            className="px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer"
                            style={{ backgroundColor: 'var(--surface-card)' }}
                          >
                            Pecah
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingTask(t)}
                          className="px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer"
                          style={{ backgroundColor: 'var(--surface-card)' }}
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ))
            )}

            {/* Form Tambah Atomic Task */}
            <form
              onSubmit={handleAddTask}
              className="grid grid-cols-1 md:grid-cols-[1.5fr_1fr_0.8fr_auto] gap-2 pt-4 border-t"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Tambah atomic task baru (<45m)..."
                className="px-3.5 py-2.5 rounded-xl text-sm outline-none"
                style={{ backgroundColor: 'var(--surface-secondary)' }}
              />
              <input
                type="text"
                value={newSubArea}
                onChange={(e) => setNewSubArea(e.target.value)}
                placeholder="Sub-area (opsional)"
                className="px-3.5 py-2.5 rounded-xl text-sm outline-none"
                style={{ backgroundColor: 'var(--surface-secondary)' }}
              />
              <select
                value={newEnergy}
                onChange={(e) => setNewEnergy(e.target.value as EnergyType)}
                className="px-3 py-2.5 rounded-xl text-sm outline-none"
                style={{ backgroundColor: 'var(--surface-secondary)' }}
              >
                <option value="Deep">Deep</option>
                <option value="Light">Light</option>
                <option value="Prep">Prep</option>
                <option value="Quick Win">Quick Win</option>
              </select>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-full text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--text-primary)', color: 'var(--bg-main)' }}
              >
                Tambah
              </button>
            </form>
          </div>

          {/* Progressive Roadmap */}
          <div
            className="rounded-[20px] p-6 flex flex-col gap-3"
            style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base">Progressive Roadmap</h2>
              <span className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
                Progres Total: {prog.overall}%
              </span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              {ROADMAP_PHASES.map((ph, idx) => {
                const isDone = idx < project.roadmap_phase;
                const isCurr = idx === project.roadmap_phase;
                return (
                  <button
                    key={ph}
                    type="button"
                    onClick={() => handlePhaseChange(idx)}
                    className="text-left p-3 rounded-[14px] cursor-pointer transition"
                    style={{
                      backgroundColor: isDone
                        ? 'var(--accent-verbal-soft)'
                        : isCurr
                        ? 'var(--accent-logic-soft)'
                        : 'var(--surface-secondary)',
                      color: isDone
                        ? 'var(--accent-verbal)'
                        : isCurr
                        ? 'var(--accent-logic)'
                        : 'var(--text-muted)',
                      boxShadow: isCurr ? 'inset 0 0 0 1.5px var(--accent-logic)' : 'none',
                    }}
                  >
                    <div className="text-[10px] font-bold opacity-75">FASE {idx + 1}</div>
                    <div className="text-xs font-semibold mt-0.5">{ph}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Progress Ring + 3 Tracks */}
          <div
            className="rounded-[20px] p-6 grid grid-cols-1 md:grid-cols-[140px_1fr] gap-6 items-center"
            style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
          >
            <div className="relative w-[120px] h-[120px] mx-auto grid place-items-center">
              <svg className="w-[120px] h-[120px] -rotate-90" viewBox="0 0 116 116">
                <circle cx="58" cy="58" r="48" fill="none" stroke="var(--surface-secondary)" strokeWidth="10" />
                <circle
                  cx="58"
                  cy="58"
                  r="48"
                  fill="none"
                  stroke="var(--accent-logic)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={ringCirc.toFixed(1)}
                  strokeDashoffset={ringOffset.toFixed(1)}
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <strong className="text-xl font-mono-num">{prog.overall}%</strong>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Progres
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-3.5">
              {(
                [
                  { label: 'Logic (Coding & Sistem)', val: prog.logic, color: 'var(--accent-logic)' },
                  { label: 'Visual (UI, Aset & Layout)', val: prog.visual, color: 'var(--accent-visual)' },
                  { label: 'Verbal (Konten & Dokumen)', val: prog.verbal, color: 'var(--accent-verbal)' },
                ] as const
              ).map((tr) => (
                <div key={tr.label} className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                    <span>{tr.label}</span>
                    <span className="font-mono-num">{tr.val}%</span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface-secondary)' }}>
                    <div className="h-full rounded-full" style={{ width: `${tr.val}%`, backgroundColor: tr.color }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Heatmap 12 Minggu */}
          <div
            className="rounded-[20px] p-6 flex flex-col gap-3"
            style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-bold text-base">Heatmap Aktivitas (12 Minggu Terakhir)</h2>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {hmHover}
              </span>
            </div>

            <div className="overflow-x-auto pb-1">
              <div className="flex items-center gap-2 min-w-[520px]">
                <div
                  className="grid grid-rows-7 gap-1 text-[10px] leading-[14px]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <span>Sen</span>
                  <span />
                  <span>Rab</span>
                  <span />
                  <span>Jum</span>
                  <span />
                  <span>Min</span>
                </div>
                <div className="grid grid-flow-col grid-rows-7 gap-1">
                  {heatmapCells.map((c) => (
                    <div
                      key={c.ymd}
                      onMouseEnter={() => setHmHover(`${c.ymd}: ${formatMinutes(c.m)}`)}
                      className="w-3.5 h-3.5 rounded-[4px] transition hover:scale-125"
                      style={{ backgroundColor: `var(--hm-${c.lvl})` }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Rekap Waktu */}
          <div
            className="rounded-[20px] p-6 flex flex-col gap-4"
            style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="font-bold text-base">Rekap Waktu Fokus</h2>
              <div className="flex gap-1 p-1 rounded-full" style={{ backgroundColor: 'var(--surface-pill)' }}>
                {(['daily', 'weekly'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setChartMode(m)}
                    className="px-3 py-1 rounded-full text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: chartMode === m ? 'var(--surface-card)' : 'transparent',
                      color: chartMode === m ? 'var(--text-primary)' : 'var(--text-muted)',
                    }}
                  >
                    {m === 'daily' ? 'Per Hari' : 'Per Minggu'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                { label: 'Total Proyek', val: formatMinutes(totalMins) },
                { label: '7 Hari Terakhir', val: formatMinutes(weekMins) },
                { label: 'Hari Ini', val: formatMinutes(todayMins) },
              ].map((st) => (
                <div
                  key={st.label}
                  className="rounded-[14px] p-3.5"
                  style={{ backgroundColor: 'var(--surface-secondary)' }}
                >
                  <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                    {st.label}
                  </div>
                  <div className="text-xl font-bold font-mono-num mt-1">{st.val}</div>
                </div>
              ))}
            </div>

            <div
              className="rounded-2xl p-4 h-[170px] flex items-end justify-between gap-2"
              style={{ backgroundColor: 'var(--surface-secondary)' }}
            >
              {chartBars.map((b) => {
                const hPct = Math.max(6, Math.round((b.mins / maxBar) * 100));
                return (
                  <div key={b.label} className="flex-1 h-full flex flex-col items-center justify-end gap-1.5">
                    <span className="text-[10px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                      {formatMinutes(b.mins)}
                    </span>
                    <div
                      className="w-full max-w-[34px] rounded-t-lg rounded-b-xs transition-all"
                      style={{
                        height: `${hPct}%`,
                        backgroundColor: b.isToday
                          ? 'var(--accent-logic)'
                          : 'var(--accent-logic-soft)',
                      }}
                    />
                    <span className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      {b.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div>
              <h3 className="text-sm font-bold mb-2.5">Waktu per Task Terbanyak</h3>
              {taskTimeList.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Belum ada catatan waktu per task.
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {taskTimeList.map((t) => {
                    const pct = Math.max(4, Math.round(((t.minutes || 0) / maxTaskMin) * 100));
                    const c =
                      t.track === 'logic'
                        ? 'var(--accent-logic)'
                        : t.track === 'visual'
                        ? 'var(--accent-visual)'
                        : 'var(--accent-verbal)';
                    return (
                      <div key={t.id} className="grid grid-cols-[1fr_auto] gap-3 items-center">
                        <div>
                          <div className="text-xs font-medium">{t.title}</div>
                          <div
                            className="h-1.5 rounded-full mt-1 overflow-hidden"
                            style={{ backgroundColor: 'var(--surface-secondary)' }}
                          >
                            <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: c }} />
                          </div>
                        </div>
                        <span className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
                          {formatMinutes(t.minutes || 0)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {editProjectOpen && (
        <ProjectModal
          project={project}
          userId={userId}
          onClose={() => setEditProjectOpen(false)}
          onSaved={() => {
            setEditProjectOpen(false);
            refreshAll();
          }}
        />
      )}

      {editingTask && (
        <TaskEditModal
          task={editingTask}
          onClose={() => setEditingTask(null)}
          onSaved={() => {
            setEditingTask(null);
            refreshAll();
          }}
        />
      )}
    </div>
  );
}
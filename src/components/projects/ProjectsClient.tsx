'use client';

import { useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useAppUser } from '@/components/providers/SWRProvider';
import { getProjectProgress, getTodayYMD, type Project, type ProjectStatus } from '@/types/database';
import { ProjectModal } from './ProjectModal';

const KANBAN_COLS: { key: ProjectStatus; label: string }[] = [
  { key: 'Active', label: 'Active (WIP Max 3)' },
  { key: 'Hibernating', label: 'Hibernating (Diparkir)' },
  { key: 'Shipped', label: 'Shipped (Selesai)' },
];

export function ProjectsClient() {
  const supabase = createClient();
  const { userId } = useAppUser();

  const {
    data: rawProjects = [],
    isLoading,
    mutate,
  } = useSWR<Project[]>(userId ? `projects:${userId}` : null);

  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<ProjectStatus | null>(null);

  if (!userId || (isLoading && rawProjects.length === 0)) {
    return (
      <div className="space-y-4 animate-pulse py-2">
        <div
          className="h-8 w-64 rounded-xl"
          style={{ backgroundColor: 'var(--surface-secondary)' }}
        />
        <div
          className="h-24 w-full rounded-[20px]"
          style={{ backgroundColor: 'var(--surface-secondary)' }}
        />
        <div
          className="h-24 w-full rounded-[20px]"
          style={{ backgroundColor: 'var(--surface-secondary)' }}
        />
        <div
          className="h-24 w-full rounded-[20px]"
          style={{ backgroundColor: 'var(--surface-secondary)' }}
        />
      </div>
    );
  }

  // Urutkan ulang berdasarkan created_at terbaru tanpa request query terpisah
  const projects = [...rawProjects].sort((a, b) =>
    (b.created_at || '').localeCompare(a.created_at || '')
  );

  async function refreshProjects() {
    await mutate();
  }

  async function updateStatus(projectId: string, newStatus: ProjectStatus) {
    const today = getTodayYMD();

    await mutate(
      (prev = []) =>
        prev.map((p) =>
          p.id === projectId
            ? { ...p, status: newStatus, last_touched_date: today }
            : p
        ),
      { revalidate: false }
    );

    const { error } = await supabase
      .from('projects')
      .update({ status: newStatus, last_touched_date: today })
      .eq('id', projectId);

    if (error) {
      await mutate();
    }
  }

  const filteredList = projects.filter(
    (p) => statusFilter === 'all' || p.status === statusFilter
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Daftar & Kanban Proyek</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            Jaga kolom Active maksimal 3 proyek agar energi kognitif tetap fokus.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex gap-1 p-1 rounded-full" style={{ backgroundColor: 'var(--surface-pill)' }}>
            {(['list', 'kanban'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition"
                style={{
                  backgroundColor: viewMode === m ? 'var(--surface-card)' : 'transparent',
                  color: viewMode === m ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                {m === 'list' ? 'Daftar' : 'Kanban'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingProject(null);
              setModalOpen(true);
            }}
            className="px-4 py-2 rounded-full text-sm font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <Plus className="w-4 h-4" /> Proyek Baru
          </button>
        </div>
      </div>

      {viewMode === 'list' && (
        <div className="flex items-center gap-1.5 flex-wrap">
          {(['all', 'Active', 'Hibernating', 'Shipped'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition"
              style={{
                backgroundColor:
                  statusFilter === st ? 'var(--text-primary)' : 'var(--surface-pill)',
                color: statusFilter === st ? 'var(--bg-main)' : 'var(--text-secondary)',
              }}
            >
              {st === 'all' ? 'Semua' : st}
            </button>
          ))}
        </div>
      )}

      {viewMode === 'list' ? (
        <div className="flex flex-col gap-3">
          {filteredList.length === 0 ? (
            <div
              className="rounded-[20px] p-10 text-center"
              style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
            >
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                Belum ada proyek. Klik <strong>+ Proyek Baru</strong> untuk mulai!
              </p>
            </div>
          ) : (
            filteredList.map((p) => {
              const prog = getProjectProgress(p.tasks);
              return (
                <div
                  key={p.id}
                  className="rounded-[20px] p-5 grid grid-cols-1 md:grid-cols-[1.5fr_1fr_auto] gap-4 items-center"
                  style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <strong className="text-base">{p.title}</strong>
                      {p.deadline_date && (
                        <span
                          className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                          style={{ backgroundColor: 'var(--urgency-bg)', color: 'var(--urgency-text)' }}
                        >
                          {p.deadline_date}
                        </span>
                      )}
                    </div>
                    <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                      {p.description || 'Tanpa deskripsi'}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      { label: 'L', val: prog.logic, color: 'var(--accent-logic)' },
                      { label: 'Vi', val: prog.visual, color: 'var(--accent-visual)' },
                      { label: 'Ve', val: prog.verbal, color: 'var(--accent-verbal)' },
                    ].map((tr) => (
                      <div key={tr.label} className="flex flex-col gap-1">
                        <div className="flex justify-between text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                          <span>{tr.label}</span>
                          <span className="font-mono-num">{tr.val}%</span>
                        </div>
                        <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface-secondary)' }}>
                          <div className="h-full rounded-full" style={{ width: `${tr.val}%`, backgroundColor: tr.color }} />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <select
                      value={p.status}
                      onChange={(e) => updateStatus(p.id, e.target.value as ProjectStatus)}
                      className="px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--surface-secondary)' }}
                    >
                      <option value="Active">Active</option>
                      <option value="Hibernating">Hibernating</option>
                      <option value="Shipped">Shipped</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProject(p);
                        setModalOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--surface-secondary)', color: 'var(--text-secondary)' }}
                    >
                      Edit
                    </button>
                    <Link
                      href={`/projects/${p.id}`}
                      className="px-3 py-1.5 rounded-full text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--accent-primary-soft)',
                        color: 'var(--accent-primary)',
                      }}
                    >
                      Detail
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
          {KANBAN_COLS.map((col) => {
            const items = projects.filter((p) => p.status === col.key);
            const warnWip = col.key === 'Active' && items.length > 3;
            return (
              <div
                key={col.key}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCol(col.key);
                }}
                onDragLeave={() => setDragOverCol(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverCol(null);
                  const dragged = projects.find((p) => p.id === draggedId);
                  if (dragged && dragged.status !== col.key) {
                    updateStatus(dragged.id, col.key);
                  }
                  setDraggedId(null);
                }}
                className="rounded-[18px] p-3.5 min-h-[260px] flex flex-col gap-2.5 border-2 border-dashed transition"
                style={{
                  backgroundColor:
                    dragOverCol === col.key ? 'var(--accent-primary-soft)' : 'var(--surface-secondary)',
                  borderColor: dragOverCol === col.key ? 'var(--accent-primary)' : 'transparent',
                }}
              >
                <div className="flex items-center justify-between px-1 pb-1 text-xs font-bold">
                  <span>{col.label}</span>
                  <span
                    className="px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: warnWip ? 'var(--urgency-bg)' : 'var(--surface-card)',
                      color: warnWip ? 'var(--urgency-text)' : 'var(--text-muted)',
                    }}
                  >
                    {items.length}
                  </span>
                </div>

                {items.map((p) => {
                  const prog = getProjectProgress(p.tasks);
                  return (
                    <div
                      key={p.id}
                      draggable
                      onDragStart={() => setDraggedId(p.id)}
                      onDragEnd={() => {
                        setDraggedId(null);
                        setDragOverCol(null);
                      }}
                      className="rounded-[14px] p-3.5 flex flex-col gap-2.5 cursor-grab active:cursor-grabbing"
                      style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
                    >
                      <div className="flex justify-between gap-2">
                        <strong className="text-sm">{p.title}</strong>
                        <span className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
                          {prog.overall}%
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { val: prog.logic, color: 'var(--accent-logic)' },
                          { val: prog.visual, color: 'var(--accent-visual)' },
                          { val: prog.verbal, color: 'var(--accent-verbal)' },
                        ].map((tr, i) => (
                          <div key={i} className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface-secondary)' }}>
                            <div className="h-full rounded-full" style={{ width: `${tr.val}%`, backgroundColor: tr.color }} />
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                        <select
                          value={p.status}
                          onChange={(e) => updateStatus(p.id, e.target.value as ProjectStatus)}
                          className="px-2 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                          style={{ backgroundColor: 'var(--surface-secondary)' }}
                        >
                          <option value="Active">Active</option>
                          <option value="Hibernating">Hibernating</option>
                          <option value="Shipped">Shipped</option>
                        </select>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProject(p);
                              setModalOpen(true);
                            }}
                            className="px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                            style={{ backgroundColor: 'var(--surface-secondary)' }}
                          >
                            Edit
                          </button>
                          <Link
                            href={`/projects/${p.id}`}
                            className="px-2.5 py-1 rounded-full text-[11px] font-semibold"
                            style={{ backgroundColor: 'var(--accent-primary-soft)', color: 'var(--accent-primary)' }}
                          >
                            Detail
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <ProjectModal
          project={editingProject}
          userId={userId}
          onClose={() => setModalOpen(false)}
          onSaved={() => {
            setModalOpen(false);
            refreshProjects();
          }}
        />
      )}
    </div>
  );
}

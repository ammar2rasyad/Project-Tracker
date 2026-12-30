'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { IncubatorIdea, Project, TrackType } from '@/types/database';

interface Props {
  initialIdeas: IncubatorIdea[];
  projects: Project[];
  userId: string;
}

export function IncubatorClient({ initialIdeas, projects, userId }: Props) {
  const supabase = createClient();
  const router = useRouter();

  const [ideas, setIdeas] = useState<IncubatorIdea[]>(initialIdeas);
  const [filterProject, setFilterProject] = useState<string>('all');
  const [text, setText] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>(projects[0]?.id || '');
  const [selectedTrack, setSelectedTrack] = useState<TrackType>('logic');
  const [saving, setSaving] = useState(false);

  const filtered =
    filterProject === 'all'
      ? ideas
      : filterProject === 'none'
      ? ideas.filter((i) => !i.project_id)
      : ideas.filter((i) => i.project_id === filterProject);

  async function handleAddIdea(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setSaving(true);
    const { data, error } = await supabase
      .from('incubator_ideas')
      .insert({
        user_id: userId,
        project_id: selectedProjectId || null,
        track: selectedTrack,
        text: text.trim(),
      })
      .select()
      .single();

    setSaving(false);
    if (!error && data) {
      setIdeas((prev) => [data as IncubatorIdea, ...prev]);
      setText('');
    }
  }

  async function handleDelete(id: string) {
    setIdeas((prev) => prev.filter((i) => i.id !== id));
    await supabase.from('incubator_ideas').delete().eq('id', id);
  }

  async function handlePromoteToTask(idea: IncubatorIdea) {
    const targetProjId = idea.project_id || projects[0]?.id;
    if (!targetProjId) {
      alert('Buat minimal 1 proyek terlebih dahulu untuk memindahkan ide menjadi task.');
      return;
    }

    await supabase.from('tasks').insert({
      user_id: userId,
      project_id: targetProjId,
      title: idea.text,
      track: idea.track,
      sub_area: 'Dari Incubator',
      energy: 'Light',
    });

    await handleDelete(idea.id);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Bank Ide (Incubator)</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
          Parkir semua ide liar di sini agar tidak merusak fokus proyek yang sedang berjalan.
        </p>
      </div>

      {/* Form Tambah Ide */}
      <form
        onSubmit={handleAddIdea}
        className="rounded-[20px] p-4 flex flex-col gap-3"
        style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex gap-2">
          <input
            type="text"
            required
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Tulis ide baru yang baru saja melintas..."
            className="flex-1 px-4 py-2.5 rounded-xl text-sm outline-none"
            style={{ backgroundColor: 'var(--surface-secondary)' }}
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2.5 rounded-full text-sm font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <Plus className="w-4 h-4" /> Simpan
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="px-3 py-1.5 rounded-full text-xs font-semibold outline-none"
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
            className="px-3 py-1.5 rounded-full text-xs font-semibold outline-none"
            style={{ backgroundColor: 'var(--surface-secondary)' }}
          >
            <option value="logic">Track: Logic</option>
            <option value="visual">Track: Visual</option>
            <option value="verbal">Track: Verbal</option>
          </select>
        </div>
      </form>

      {/* Filter Per Proyek */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => setFilterProject('all')}
          className="px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
          style={{
            backgroundColor: filterProject === 'all' ? 'var(--text-primary)' : 'var(--surface-pill)',
            color: filterProject === 'all' ? 'var(--bg-main)' : 'var(--text-secondary)',
          }}
        >
          Semua ({ideas.length})
        </button>
        <button
          type="button"
          onClick={() => setFilterProject('none')}
          className="px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
          style={{
            backgroundColor: filterProject === 'none' ? 'var(--text-primary)' : 'var(--surface-pill)',
            color: filterProject === 'none' ? 'var(--bg-main)' : 'var(--text-secondary)',
          }}
        >
          Umum
        </button>
        {projects.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setFilterProject(p.id)}
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor:
                filterProject === p.id ? 'var(--text-primary)' : 'var(--surface-pill)',
              color: filterProject === p.id ? 'var(--bg-main)' : 'var(--text-secondary)',
            }}
          >
            {p.title}
          </button>
        ))}
      </div>

      {/* Daftar Ide */}
      <div className="flex flex-col gap-2.5">
        {filtered.length === 0 ? (
          <div
            className="rounded-[20px] p-8 text-center text-sm"
            style={{ backgroundColor: 'var(--surface-card)', color: 'var(--text-muted)' }}
          >
            Belum ada ide tersimpan di kategori ini.
          </div>
        ) : (
          filtered.map((idea) => {
            const proj = projects.find((p) => p.id === idea.project_id);
            return (
              <div
                key={idea.id}
                className="rounded-[18px] p-4 flex items-center justify-between gap-3 flex-wrap"
                style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
              >
                <div className="flex-1 min-w-[200px]">
                  <p className="text-sm font-semibold">{idea.text}</p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--surface-secondary)', color: 'var(--text-muted)' }}
                    >
                      {proj ? proj.title : 'Umum'}
                    </span>
                    <span
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-full uppercase"
                      style={{ backgroundColor: 'var(--surface-secondary)', color: 'var(--text-secondary)' }}
                    >
                      {idea.track}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handlePromoteToTask(idea)}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent-logic-soft)',
                      color: 'var(--accent-logic)',
                    }}
                  >
                    Jadikan Task <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(idea.id)}
                    className="p-2 rounded-full cursor-pointer"
                    style={{ backgroundColor: 'var(--surface-secondary)', color: 'var(--text-muted)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
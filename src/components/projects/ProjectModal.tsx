'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { getTodayYMD, type Project, type ProjectStatus } from '@/types/database';

interface ProjectModalProps {
  project: Project | null;
  userId: string;
  onClose: () => void;
  onSaved: () => void;
}

export function ProjectModal({ project, userId, onClose, onSaved }: ProjectModalProps) {
  const supabase = createClient();
  const [title, setTitle] = useState(project?.title || '');
  const [description, setDescription] = useState(project?.description || '');
  const [status, setStatus] = useState<ProjectStatus>(project?.status || 'Active');
  const [deadlineDate, setDeadlineDate] = useState(project?.deadline_date || '');
  const [liveUrl, setLiveUrl] = useState(project?.links?.live || '');
  const [githubUrl, setGithubUrl] = useState(project?.links?.github || '');
  const [figmaUrl, setFigmaUrl] = useState(project?.links?.figma || '');
  const [localPath, setLocalPath] = useState(project?.links?.localPath || '');
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setErrMsg('');

    const payload = {
      user_id: userId,
      title: title.trim(),
      description: description.trim(),
      status,
      deadline_date: deadlineDate.trim() ? deadlineDate.trim() : null,
      last_touched_date: getTodayYMD(),
      links: {
        live: liveUrl.trim(),
        github: githubUrl.trim(),
        figma: figmaUrl.trim(),
        localPath: localPath.trim(),
      },
      ...(project
        ? {}
        : {
            roadmap_phase: 0,
            breadcrumbs: {
              logic: { text: 'Tentukan langkah 5 menit pertama', path: '' },
              visual: { text: 'Siapkan referensi visual awal', path: '' },
              verbal: { text: 'Tulis ringkasan konsep proyek', path: '' },
            },
          }),
    };

    const { error } = project
      ? await supabase.from('projects').update(payload).eq('id', project.id)
      : await supabase.from('projects').insert(payload);

    setSaving(false);

    if (error) {
      setErrMsg(`Gagal menyimpan: ${error.message}`);
      return;
    }

    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-[500px] max-h-[90vh] overflow-y-auto rounded-[20px] p-6 flex flex-col gap-3.5"
        style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
      >
        <h2 className="text-lg font-bold">
          {project ? 'Edit Detail Proyek' : 'Proyek Baru'}
        </h2>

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
            Nama Proyek *
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Focus Menu PWA"
            className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none"
            style={{ backgroundColor: 'var(--surface-secondary)' }}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
            Deskripsi Singkat
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Tujuan utama proyek ini..."
            className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none resize-none"
            style={{ backgroundColor: 'var(--surface-secondary)' }}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none"
              style={{ backgroundColor: 'var(--surface-secondary)' }}
            >
              <option value="Active">Active</option>
              <option value="Hibernating">Hibernating</option>
              <option value="Shipped">Shipped</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Deadline (Opsional)
            </label>
            <input
              type="date"
              value={deadlineDate}
              onChange={(e) => setDeadlineDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none"
              style={{ backgroundColor: 'var(--surface-secondary)' }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="url"
            value={liveUrl}
            onChange={(e) => setLiveUrl(e.target.value)}
            placeholder="Link Live / Vercel (opsional)"
            className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none"
            style={{ backgroundColor: 'var(--surface-secondary)' }}
          />
          <input
            type="url"
            value={githubUrl}
            onChange={(e) => setGithubUrl(e.target.value)}
            placeholder="Link GitHub (opsional)"
            className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none"
            style={{ backgroundColor: 'var(--surface-secondary)' }}
          />
          <input
            type="url"
            value={figmaUrl}
            onChange={(e) => setFigmaUrl(e.target.value)}
            placeholder="Link Figma / Desain (opsional)"
            className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none"
            style={{ backgroundColor: 'var(--surface-secondary)' }}
          />
          <input
            type="text"
            value={localPath}
            onChange={(e) => setLocalPath(e.target.value)}
            placeholder="Path lokal PARA (opsional)"
            className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none"
            style={{ backgroundColor: 'var(--surface-secondary)' }}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full text-sm font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--surface-pill)' }}
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-full text-sm font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            {saving ? 'Menyimpan...' : 'Simpan Proyek'}
          </button>
        </div>
      </form>
    </div>
  );
}
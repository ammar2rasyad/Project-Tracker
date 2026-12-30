'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { getTodayYMD, type EnergyType, type Task } from '@/types/database';

interface TaskEditModalProps {
  task: Task;
  onClose: () => void;
  onSaved: () => void;
}

export function TaskEditModal({ task, onClose, onSaved }: TaskEditModalProps) {
  const supabase = createClient();
  const [title, setTitle] = useState(task.title);
  const [subArea, setSubArea] = useState(task.sub_area || 'Umum');
  const [energy, setEnergy] = useState<EnergyType>(task.energy);
  const [outputLink, setOutputLink] = useState(task.output_link || '');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    await supabase
      .from('tasks')
      .update({
        title: title.trim(),
        sub_area: subArea.trim() || 'Umum',
        energy,
        output_link: outputLink.trim(),
      })
      .eq('id', task.id);

    await supabase
      .from('projects')
      .update({ last_touched_date: getTodayYMD() })
      .eq('id', task.project_id);

    setSaving(false);
    onSaved();
  }

  async function handleDelete() {
    if (!confirm(`Hapus task "${task.title}"?`)) return;
    setSaving(true);
    await supabase.from('tasks').delete().eq('id', task.id);
    setSaving(false);
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-[460px] rounded-[20px] p-6 flex flex-col gap-3.5"
        style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
      >
        <h2 className="text-lg font-bold">Edit Atomic Task</h2>

        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
            Nama Task *
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none"
            style={{ backgroundColor: 'var(--surface-secondary)' }}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Sub-Area
            </label>
            <input
              type="text"
              value={subArea}
              onChange={(e) => setSubArea(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none"
              style={{ backgroundColor: 'var(--surface-secondary)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Energi
            </label>
            <select
              value={energy}
              onChange={(e) => setEnergy(e.target.value as EnergyType)}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none"
              style={{ backgroundColor: 'var(--surface-secondary)' }}
            >
              <option value="Deep">Deep</option>
              <option value="Light">Light</option>
              <option value="Prep">Prep</option>
              <option value="Quick Win">Quick Win</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
            Output / Attachment Link (Opsional)
          </label>
          <input
            type="url"
            value={outputLink}
            onChange={(e) => setOutputLink(e.target.value)}
            placeholder="https://github.com/... atau link Figma/Drive"
            className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none"
            style={{ backgroundColor: 'var(--surface-secondary)' }}
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={handleDelete}
            disabled={saving}
            className="px-4 py-2 rounded-full text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--urgency-bg)', color: 'var(--urgency-text)' }}
          >
            Hapus Task
          </button>
          <div className="flex gap-2">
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
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
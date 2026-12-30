export type TrackType = 'logic' | 'visual' | 'verbal';
export type EnergyType = 'Deep' | 'Light' | 'Prep' | 'Quick Win';
export type ProjectStatus = 'Active' | 'Hibernating' | 'Shipped';

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  theme: 'light' | 'dark';
  preferred_coat: string;
}

export interface ProjectLinks {
  live: string;
  github: string;
  figma: string;
  localPath: string;
}

export interface TrackBreadcrumb {
  text: string;
  path: string;
}

export interface ProjectBreadcrumbs {
  logic: TrackBreadcrumb;
  visual: TrackBreadcrumb;
  verbal: TrackBreadcrumb;
}

export interface Task {
  id: string;
  user_id: string;
  project_id: string;
  title: string;
  track: TrackType;
  sub_area: string;
  energy: EnergyType;
  done: boolean;
  completed_date: string | null;
  minutes: number;
  output_link: string;
  sort_order: number;
  created_at: string;
}

export interface Project {
  id: string;
  user_id: string;
  title: string;
  description: string;
  status: ProjectStatus;
  deadline_date: string | null;
  last_touched_date: string;
  roadmap_phase: number;
  links: ProjectLinks;
  breadcrumbs: ProjectBreadcrumbs;
  created_at: string;
  tasks?: Task[];
}

export function getTodayYMD(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getProjectProgress(tasks: Task[] = []) {
  const calc = (track: TrackType) => {
    const list = tasks.filter((t) => t.track === track);
    if (!list.length) return 0;
    return Math.round((list.filter((t) => t.done).length / list.length) * 100);
  };
  const logic = calc('logic');
  const visual = calc('visual');
  const verbal = calc('verbal');
  const overall = tasks.length
    ? Math.round((tasks.filter((t) => t.done).length / tasks.length) * 100)
    : 0;
  return { logic, visual, verbal, overall };
}

export interface FocusSession {
  id: string;
  user_id: string;
  project_id: string | null;
  task_id: string | null;
  track: TrackType;
  session_date: string;
  minutes: number;
  note: string;
  created_at: string;
}

export function offsetYMD(daysOffset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function daysBetween(ymdA: string, ymdB: string): number {
  const a = new Date(`${ymdA}T00:00:00`);
  const b = new Date(`${ymdB}T00:00:00`);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function formatMinutes(mins: number): string {
  const m = Math.round(mins || 0);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `${h}j ${rem}m` : `${h}j`;
}

export function slugify(text: string): string {
  return (
    String(text || 'proyek-baru')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'proyek-baru'
  );
}

export interface IncubatorIdea {
  id: string;
  user_id: string;
  project_id: string | null;
  track: TrackType;
  text: string;
  created_at: string;
}

export interface DailyTask {
  id: string;
  user_id: string;
  title: string;
  is_routine: boolean;
  done_dates: string[];
  created_at: string;
}
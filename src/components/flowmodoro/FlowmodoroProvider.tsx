'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { mutate } from 'swr';
import { createClient } from '@/lib/supabase/client';
import { getTodayYMD, type TrackType } from '@/types/database';


export type TimerStatus = 'idle' | 'running' | 'paused' | 'break';
export type SoundType = 'off' | 'brown' | 'rain' | 'drone';
export interface PetOption {
  id: string;
  label: string;
}

export interface CoatOption {
  index: number;
  label: string;
  swatch: string;
}

const STORAGE_KEY = 'focus_menu_fm_state_v1';
const ANIMAL_KEY = 'focus_menu_pitterpat_animal_v1';
const COAT_IDX_KEY = 'focus_menu_pitterpat_coat_idx_v1';
const NUDGE_SECONDS = 25 * 60;

export function formatHMS(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

interface PersistedState {
  status: TimerStatus;
  elapsedSec: number;
  startedAtMs: number | null;
  breakRemainingSec: number;
  breakEndAtMs: number | null;
  projectId: string;
  projectTitle: string;
  taskId: string;
  taskTitle: string;
  track: TrackType;
  nudgeShown: boolean;
}

interface SaveSessionInput {
  note: string;
  nextBreadcrumb: string;
  markTaskDone: boolean;
  startBreakAfter: boolean;
}

interface FlowmodoroContextValue {
  userId: string | null;
  status: TimerStatus;
  elapsedSec: number;
  breakRemainingSec: number;
  projectId: string;
  projectTitle: string;
  taskId: string;
  taskTitle: string;
  track: TrackType;
  animal: string;
  coatIndex: number;
  availableAnimals: PetOption[];
  availableCoats: CoatOption[];
  soundType: SoundType;
  volume: number;
  nudgeShown: boolean;
  logoutOpen: boolean;
  pipActive: boolean;
  pipError: string;
  toastMsg: string;
  setTarget: (target: {
    projectId: string;
    projectTitle: string;
    taskId?: string;
    taskTitle?: string;
    track: TrackType;
  }) => void;
  setAnimal: (animalId: string) => void;
  setCoatIndex: (idx: number) => void;
  setPitterpatCatalog: (catalog: {
    animals: PetOption[];
    coats: CoatOption[];
    activeAnimal?: string;
  }) => void;
  setSoundType: (sound: SoundType) => void;
  setVolume: (vol: number) => void;
  start: () => void;
  pause: () => void;
  resume: () => void;
  togglePlayPause: () => void;
  startBreak: () => void;
  openLogout: () => void;
  closeLogout: () => void;
  discardSession: () => void;
  saveSession: (input: SaveSessionInput) => Promise<string | null>;
  dismissNudge: () => void;
  togglePiP: () => Promise<void>;
  registerPitterpatCanvas: (canvas: HTMLCanvasElement | null) => void;
  showToast: (msg: string) => void;
}

const FlowmodoroContext = createContext<FlowmodoroContextValue | null>(null);

export function useFlowmodoro() {
  const ctx = useContext(FlowmodoroContext);
  if (!ctx) {
    throw new Error('useFlowmodoro harus dipakai di dalam FlowmodoroProvider');
  }
  return ctx;
}

interface DocPipApi {
  requestWindow: (opts: { width: number; height: number }) => Promise<Window>;
}

export function FlowmodoroProvider({
  userId,
  children,
}: {
  userId: string | null;
  children: React.ReactNode;
}) {
  const supabase = createClient();

  const [hydrated, setHydrated] = useState(false);
  const [status, setStatus] = useState<TimerStatus>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [breakRemainingSec, setBreakRemainingSec] = useState(0);
  const [projectId, setProjectId] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [taskId, setTaskId] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [track, setTrack] = useState<TrackType>('logic');
  const [animal, setAnimalState] = useState<string>('cat');
  const [coatIndex, setCoatIndexState] = useState<number>(0);
  const [availableAnimals, setAvailableAnimals] = useState<PetOption[]>([]);
  const [availableCoats, setAvailableCoats] = useState<CoatOption[]>([]);
  const [soundType, setSoundType] = useState<SoundType>('off');
  const [volume, setVolume] = useState(0.35);
  const [nudgeShown, setNudgeShown] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [pipActive, setPipActive] = useState(false);
  const [pipError, setPipError] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  const startedAtRef = useRef<number | null>(null);
  const breakEndAtRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Audio refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const activeNodesRef = useRef<{ stop?: () => void; disconnect?: () => void }[]>([]);

  // PiP refs
  const pipWinRef = useRef<Window | null>(null);
  const fallbackVideoRef = useRef<HTMLVideoElement | null>(null);
  const fallbackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pitterpatCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pipRafRef = useRef<number | null>(null);

  // Snapshot ref untuk listener di dalam Document PiP
  const stateRef = useRef({
    status,
    elapsedSec,
    breakRemainingSec,
    projectTitle,
    track,
  });
  useEffect(() => {
    stateRef.current = { status, elapsedSec, breakRemainingSec, projectTitle, track };
  }, [status, elapsedSec, breakRemainingSec, projectTitle, track]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(''), 2600);
  }, []);

  // Hydrate dari localStorage
  useEffect(() => {
    try {
            const savedAnimal = localStorage.getItem(ANIMAL_KEY);
      if (savedAnimal) setAnimalState(savedAnimal);

      const savedCoatIdx = localStorage.getItem(COAT_IDX_KEY);
      if (savedCoatIdx !== null && !Number.isNaN(Number(savedCoatIdx))) {
        setCoatIndexState(Math.max(0, Number(savedCoatIdx)));
      }

      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedState;
        setProjectId(parsed.projectId || '');
        setProjectTitle(parsed.projectTitle || '');
        setTaskId(parsed.taskId || '');
        setTaskTitle(parsed.taskTitle || '');
        setTrack(parsed.track || 'logic');
        setNudgeShown(Boolean(parsed.nudgeShown));

        if (parsed.status === 'running' && parsed.startedAtMs) {
          startedAtRef.current = parsed.startedAtMs;
          setElapsedSec(Math.max(0, Math.floor((Date.now() - parsed.startedAtMs) / 1000)));
          setStatus('running');
        } else if (parsed.status === 'break' && parsed.breakEndAtMs) {
          const left = Math.max(0, Math.ceil((parsed.breakEndAtMs - Date.now()) / 1000));
          if (left > 0) {
            breakEndAtRef.current = parsed.breakEndAtMs;
            setBreakRemainingSec(left);
            setStatus('break');
          } else {
            setStatus('idle');
          }
        } else if (parsed.status === 'paused') {
          setElapsedSec(parsed.elapsedSec || 0);
          setStatus('paused');
        }
      }
    } catch {
      // Abaikan jika JSON rusak
    } finally {
      setHydrated(true);
    }
  }, []);

  // Simpan state timer ke localStorage
  useEffect(() => {
    if (!hydrated) return;
    const payload: PersistedState = {
      status,
      elapsedSec,
      startedAtMs: status === 'running' ? startedAtRef.current : null,
      breakRemainingSec,
      breakEndAtMs: status === 'break' ? breakEndAtRef.current : null,
      projectId,
      projectTitle,
      taskId,
      taskTitle,
      track,
      nudgeShown,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Abaikan kuota penuh
    }
  }, [
    hydrated,
    status,
    elapsedSec,
    breakRemainingSec,
    projectId,
    projectTitle,
    taskId,
    taskTitle,
    track,
    nudgeShown,
  ]);

  // Tick timer berbasis timestamp (anti-drift saat tab diminimize)
  useEffect(() => {
    if (status !== 'running' && status !== 'break') return;

    const id = window.setInterval(() => {
      if (status === 'running' && startedAtRef.current) {
        const nextSec = Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000));
        setElapsedSec(nextSec);
        if (nextSec >= NUDGE_SECONDS && !nudgeShown) {
          setNudgeShown(true);
          if (
            typeof Notification !== 'undefined' &&
            Notification.permission === 'granted' &&
            document.hidden
          ) {
            new Notification('Focus Menu · Check-in 25 Menit', {
              body: 'Minum air sejenak atau lanjutkan jika masih nyaman dalam flow.',
            });
          }
        }
      } else if (status === 'break' && breakEndAtRef.current) {
        const left = Math.max(0, Math.ceil((breakEndAtRef.current - Date.now()) / 1000));
        setBreakRemainingSec(left);
        if (left <= 0) {
          breakEndAtRef.current = null;
          setStatus('idle');
          showToast('Istirahat selesai! Siap lanjut langkah berikutnya.');
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification('Istirahat Selesai', {
              body: 'Kembali perlahan ke Focus Menu saat sudah siap.',
            });
          }
        }
      }
    }, 250);

    return () => window.clearInterval(id);
  }, [status, nudgeShown, showToast]);

  // Sinkronkan timer ke judul tab browser
  useEffect(() => {
    if (status === 'running') {
      document.title = `${formatHMS(elapsedSec)} · ${projectTitle || 'Focus Menu'}`;
    } else if (status === 'paused') {
      document.title = `⏸ ${formatHMS(elapsedSec)} · Focus Menu`;
    } else if (status === 'break') {
      document.title = `Istirahat ${formatHMS(breakRemainingSec)} · Focus Menu`;
    } else {
      document.title = 'Focus Menu';
    }
  }, [status, elapsedSec, breakRemainingSec, projectTitle]);

  // Kirim state ke slot Pitterpat WASM (jika terpasang)
    useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('pitterpat:state', { detail: { status, animal, coatIndex } })
    );
  }, [status, animal, coatIndex]);

  // Web Audio API (Focus Sound)
  const stopAudio = useCallback(() => {
    activeNodesRef.current.forEach((n) => {
      try {
        n.stop?.();
      } catch {
        // sudah berhenti
      }
      try {
        n.disconnect?.();
      } catch {
        // sudah terputus
      }
    });
    activeNodesRef.current = [];
  }, []);

  useEffect(() => {
    stopAudio();
    if (soundType === 'off' || status !== 'running') return;

    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtor();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const gain = ctx.createGain();
    gain.gain.value = volume * 0.45;
    gain.connect(ctx.destination);
    gainNodeRef.current = gain;

    const created: { stop?: () => void; disconnect?: () => void }[] = [gain];

    if (soundType === 'brown' || soundType === 'rain') {
      const bufferSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);

      if (soundType === 'brown') {
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 3.2;
        }
      } else {
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.95 * b2 + white * 0.048;
          data[i] = (b0 + b1 + b2 + white * 0.14) * 0.6;
        }
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = soundType === 'brown' ? 340 : 1200;

      src.connect(filter);
      filter.connect(gain);
      src.start();
      created.push(src, filter);
    } else if (soundType === 'drone') {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      filter.connect(gain);
      created.push(filter);

      [110, 164.81, 220].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const subGain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        subGain.gain.value = idx === 0 ? 0.25 : 0.14;
        osc.connect(subGain);
        subGain.connect(filter);
        osc.start();
        created.push(osc, subGain);
      });
    }

    activeNodesRef.current = created;
    return () => stopAudio();
  }, [soundType, status, stopAudio]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = volume * 0.45;
    }
  }, [volume]);

    const setAnimal = useCallback((nextAnimal: string) => {
    setAnimalState(nextAnimal);
    setCoatIndexState(0);
    try {
      localStorage.setItem(ANIMAL_KEY, nextAnimal);
      localStorage.setItem(COAT_IDX_KEY, '0');
    } catch {
      // Abaikan
    }
  }, []);

  const setCoatIndex = useCallback((nextIdx: number) => {
    setCoatIndexState(nextIdx);
    try {
      localStorage.setItem(COAT_IDX_KEY, String(nextIdx));
    } catch {
      // Abaikan
    }
  }, []);

  const setPitterpatCatalog = useCallback(
    (catalog: { animals: PetOption[]; coats: CoatOption[]; activeAnimal?: string }) => {
      if (catalog.animals?.length) setAvailableAnimals(catalog.animals);
      if (catalog.coats?.length) setAvailableCoats(catalog.coats);
    },
    []
  );

  const setTarget = useCallback(
    (target: {
      projectId: string;
      projectTitle: string;
      taskId?: string;
      taskTitle?: string;
      track: TrackType;
    }) => {
      setProjectId(target.projectId);
      setProjectTitle(target.projectTitle);
      setTaskId(target.taskId || '');
      setTaskTitle(target.taskTitle || '');
      setTrack(target.track);
    },
    []
  );

  const start = useCallback(() => {
    startedAtRef.current = Date.now();
    breakEndAtRef.current = null;
    setElapsedSec(0);
    setBreakRemainingSec(0);
    setNudgeShown(false);
    setStatus('running');
  }, []);

  const pause = useCallback(() => {
    if (status === 'running' && startedAtRef.current) {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)));
      startedAtRef.current = null;
      setStatus('paused');
    }
  }, [status]);

  const resume = useCallback(() => {
    if (status === 'paused') {
      startedAtRef.current = Date.now() - elapsedSec * 1000;
      setStatus('running');
    }
  }, [status, elapsedSec]);

  const togglePlayPause = useCallback(() => {
    if (status === 'running') pause();
    else if (status === 'paused') resume();
    else if (status === 'idle') start();
  }, [status, pause, resume, start]);

  const startBreak = useCallback(() => {
    const breakSec = Math.max(10, Math.round(elapsedSec / 5));
    startedAtRef.current = null;
    breakEndAtRef.current = Date.now() + breakSec * 1000;
    setBreakRemainingSec(breakSec);
    setStatus('break');
  }, [elapsedSec]);

  const openLogout = useCallback(() => {
    if (status === 'running' && startedAtRef.current) {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)));
      startedAtRef.current = null;
      setStatus('paused');
    }
    setLogoutOpen(true);
  }, [status]);

  const closeLogout = useCallback(() => {
    setLogoutOpen(false);
  }, []);

  const discardSession = useCallback(() => {
    startedAtRef.current = null;
    breakEndAtRef.current = null;
    setElapsedSec(0);
    setBreakRemainingSec(0);
    setNudgeShown(false);
    setStatus('idle');
    setLogoutOpen(false);
    showToast('Sesi dibatalkan.');
  }, [showToast]);

  const saveSession = useCallback(
    async (input: SaveSessionInput): Promise<string | null> => {
      if (!userId) return 'Sesi login tidak ditemukan. Silakan masuk kembali.';

      const minutesToSave = Math.max(1, Math.round(elapsedSec / 60));
      const today = getTodayYMD();

      const { error: sessErr } = await supabase.from('focus_sessions').insert({
        user_id: userId,
        project_id: projectId || null,
        task_id: taskId || null,
        track,
        session_date: today,
        minutes: minutesToSave,
        note: input.note.trim(),
      });

      if (sessErr) return `Gagal menyimpan sesi: ${sessErr.message}`;

      if (taskId) {
        const { data: taskRow } = await supabase
          .from('tasks')
          .select('minutes')
          .eq('id', taskId)
          .single();

        const nextMinutes = ((taskRow?.minutes as number) || 0) + minutesToSave;
        const patch: { minutes: number; done?: boolean; completed_date?: string } = {
          minutes: nextMinutes,
        };
        if (input.markTaskDone) {
          patch.done = true;
          patch.completed_date = today;
        }
        await supabase.from('tasks').update(patch).eq('id', taskId);
      }

      if (projectId) {
        const updateProj: {
          last_touched_date: string;
          breadcrumbs?: Record<string, { text: string; path: string }>;
        } = { last_touched_date: today };

        if (input.nextBreadcrumb.trim()) {
          const { data: projRow } = await supabase
            .from('projects')
            .select('breadcrumbs')
            .eq('id', projectId)
            .single();
          const currentBc = (projRow?.breadcrumbs || {}) as Record<
            string,
            { text: string; path: string }
          >;
          updateProj.breadcrumbs = {
            ...currentBc,
            [track]: {
              text: input.nextBreadcrumb.trim(),
              path: currentBc[track]?.path || '',
            },
          };
        }

        await supabase.from('projects').update(updateProj).eq('id', projectId);
      }

      setLogoutOpen(false);
      setNudgeShown(false);

      if (input.startBreakAfter) {
        startBreak();
        showToast(`Tersimpan (${minutesToSave}m)! Selamat istirahat.`);
      } else {
        startedAtRef.current = null;
        breakEndAtRef.current = null;
        setElapsedSec(0);
        setBreakRemainingSec(0);
        setStatus('idle');
        showToast(`Sesi tersimpan (+${minutesToSave}m).`);
      }

 // Sinkronkan cache SWR di latar belakang (Summary, Focus Menu, Flowmodoro, Detail Proyek)
      mutate(`focus_sessions:${userId}`);
      if (projectId || taskId) mutate(`projects:${userId}`);
      if (taskId) mutate(`tasks:${userId}`);

      return null;
    },
    [userId, elapsedSec, supabase, projectId, taskId, track, startBreak, showToast]
  );

  const registerPitterpatCanvas = useCallback((canvas: HTMLCanvasElement | null) => {
    pitterpatCanvasRef.current = canvas;
  }, []);

  // Update DOM di dalam Document PiP window setiap state berubah
  useEffect(() => {
    const win = pipWinRef.current;
    if (!win || win.closed) return;

    const timerEl = win.document.getElementById('pip-timer');
    const statusEl = win.document.getElementById('pip-status');
    const projEl = win.document.getElementById('pip-project');
    const toggleBtn = win.document.getElementById('pip-toggle');

    if (timerEl) {
      timerEl.textContent =
        status === 'break' ? formatHMS(breakRemainingSec) : formatHMS(elapsedSec);
    }
    if (statusEl) {
      statusEl.textContent =
        status === 'running'
          ? 'SEDANG FOKUS'
          : status === 'paused'
          ? 'JEDA'
          : status === 'break'
          ? 'ISTIRAHAT'
          : 'SIAP';
    }
    if (projEl) {
      projEl.textContent = projectTitle || 'Fokus Bebas';
    }
    if (toggleBtn) {
      toggleBtn.textContent =
        status === 'running' ? 'Jeda' : status === 'paused' ? 'Lanjut' : 'Mulai';
    }
  }, [status, elapsedSec, breakRemainingSec, projectTitle]);

  // Loop copy frame canvas asli Pitterpat WASM ke PiP (jika tersedia)
  useEffect(() => {
    if (!pipActive) return;

    const drawLoop = () => {
      const srcCanvas = pitterpatCanvasRef.current;
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

      // Jalur Document PiP mirror canvas
      const win = pipWinRef.current;
      if (win && !win.closed) {
        const dest = win.document.getElementById(
          'pip-pitterpat-canvas'
        ) as HTMLCanvasElement | null;
        if (dest) {
          const ctx = dest.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, dest.width, dest.height);
                        if (srcCanvas && srcCanvas.width > 0 && srcCanvas.height > 0) {
              dest.style.display = 'block';
              // Pangkas ruang transparan di sekeliling hewan agar tampil lebih besar
              const sx = srcCanvas.width * 0.22;
              const sy = srcCanvas.height * 0.22;
              const sw = srcCanvas.width * 0.56;
              const sh = srcCanvas.height * 0.62;
              ctx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, dest.width, dest.height);
            } else {
              dest.style.display = 'none';
            }
          }
        }
      }

      // Jalur fallback Video PiP canvas
      const fbCanvas = fallbackCanvasRef.current;
      if (fbCanvas) {
        const ctx = fbCanvas.getContext('2d');
        if (ctx) {
          const st = stateRef.current;
          ctx.fillStyle = isDark ? '#14171D' : '#F7F5F0';
          ctx.fillRect(0, 0, fbCanvas.width, fbCanvas.height);

          ctx.fillStyle = isDark ? '#9CA3AF' : '#6B7280';
          ctx.font = 'bold 18px sans-serif';
          ctx.fillText(
            st.status === 'running'
              ? 'SEDANG FOKUS'
              : st.status === 'paused'
              ? 'JEDA'
              : st.status === 'break'
              ? 'ISTIRAHAT'
              : 'SIAP',
            28,
            52
          );

          ctx.fillStyle = isDark ? '#F3F4F6' : '#1E1E24';
          ctx.font = 'bold 64px monospace';
          ctx.fillText(
            st.status === 'break'
              ? formatHMS(st.breakRemainingSec)
              : formatHMS(st.elapsedSec),
            28,
            132
          );

          ctx.fillStyle = isDark ? '#D1D5DB' : '#374151';
          ctx.font = '20px sans-serif';
          const title = (st.projectTitle || 'Fokus Bebas').slice(0, 26);
          ctx.fillText(title, 28, 178);

          if (srcCanvas && srcCanvas.width > 0 && srcCanvas.height > 0) {
            ctx.drawImage(srcCanvas, fbCanvas.width - 132, 70, 108, 108);
          }
        }
      }

      pipRafRef.current = window.requestAnimationFrame(drawLoop);
    };

    pipRafRef.current = window.requestAnimationFrame(drawLoop);
    return () => {
      if (pipRafRef.current) window.cancelAnimationFrame(pipRafRef.current);
    };
    }, [pipActive, status, elapsedSec, breakRemainingSec, projectTitle]);

  const togglePiP = useCallback(async () => {
    setPipError('');

    // Tutup jika sedang aktif
    if (pipWinRef.current && !pipWinRef.current.closed) {
      pipWinRef.current.close();
      pipWinRef.current = null;
      setPipActive(false);
      return;
    }
    if (document.pictureInPictureElement) {
      await document.exitPictureInPicture().catch(() => {});
      setPipActive(false);
      return;
    }

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const docPip = (window as unknown as { documentPictureInPicture?: DocPipApi })
      .documentPictureInPicture;

    // 1. Jalur Utama: Document Picture-in-Picture (interaktif)
    if (docPip) {
      try {
                const win = await docPip.requestWindow({ width: 340, height: 215 });
        pipWinRef.current = win;

        const bg = isDark ? '#14171D' : '#F7F5F0';
        const fg = isDark ? '#F3F4F6' : '#1E1E24';
        const muted = isDark ? '#9CA3AF' : '#6B7280';
        const pill = isDark ? '#242933' : '#EAE6DD';

        win.document.body.style.cssText = `
          margin:0; padding:16px; height:100vh; box-sizing:border-box;
          display:flex; flex-direction:column; justify-content:space-between;
          background:${bg}; color:${fg}; font-family:system-ui,sans-serif;
        `;

        win.document.body.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <div>
              <div id="pip-status" style="font-size:11px;font-weight:700;letter-spacing:0.08em;color:${muted};"></div>
              <div id="pip-timer" style="font-size:40px;font-weight:700;font-variant-numeric:tabular-nums;font-family:monospace;line-height:1.1;margin-top:4px;"></div>
              <div id="pip-project" style="font-size:12px;color:${muted};margin-top:4px;max-width:190px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></div>
            </div>
            <canvas id="pip-pitterpat-canvas" width="120" height="120" style="display:none;flex-shrink:0;"></canvas>
          </div>
          <div style="display:flex;gap:8px;margin-top:12px;">
            <button id="pip-toggle" style="flex:1;border:0;border-radius:999px;padding:9px 14px;font-weight:600;font-size:12px;cursor:pointer;background:#2563EB;color:#fff;">Jeda</button>
            <button id="pip-park" style="flex:1;border:0;border-radius:999px;padding:9px 14px;font-weight:600;font-size:12px;cursor:pointer;background:${pill};color:${fg};">Park</button>
          </div>
        `;

        win.document.getElementById('pip-toggle')?.addEventListener('click', () => {
          togglePlayPause();
        });
        win.document.getElementById('pip-park')?.addEventListener('click', () => {
          openLogout();
          window.focus();
        });
        win.addEventListener('pagehide', () => {
          pipWinRef.current = null;
          setPipActive(false);
        });

        setPipActive(true);
        return;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal membuka Document PiP';
        setPipError(msg);
      }
    }

    // 2. Fallback: Canvas-to-Video PiP
    try {
      const fbCanvas = fallbackCanvasRef.current;
      const fbVideo = fallbackVideoRef.current;
      if (!fbCanvas || !fbVideo || !('captureStream' in fbCanvas)) {
        setPipError('Browser ini belum mendukung Picture-in-Picture.');
        return;
      }

      const stream = (
        fbCanvas as HTMLCanvasElement & { captureStream: (fps?: number) => MediaStream }
      ).captureStream(10);
      fbVideo.srcObject = stream;
      await fbVideo.play();
      await fbVideo.requestPictureInPicture();

      const onLeave = () => {
        setPipActive(false);
        fbVideo.removeEventListener('leavepictureinpicture', onLeave);
      };
      fbVideo.addEventListener('leavepictureinpicture', onLeave);
      setPipActive(true);
    } catch {
      setPipError('PiP tidak dapat dibuka di browser ini (gunakan Chrome/Edge terbaru).');
    }
  }, [togglePlayPause, openLogout]);

  return (
    <FlowmodoroContext.Provider
      value={{
        userId,
        status,
        elapsedSec,
        breakRemainingSec,
        projectId,
        projectTitle,
        taskId,
        taskTitle,
        track,
        animal,
        coatIndex,
        availableAnimals,
        availableCoats,
        setAnimal,
        setCoatIndex,
        setPitterpatCatalog,
        soundType,
        volume,
        nudgeShown,
        logoutOpen,
        pipActive,
        pipError,
        toastMsg,
        setTarget,
        setSoundType,
        setVolume,
        start,
        pause,
        resume,
        togglePlayPause,
        startBreak,
        openLogout,
        closeLogout,
        discardSession,
        saveSession,
        dismissNudge: () => setNudgeShown(false),
        togglePiP,
        registerPitterpatCanvas,
        showToast,
      }}
    >
      {children}

      {/* Elemen tersembunyi untuk fallback Video PiP */}
      <canvas ref={fallbackCanvasRef} width={480} height={220} className="hidden" />
      <video ref={fallbackVideoRef} muted playsInline className="hidden" />

      {/* Toast Global Ringan */}
      {toastMsg && (
        <div
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full text-xs font-semibold shadow-md"
          style={{ backgroundColor: 'var(--text-primary)', color: 'var(--bg-main)' }}
        >
          {toastMsg}
        </div>
      )}
    </FlowmodoroContext.Provider>
  );
}
'use client';

import { useEffect, useState } from 'react';
import { Bell, BellOff, Send } from 'lucide-react';

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushNotificationPanel() {
  const [supported, setSupported] = useState(true);
  const [subscribed, setSubscribed] = useState(false);
  const [needsIosInstall, setNeedsIosInstall] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const canPush =
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window;

    const ua = navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua);
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;

    if (isIos && !isStandalone) {
      setNeedsIosInstall(true);
    }

    if (!canPush) {
      setSupported(false);
      return;
    }

    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setSubscribed(Boolean(sub)))
      .catch(() => setSupported(false));
  }, []);

  async function handleEnable() {
    setBusy(true);
    setFeedback(null);
    try {
      if (!VAPID_PUBLIC_KEY) {
        setFeedback({ kind: 'err', text: 'NEXT_PUBLIC_VAPID_PUBLIC_KEY belum diisi.' });
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setFeedback({ kind: 'err', text: 'Izin notifikasi ditolak di browser/HP.' });
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      const sub =
        existing ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
        }));

      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub.toJSON()),
      });

      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ kind: 'err', text: json.error || 'Gagal menyimpan subscription.' });
        return;
      }

      setSubscribed(true);
      setFeedback({ kind: 'ok', text: 'Notifikasi berhasil diaktifkan di perangkat ini.' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat mengaktifkan push.';
      setFeedback({ kind: 'err', text: msg });
    } finally {
      setBusy(false);
    }
  }

  async function handleDisable() {
    setBusy(true);
    setFeedback(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch('/api/push/subscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setSubscribed(false);
      setFeedback({ kind: 'ok', text: 'Notifikasi perangkat ini dinonaktifkan.' });
    } catch {
      setFeedback({ kind: 'err', text: 'Gagal menonaktifkan notifikasi.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleTest() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/push/test', { method: 'POST' });
      const json = (await res.json()) as { sent?: number; failed?: number; error?: string };
      if (!res.ok) {
        setFeedback({ kind: 'err', text: json.error || 'Gagal mengirim tes notifikasi.' });
        return;
      }
      setFeedback({
        kind: 'ok',
        text: `Tes terkirim ke ${json.sent ?? 0} perangkat (gagal: ${json.failed ?? 0}).`,
      });
    } catch {
      setFeedback({ kind: 'err', text: 'Gagal menghubungi endpoint tes.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="rounded-[20px] p-6 flex flex-col gap-4"
      style={{ backgroundColor: 'var(--surface-card)', boxShadow: 'var(--shadow-card)' }}
    >
      <div>
        <h2 className="font-bold text-base">Push Notification</h2>
        <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
          Pengingat fokus &amp; tenggat langsung di perangkat yang sudah mengaktifkan izin.
        </p>
      </div>

      {needsIosInstall && (
        <div
          className="rounded-2xl p-3.5 text-xs font-semibold"
          style={{ backgroundColor: 'var(--urgency-bg)', color: 'var(--urgency-text)' }}
        >
          Di iPhone/iPad (iOS 16.4+), ketuk tombol Share → <strong>Add to Home Screen</strong> dulu,
          lalu buka aplikasi dari layar utama untuk mengaktifkan Push Notification.
        </div>
      )}

      {!supported ? (
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Browser/mode saat ini belum mendukung Web Push API (gunakan Chrome/Edge, atau mode PWA di iOS).
        </p>
      ) : (
        <div className="flex items-center gap-2.5 flex-wrap">
          {!subscribed ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleEnable}
              className="px-4 py-2.5 rounded-full text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <Bell className="w-4 h-4" />
              {busy ? 'Memproses...' : 'Aktifkan Notifikasi'}
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handleTest}
                className="px-4 py-2.5 rounded-full text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Send className="w-4 h-4" />
                {busy ? 'Mengirim...' : 'Kirim Tes Notifikasi'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleDisable}
                className="px-4 py-2.5 rounded-full text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                style={{ backgroundColor: 'var(--surface-pill)' }}
              >
                <BellOff className="w-4 h-4" />
                Nonaktifkan
              </button>
            </>
          )}
        </div>
      )}

      {feedback && (
        <div
          className="text-xs font-semibold px-3.5 py-2.5 rounded-xl"
          style={{
            backgroundColor:
              feedback.kind === 'ok' ? 'var(--accent-verbal-soft)' : 'var(--urgency-bg)',
            color: feedback.kind === 'ok' ? 'var(--accent-verbal)' : 'var(--urgency-text)',
          }}
        >
          {feedback.text}
        </div>
      )}
    </div>
  );
}
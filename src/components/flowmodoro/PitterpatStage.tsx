'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useFlowmodoro } from './FlowmodoroProvider';

const PITTERPAT_IFRAME_SRC = '/pitterpat/index.html?embed=1';

export function PitterpatStage({ compact = false }: { compact?: boolean }) {
  const {
    status,
    animal,
    coatIndex,
    registerPitterpatCanvas,
    setPitterpatCatalog,
  } = useFlowmodoro();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const obsRef = useRef<MutationObserver | null>(null);
  const [loaded, setLoaded] = useState(false);

  const sendStateToIframe = useCallback(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'pitterpat:state', status, animal, coatIndex },
      window.location.origin
    );
  }, [status, animal, coatIndex]);

  const bindCanvasFromIframe = useCallback(() => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc) return;

    const attach = () => {
      const c = doc.querySelector('#big') as HTMLCanvasElement | null;
      if (c) registerPitterpatCanvas(c);
    };

    attach();
    obsRef.current?.disconnect();

    const target = doc.getElementById('stage') || doc.body;
    if (target) {
      const obs = new MutationObserver(attach);
      obs.observe(target, { childList: true, subtree: true });
      obsRef.current = obs;
    }
  }, [registerPitterpatCanvas]);

  const handleIframeLoad = useCallback(() => {
    setLoaded(true);
    bindCanvasFromIframe();
    sendStateToIframe();
  }, [bindCanvasFromIframe, sendStateToIframe]);

  useEffect(() => {
    if (compact) return;
    const doc = iframeRef.current?.contentDocument;
    if (doc && doc.readyState === 'complete' && doc.getElementById('stage')) {
      handleIframeLoad();
    }
  }, [compact, handleIframeLoad]);

  useEffect(() => {
    if (compact) return;
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if (e.data?.type === 'pitterpat:ready') {
        setLoaded(true);
        bindCanvasFromIframe();
        sendStateToIframe();
      } else if (e.data?.type === 'pitterpat:catalog') {
        setPitterpatCatalog({
          animals: e.data.animals || [],
          coats: e.data.coats || [],
          activeAnimal: e.data.activeAnimal,
        });
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [compact, bindCanvasFromIframe, sendStateToIframe, setPitterpatCatalog]);

  useEffect(() => {
    if (compact || !loaded) return;
    sendStateToIframe();
  }, [compact, loaded, sendStateToIframe]);

  useEffect(() => {
    if (compact) return;
    return () => {
      obsRef.current?.disconnect();
      registerPitterpatCanvas(null);
    };
  }, [compact, registerPitterpatCanvas]);

  if (compact) {
    return (
      <div
        data-pitterpat-slot="mini"
        data-timer-status={status}
        data-animal={animal}
        className="w-8 h-8 rounded-full grid place-items-center shrink-0 overflow-hidden"
        style={{ backgroundColor: 'var(--surface-secondary)' }}
        aria-label={`Status timer: ${status}`}
      >
        <span
          className={`w-2.5 h-2.5 rounded-full ${status === 'running' ? 'animate-pulse' : ''}`}
          style={{
            backgroundColor:
              status === 'running'
                ? 'var(--accent-primary)'
                : status === 'break'
                ? 'var(--accent-verbal)'
                : 'var(--urgency-text)',
          }}
        />
      </div>
    );
  }

  return (
    <div
      className="relative rounded-2xl overflow-hidden mx-auto w-full max-w-[320px] h-[180px]"
      style={{ backgroundColor: 'var(--surface-secondary)' }}
    >
      <iframe
        ref={iframeRef}
        src={PITTERPAT_IFRAME_SRC}
        title="Pitterpat WASM"
        onLoad={handleIframeLoad}
        className="w-full h-full border-0 bg-transparent"
      />
      {!loaded && (
        <div
          className="absolute inset-0 grid place-items-center text-xs font-semibold pointer-events-none"
          style={{ color: 'var(--text-muted)' }}
        >
          Memuat Pitterpat...
        </div>
      )}
    </div>
  );
}
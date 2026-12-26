import HanziWriter from 'hanzi-writer';
import { useEffect, useRef, useState } from 'react';
import { useActiveTheme } from '../../../shared/theme';
import { strokeStore } from '../data/strokes';
import type { WriteMode } from '../domain/writing';
import { deviceWord } from '../../../shared/layout';

export interface WriteResult {
  char: string;
  mistakes: number;
  strokes: number;
}

type LoadState = 'loading' | 'ready' | 'offline' | 'missing';

const cssVar = (name: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

/**
 * One character on a 田 grid with Hanzi Writer (phase 13).
 * watch: the stroke order animates (again with `replay`). guided: trace over the grey character.
 * free: write on the empty grid; a stroke failed 3 times shows a hint; at the end the character shows.
 * `onDone` gets the mistakes once the character is written (guided and free).
 */
export function CharWriter({ char, mode, size, replay = 0, onDone }: { char: string; mode: WriteMode; size: number; replay?: number; onDone?: (r: WriteResult) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const writer = useRef<HanziWriter | null>(null);
  const done = useRef(onDone);
  const [state, setState] = useState<LoadState>('loading');
  const theme = useActiveTheme();

  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let alive = true;
    el.innerHTML = '';
    setState('loading');
    let strokes = 0;
    const w = HanziWriter.create(el, char, {
      width: size, height: size, padding: Math.round(size * 0.06),
      showOutline: mode !== 'free',
      showCharacter: mode === 'watch',
      strokeColor: cssVar('--ink', '#1d1b17'),
      outlineColor: cssVar('--line-strong', '#cdc3b2'),
      highlightColor: cssVar('--accent', '#5b8c46'),
      drawingColor: cssVar('--accent-chinese', '#b0663c'),
      drawingWidth: Math.max(12, Math.round(size / 18)),
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 250,
      charDataLoader: (c, onLoad, onError) => {
        strokeStore.load(c)
          .then((data) => {
            if (!alive) return;
            if (data) {
              strokes = data.strokes.length;
              setState('ready');
              onLoad(data);
            } else {
              setState('missing');
              onError('missing');
            }
          })
          .catch((e) => {
            if (!alive) return;
            setState('offline');
            onError(e);
          });
      },
      onLoadCharDataError: () => undefined,
    });
    writer.current = w;
    if (mode === 'watch') void w.animateCharacter();
    else {
      void w.quiz({
        showHintAfterMisses: 3,
        onComplete: ({ totalMistakes }) => {
          if (!alive) return;
          if (mode === 'free') void w.showOutline();
          done.current?.({ char, mistakes: totalMistakes, strokes });
        },
      });
    }
    return () => {
      alive = false;
      w.cancelQuiz();
      writer.current = null;
      el.innerHTML = '';
    };
  }, [char, mode, size]);

  // Light/dark switched while writing: recolour in place, keeping the strokes already drawn.
  useEffect(() => {
    const w = writer.current;
    if (!w) return;
    void w.updateColor('strokeColor', cssVar('--ink', '#1d1b17'));
    void w.updateColor('outlineColor', cssVar('--line-strong', '#cdc3b2'));
    void w.updateColor('highlightColor', cssVar('--accent', '#5b8c46'));
    void w.updateColor('drawingColor', cssVar('--accent-chinese', '#b0663c'));
  }, [theme]);

  useEffect(() => {
    if (replay > 0 && mode === 'watch' && state === 'ready') void writer.current?.animateCharacter();
  }, [replay, mode, state]);

  return (
    <div className="char-writer" style={{ width: size, height: size }}>
      <div ref={box} className="char-writer-canvas" lang="zh-CN" aria-label={`Escribir ${char}`} />
      {state === 'offline' && <p className="char-writer-msg">Sin conexión: los trazos de «{char}» aún no están en este {deviceWord()}. Se descargan solos la próxima vez que haya red.</p>}
      {state === 'missing' && <p className="char-writer-msg">No hay trazos para «{char}».</p>}
    </div>
  );
}

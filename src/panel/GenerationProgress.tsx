import React, { useEffect, useRef, useState } from 'react';
import { generationProgress, type GenerationPhase } from './progress.mjs';

/**
 * Gauge bar with a live percentage and a cross-fading status line above it.
 * The percent comes from the real phase plus time spent in it (see progress.mjs).
 */
export function GenerationProgress({ phase }: { phase: { name: GenerationPhase; since: number } }) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    let frame = 0;
    let last = 0;
    const tick = (t: number) => {
      if (t - last > 90) {
        last = t;
        setNow(t);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const { percent, label } = generationProgress(phase.name, Math.max(0, now - phase.since));

  // Keep the previous label for one fade so the two lines cross-fade.
  const [labels, setLabels] = useState<{ current: string; previous: string | null; key: number }>({
    current: label,
    previous: null,
    key: 0,
  });
  const latest = useRef(label);
  useEffect(() => {
    if (label === latest.current) return;
    latest.current = label;
    setLabels((l) => ({ current: label, previous: l.current, key: l.key + 1 }));
  }, [label]);

  return (
    <div className="gen-progress">
      <div className="gen-progress__head">
        <div className="gen-progress__label" aria-live="polite">
          {labels.previous && (
            <span
              key={`out-${labels.key}`}
              className="gen-progress__text is-out"
              onAnimationEnd={() => setLabels((l) => ({ ...l, previous: null }))}
              aria-hidden="true"
            >
              {labels.previous}
            </span>
          )}
          <span key={`in-${labels.key}`} className="gen-progress__text is-in">
            {labels.current}
          </span>
        </div>
        <span className="gen-progress__percent">{percent}%</span>
      </div>
      <div
        className="gen-progress__track"
        role="progressbar"
        aria-label="카드 만드는 진행률"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className="gen-progress__fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

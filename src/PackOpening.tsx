import React, { useEffect, useRef, useState } from 'react';
import { BoosterPack } from './SealedPack';
import { CARD_HEIGHT, CARD_WIDTH, renderCard } from './card-renderer.mjs';
import { zetaLogoUrl } from './zeta-logo';
import { PACK_TIMELINE, packPhases, type PackPhase } from './pack/timeline.mjs';
import type { HoloCardData } from './HoloCard';
import './pack.css';

function loadImage(src: string) {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => img);
}

/**
 * The pack-opening show: the top seal tears off, the card (back side) slides up
 * out of the pack, the empty pack drops away and the card flips to its front.
 * Calls `onDone` at the end; clicking skips ahead. Reduced motion skips it.
 */
export function PackOpening({ card, onDone }: { card: HoloCardData; onDone: () => void }) {
  const front = useRef<HTMLCanvasElement>(null);
  const back = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<PackPhase>('sealed');
  const [drawn, setDrawn] = useState(false);
  const done = useRef(false);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    onDone();
  };

  // Draw both faces before the show starts so the flip reveals the real card.
  useEffect(() => {
    let cancelled = false;
    Promise.all([loadImage(card.imageUrl), loadImage(zetaLogoUrl), document.fonts.ready])
      .then(([art, logo]) => {
        if (cancelled || !front.current || !back.current) return;
        renderCard(front.current.getContext('2d')!, art, card, 'front', logo);
        renderCard(back.current.getContext('2d')!, art, card, 'back', logo);
        setDrawn(true);
      })
      .catch(() => !cancelled && finish());
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card]);

  useEffect(() => {
    if (!drawn) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timers = packPhases(reduced).map(({ phase: next, at }) =>
      window.setTimeout(() => (next === 'done' ? finish() : setPhase(next)), at),
    );
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawn]);

  // Every phase reached so far stays applied (has-tearing has-emerging …).
  const order = PACK_TIMELINE.map((p) => p.phase as PackPhase);
  const reached = order.slice(0, order.indexOf(phase) + 1).map((p) => `has-${p}`);

  return (
    <div
      className={['pack-stage', `is-${phase}`, ...reached].join(' ')}
      onClick={finish}
      role="button"
      tabIndex={0}
      aria-label="카드팩을 여는 중 · 누르면 건너뛰기"
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && finish()}
    >
      <div className="pack-stage__card">
        <div className="pack-stage__flip">
          <canvas ref={back} className="pack-stage__back" width={CARD_WIDTH} height={CARD_HEIGHT} />
          <canvas
            ref={front}
            className="pack-stage__front"
            width={CARD_WIDTH}
            height={CARD_HEIGHT}
          />
        </div>
      </div>
      <BoosterPack className="pack-stage__pack" />
      <span className="pack-stage__flash" aria-hidden="true" />
    </div>
  );
}

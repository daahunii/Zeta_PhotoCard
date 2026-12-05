import React, { useEffect, useRef, useState } from 'react';
import { zetaLogoUrl } from './zeta-logo';
import { CARD_WIDTH, CARD_HEIGHT, renderCard, type CardModel } from './card-renderer.mjs';
import { createHoloController, type HoloController } from './holo/controller';
import { etchTile, foilMask, glitterTile, zetaGlyphFrom } from './holo/textures';
import { shareCard } from './share.mjs';
import './holo/holo.css';

export interface HoloCardData extends CardModel {
  imageUrl: string;
}

function loadImage(src: string) {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => img);
}

/** File name with letters (any language), digits, spaces, dot, dash, underscore only. */
function fileName(card: HoloCardData) {
  const base = [card.characterName, card.serial, card.rarity, card.title]
    .filter(Boolean)
    .join('_')
    .replace(/[^\p{L}\p{N} ._-]/gu, '')
    .trim();
  return `${base || 'zeta-photocard'}_앞면.png`;
}

/**
 * A collected card with the moving holographic foil.
 * Hover to tilt, click to bring it to the centre (one full turn the first time),
 * flip to see the back, save the front as PNG. `showcase` plays the 4-second
 * self-tilt once on mount (used right after opening a pack).
 */
export function HoloCard({ card, showcase = false }: { card: HoloCardData; showcase?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const move = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const back = useRef<HTMLCanvasElement>(null);
  const controller = useRef<HoloController | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [shareNote, setShareNote] = useState('');
  const [sharing, setSharing] = useState(false);
  // PNG of the front, made once in idle time after drawing (toBlob takes seconds on
  // a 1260×1760 canvas). Share and save use it, so a click acts right away and the
  // browser's "user just clicked" window for the share sheet is not used up.
  const png = useRef<Promise<Blob | null> | null>(null);

  // Draw both faces and build the seed-based textures.
  useEffect(() => {
    let cancelled = false;
    setReady(false);
    Promise.all([loadImage(card.imageUrl), loadImage(zetaLogoUrl), document.fonts.ready])
      .then(([art, logo]) => {
        if (cancelled || !front.current || !back.current || !root.current) return;
        renderCard(front.current.getContext('2d')!, art, card, 'front', logo);
        renderCard(back.current.getContext('2d')!, art, card, 'back', logo);
        const canvas = front.current;
        png.current = new Promise((resolve) => {
          const make = () => canvas.toBlob(resolve, 'image/png');
          if ('requestIdleCallback' in window) requestIdleCallback(make, { timeout: 1500 });
          else setTimeout(make, 300);
        });
        setReady(true);
        const st = root.current.style;
        st.setProperty('--glitter', `url(${glitterTile(card.seed, zetaGlyphFrom(logo))})`);
        st.setProperty('--glitter-size', '26%');
        st.setProperty('--etch', `url(${etchTile(card.seed)})`);
        st.setProperty('--etch-size', '34%');
        st.setProperty('--mask', `url(${foilMask(card.rarity)})`);
      })
      .catch(() => !cancelled && setError('카드를 그리지 못했습니다.'));
    return () => {
      cancelled = true;
    };
  }, [card]);

  useEffect(() => {
    if (!root.current || !move.current) return;
    const c = createHoloController(root.current, move.current, setZoomed);
    controller.current = c;
    if (showcase) {
      const timer = window.setTimeout(() => c.showcase(), 400);
      return () => {
        clearTimeout(timer);
        c.destroy();
      };
    }
    return () => c.destroy();
  }, [showcase]);

  useEffect(() => {
    if (!zoomed) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && controller.current?.retreat();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [zoomed]);

  async function share() {
    if (!ready || sharing || !front.current) return;
    setSharing(true);
    setShareNote('');
    try {
      const blob = await (png.current ??
        new Promise<Blob | null>((resolve) => front.current!.toBlob(resolve, 'image/png')));
      if (!blob) throw new Error('no image');
      const result = await shareCard(blob, fileName(card));
      if (result === 'copied')
        setShareNote(
          '카드 이미지를 복사했어요. 카카오톡·인스타그램·메시지 대화창에 붙여 넣어 보내세요.',
        );
      if (result === 'unsupported')
        setShareNote('이 브라우저에서는 바로 공유할 수 없어요. 카드를 저장한 뒤 보내 주세요.');
    } catch {
      setShareNote('공유할 이미지를 만들지 못했습니다.');
    } finally {
      setSharing(false);
    }
  }

  async function save() {
    if (!ready || !front.current) return;
    const canvas = front.current;
    const blob = await (png.current ??
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png')));
    if (!blob) return setError('PNG 저장에 실패했습니다.');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName(card);
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  return (
    <div className="holo-slot">
      <div
        className="holo"
        data-r={card.rarity}
        ref={root}
        // Clicks are taken on this flat box: when the card is tilted, Chrome often
        // hit-tests the 3D-rotated button as its parent, so a button handler would miss.
        // Keyboard activation of the button bubbles here too, so it runs once.
        onClick={() => controller.current?.toggleZoom()}
      >
        <div className="holo__move" ref={move}>
          <button
            type="button"
            className="holo__tilt"
            aria-label={`${card.rarity} 카드 ${zoomed ? '원래 자리로' : '크게 보기'}`}
          >
            <div className="holo__back">
              <canvas ref={back} width={CARD_WIDTH} height={CARD_HEIGHT} aria-hidden="true" />
            </div>
            <div className="holo__front">
              <canvas
                ref={front}
                width={CARD_WIDTH}
                height={CARD_HEIGHT}
                role="img"
                aria-label={`${card.characterName}, ${card.title}. "${card.quote}"`}
              />
              <div className="holo__shine" />
              <div className="holo__glare" />
            </div>
          </button>
        </div>
      </div>
      <div
        className={`holo-backdrop${zoomed ? ' on' : ''}`}
        onClick={() => controller.current?.retreat()}
      />
      <div className="card-actions">
        <button
          type="button"
          className="card-flip"
          aria-label={flipped ? '앞면 보기' : '뒷면 보기'}
          title={flipped ? '앞면 보기' : '뒷면 보기'}
          aria-pressed={flipped}
          onClick={() => setFlipped(controller.current?.flip() ?? false)}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M8 5H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3M16 5h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-3M10 3h4v18h-4z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="m17 9 3 3-3 3M7 9l-3 3 3 3"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <button
          type="button"
          className="card-save"
          disabled={!ready}
          onClick={() => void save()}
          aria-label="카드 저장"
          title="카드 저장 (PNG)"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <button
          type="button"
          className="card-share"
          aria-label="카드 공유"
          disabled={!ready || sharing}
          onClick={() => void share()}
          title="카카오톡·인스타그램·메시지 등으로 공유"
        >
          {/* Paper plane */}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5 21 3Z"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
      <p className="share-note" aria-live="polite">
        {shareNote}
      </p>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

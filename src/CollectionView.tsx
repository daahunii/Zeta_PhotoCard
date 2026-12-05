import React, { useEffect, useMemo, useState } from 'react';
import { SealedPack } from './SealedPack';
import { PackOpening } from './PackOpening';
import { HoloCard } from './HoloCard';
import { deleteCard, listCards, rarityOf, revealCard, type StoredCard } from './collection.mjs';

const RARITY_NAMES = {
  AR: 'AR · 일상 장면',
  SR: 'SR · 인물 중심',
  SAR: 'SAR · 특별한 순간',
} as const;

/** Lets every mounted view refresh after a write. */
const notifyChanged = () => window.dispatchEvent(new Event('collection-changed'));
const serialLabel = (serial: number) => `No.${String(serial).padStart(3, '0')}`;

/**
 * Object URL for a card image. Keyed by card ID: re-reading a card from IndexedDB
 * (e.g. after opening the pack) yields a new Blob object with the same content,
 * and revoking the URL then would break an image that is still loading.
 */
function useBlobUrl(blob: Blob, cardId: string) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardId]);
  return url;
}

/** A stored card: sealed pack until opened, then the holographic card. */
export function CollectedCard({
  card,
  onUpdate,
}: {
  card: StoredCard;
  onUpdate: (card: StoredCard) => void;
}) {
  const url = useBlobUrl(card.imageBlob, card.id);
  const [opening, setOpening] = useState(false);
  const [justOpened, setJustOpened] = useState(false);
  // True while the pack-opening show plays (the card is already saved as opened).
  const [unboxing, setUnboxing] = useState(false);
  const [error, setError] = useState('');
  const rarity = rarityOf(card);
  const data = useMemo(
    () =>
      url
        ? {
            imageUrl: url,
            title: card.title,
            characterName: card.characterName,
            quote: card.quote,
            date: card.date,
            serial: serialLabel(card.serial),
            rarity,
            seed: card.seed,
          }
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [url, card.id, rarity],
  );

  async function open() {
    if (opening) return;
    setOpening(true);
    try {
      const opened = await revealCard(card.id);
      setUnboxing(true);
      onUpdate(opened);
      notifyChanged();
    } catch {
      setError('개봉 정보를 저장하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setOpening(false);
    }
  }

  if (!card.opened) {
    return (
      <section className="collected">
        <SealedPack
          characterName={card.characterName}
          serial={serialLabel(card.serial)}
          opening={opening}
          onOpen={() => void open()}
        />
        {error && <p role="alert">{error}</p>}
      </section>
    );
  }

  if (unboxing && data) {
    return (
      <section className="collected">
        <PackOpening
          card={data}
          onDone={() => {
            setUnboxing(false);
            setJustOpened(true);
          }}
        />
      </section>
    );
  }

  return (
    <section className="collected">
      <span className={`rarity-label r-${rarity}`}>{RARITY_NAMES[rarity]}</span>
      {data && <HoloCard card={data} showcase={justOpened} />}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

function Thumb({ card, onClick }: { card: StoredCard; onClick: () => void }) {
  const url = useBlobUrl(card.imageBlob, card.id);
  const rarity = rarityOf(card);
  return (
    <button className={`binder-thumb r-${card.opened ? rarity : 'sealed'}`} onClick={onClick}>
      {card.opened ? (
        <img src={url} alt={card.title} loading="lazy" />
      ) : (
        <div className="sealed-thumb">✦</div>
      )}
      <strong>{card.title}</strong>
      <small>
        {card.characterName} · {serialLabel(card.serial)}
      </small>
      <small>{card.opened ? rarity : '미개봉'}</small>
    </button>
  );
}

/** Personal binder: search, view and delete collected cards. */
export function Binder() {
  const [cards, setCards] = useState<StoredCard[]>([]);
  const [selected, setSelected] = useState<StoredCard | null>(null);
  const [filter, setFilter] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const refresh = () => {
      listCards()
        .then((data) => active && setCards(data))
        .catch(() => active && setError('바인더를 읽지 못했습니다.'));
    };
    refresh();
    window.addEventListener('collection-changed', refresh);
    return () => {
      active = false;
      window.removeEventListener('collection-changed', refresh);
    };
  }, []);

  async function remove() {
    if (!selected) return;
    try {
      await deleteCard(selected.id);
      setSelected(null);
      setConfirmDelete(false);
      notifyChanged();
    } catch {
      setError('카드를 삭제하지 못했습니다.');
    }
  }

  const query = filter.trim().toLowerCase();
  const visible = cards.filter((c) =>
    `${c.characterName} ${c.title}`.toLowerCase().includes(query),
  );

  return (
    <details className="binder">
      <summary>내 바인더 · {cards.length}장</summary>
      <small>이 브라우저에 저장됩니다. 확장 프로그램을 삭제하면 사라질 수 있습니다.</small>
      <label>
        캐릭터·제목 검색
        <input value={filter} onChange={(e) => setFilter(e.target.value)} />
      </label>
      {cards.length === 0 && <p>아직 모은 카드가 없습니다.</p>}
      {cards.length > 0 && visible.length === 0 && <p>검색 결과가 없습니다.</p>}
      <div className="binder-grid">
        {visible.map((card) => (
          <Thumb
            key={card.id}
            card={card}
            onClick={() => {
              setSelected(card);
              setConfirmDelete(false);
            }}
          />
        ))}
      </div>
      {selected && (
        <>
          <button onClick={() => setSelected(null)}>선택 닫기</button>
          <CollectedCard key={selected.id} card={selected} onUpdate={setSelected} />
          {confirmDelete ? (
            <div>
              <p>이 카드를 바인더에서 삭제할까요? 삭제한 번호는 다시 쓰지 않습니다.</p>
              <button onClick={() => void remove()}>삭제 확인</button>
              <button onClick={() => setConfirmDelete(false)}>취소</button>
            </div>
          ) : (
            <button onClick={() => setConfirmDelete(true)}>카드 삭제</button>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}

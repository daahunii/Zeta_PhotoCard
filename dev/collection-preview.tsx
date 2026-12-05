/**
 * Development-only: the binder button and popup with sample cards, plus the three
 * rarities as live holo cards. Uses an earlier generated sample image; no API calls.
 * Sample cards are written to this page's IndexedDB on first load.
 */
import React from 'react';
import { createRoot } from 'react-dom/client';
import { HoloCard } from '../src/HoloCard';
import { Binder } from '../src/CollectionView';
import { issueCard, listCards, revealCard } from '../src/collection.mjs';
import '../src/style.css';
import scene from '../artifacts/gemini-smoke-test/generated.jpg?url';

const base = {
  imageUrl: scene,
  title: '비 오는 서점 앞',
  characterName: '모리',
  quote: '자, 같이 쓰자. 비 그칠 때까지 여기 있을게.',
  date: '2026.12.05',
};
const cards = (['AR', 'SR', 'SAR'] as const).map((rarity, i) => ({
  ...base,
  rarity,
  serial: `No.00${i + 1}`,
  seed: 11 + i * 13,
}));

async function seed() {
  if ((await listCards()).length) return;
  const imageBlob = await (await fetch(scene)).blob();
  const titles = ['비 오는 서점 앞', '골목의 고양이', '마지막 버스', '우산 아래'];
  const rarities = ['AR', 'SR', 'SAR', 'AR'] as const;
  for (let i = 0; i < titles.length; i++) {
    const card = await issueCard({
      id: `preview-${i}`,
      characterKey: 'preview',
      characterName: '모리',
      title: titles[i],
      quote: base.quote,
      date: base.date,
      rarity: rarities[i],
      imageBlob,
      messageCount: 3,
    });
    if (i < 3) await revealCard(card.id);
  }
  window.dispatchEvent(new Event('collection-changed'));
}
void seed();

createRoot(document.getElementById('root')!).render(
  <main style={{ maxWidth: 1180 }}>
    <header className="app-header">
      <div>
        <span className="eyebrow">LOCAL VERIFICATION</span>
        <h1>등급별 홀로그램 카드</h1>
        <p>기울이고, 눌러서 확대하고, 뒤집어 보세요. 오른쪽 위 버튼은 바인더입니다.</p>
      </div>
      <Binder />
    </header>
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        gap: 32,
      }}
    >
      {cards.map((card) => (
        <HoloCard key={card.rarity} card={card} />
      ))}
    </div>
  </main>,
);

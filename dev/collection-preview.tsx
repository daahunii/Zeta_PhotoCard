/**
 * Development-only: the three rarities as live holo cards, plus the binder.
 * Uses an earlier generated sample image; no API calls.
 */
import React from 'react';
import { createRoot } from 'react-dom/client';
import { HoloCard } from '../src/HoloCard';
import { Binder } from '../src/CollectionView';
import '../src/style.css';
import scene from '../artifacts/gemini-smoke-test/generated.jpg?url';

const base = {
  imageUrl: scene,
  title: '비 오는 서점 앞',
  characterName: '하 륜',
  quote: '자, 같이 쓰자. 비 그칠 때까지 여기 있을게.',
  date: '2026.12.05',
};
const cards = (['AR', 'SR', 'SAR'] as const).map((rarity, i) => ({
  ...base,
  rarity,
  serial: `No.00${i + 1}`,
  seed: 11 + i * 13,
}));

createRoot(document.getElementById('root')!).render(
  <main style={{ maxWidth: 1180 }}>
    <header>
      <span className="eyebrow">LOCAL VERIFICATION</span>
      <h1>등급별 홀로그램 카드</h1>
      <p>기울이고, 눌러서 확대하고, 뒤집어 보세요.</p>
    </header>
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        gap: 32,
      }}
    >
      {cards.map((card) => (
        <HoloCard key={card.rarity} card={card} showcase />
      ))}
    </div>
    <Binder />
  </main>,
);

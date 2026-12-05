import React from 'react';
import { createRoot } from 'react-dom/client';
import { SealedPack } from '../src/SealedPack';
import '../src/style.css';
createRoot(document.getElementById('root')!).render(
  <main>
    <header>
      <h1>Zeta PhotoCard</h1>
      <p>기억하고 싶은 대화를 골라 카드로 남겨요.</p>
    </header>
    <section className="capture-panel">
      <SealedPack characterName="헤이즈" serial="No.001" onOpen={() => {}} />
    </section>
  </main>,
);

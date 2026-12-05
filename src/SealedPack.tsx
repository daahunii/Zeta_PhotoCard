import React from 'react';
import { zetaLogoUrl } from './zeta-logo';
import './pack.css';

/** The foil booster pack artwork (no controls). */
export function BoosterPack({ className = '' }: { className?: string }) {
  return (
    <div className={`booster ${className}`} role="img" aria-label="제타 포토카드 미개봉 팩">
      <div className="booster__seal booster__seal--top" />
      {/* Strip that rips off along the zigzag line when the pack is opened. */}
      <div className="booster__tear" aria-hidden="true" />
      <div className="booster__face">
        <div className="booster__brand">
          <strong>zeta</strong>
          <span>PHOTOCARD</span>
        </div>
        <span className="booster__edition">CONVERSATION COLLECTION · 01</span>
        <div className="booster__orbit" aria-hidden="true" />
        <div className="booster__symbol">
          <img src={zetaLogoUrl} alt="제타 로고" />
        </div>
        <span className="booster__vertical" aria-hidden="true">
          A MOMENT WORTH KEEPING
        </span>
        <div className="booster__caption">
          <span>우리만의 한 장면</span>
          <strong>한 번의 대화, 한 장의 기억.</strong>
        </div>
        <div className="booster__foot">
          <span>1 PHOTO CARD</span>
          <span>SEALED EDITION</span>
        </div>
      </div>
      <div className="booster__seal booster__seal--bottom" />
    </div>
  );
}

export function SealedPack({
  characterName,
  serial,
  opening = false,
  onOpen,
}: {
  characterName: string;
  serial: string;
  opening?: boolean;
  onOpen: () => void;
}) {
  return (
    <div className="sealed-pack-view">
      <BoosterPack />
      <div className="sealed-pack-info">
        <strong>{characterName}</strong>
        <span>{serial} · 바인더에 저장됨</span>
      </div>
      <button className="primary pack-open" disabled={opening} onClick={onOpen}>
        {opening ? '개봉 중…' : '카드팩 열기'}
        <span aria-hidden="true">↗</span>
      </button>
      <small className="pack-odds">
        등급은 개봉 후 공개됩니다
        <br />
        AR 60% · SR 30% · SAR 10%
      </small>
    </div>
  );
}

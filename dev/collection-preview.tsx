import React from 'react';
import {createRoot} from 'react-dom/client';
import {PhotoCard} from '../src/PhotoCard';
import {Binder,IssueStudio} from '../src/CollectionView';
import '../src/style.css';
import scene from '../artifacts/identity-card-check/generated.jpg?url';
createRoot(document.getElementById('root')!).render(<main><header><span className="eyebrow">LOCAL VERIFICATION · SYNTHETIC CHARACTER</span><h1>카드 수집 검증</h1><p>추가 API 호출 없이 기존 생성 이미지로 확인합니다.</p></header><Binder/><details><summary>Hologram effect preview</summary><PhotoCard imageUrl={scene} characterName="Mori" quote="Share my umbrella?" initialTitle="Hologram sample" serial="EFFECT PREVIEW" foil="holo" readOnly/></details><IssueStudio imageUrl={scene} characterName="모리" quote="비가 오네. 내 우산 같이 쓸래?" referenceKey="verification-reference-mori"/></main>);

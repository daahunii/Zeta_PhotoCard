import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import { Binder, CollectedCard } from './CollectionView';
import { useCapture } from './panel/useCapture';
import { loadToken, saveToken } from './panel/storage';
import { SERVER_ENDPOINT } from './panel/generate';
import { GENERATION_STEPS } from './panel/types';
import { MAX_LINES } from './capture/range.mjs';

function ServerSettings({ token, onChange }: { token: string; onChange: (token: string) => void }) {
  return (
    <details className="settings" open={!token}>
      <summary>로컬 생성 서버{token ? ' · 연결 토큰 입력됨' : ' · 토큰 필요'}</summary>
      <p>{SERVER_ENDPOINT}</p>
      <small>확장 ID: {chrome.runtime.id}</small>
      <label>
        로컬 연결 토큰
        <input
          type="password"
          autoComplete="off"
          value={token}
          onChange={(e) => onChange(e.target.value.trim())}
        />
      </label>
      <small>
        npm run server 터미널에 표시된 토큰입니다. API 키가 아니며, 브라우저를 닫으면 지워집니다.
      </small>
    </details>
  );
}

function DiagnoseButton({ run }: { run: () => Promise<string> }) {
  const [done, setDone] = useState('');
  return (
    <button
      className="link-button"
      onClick={() =>
        void run()
          .then(() => setDone('복사했어요. 대화창에 붙여 넣어 주세요.'))
          .catch(() => setDone('복사하지 못했습니다.'))
      }
    >
      {done || '진단 정보 복사 (대화 내용은 포함되지 않음)'}
    </button>
  );
}

function App() {
  const [token, setToken] = useState('');
  const flow = useCapture(token);
  const { status, capture, error } = flow;
  const lines = capture?.lines ?? [];
  const character = capture?.character ?? null;

  useEffect(() => {
    void loadToken().then(setToken);
  }, []);

  const updateToken = (value: string) => {
    setToken(value);
    void saveToken(value);
  };

  const preview = lines.length ? [lines[0], ...(lines.length > 1 ? [lines.at(-1)!] : [])] : [];
  const blocker = !lines.length
    ? '채팅에서 메시지를 탭해 주세요.'
    : !character
      ? '캐릭터 대사를 하나 이상 포함해 주세요.'
      : '';

  return (
    <main>
      <header>
        <h1>Zeta PhotoCard</h1>
        <p>기억하고 싶은 대화를 골라 카드로 남겨요.</p>
      </header>
      <Binder />

      {status === 'idle' && (
        <section className="capture-start">
          <button className="primary big" onClick={() => void flow.start()}>
            대화 선택 시작
          </button>
          <small>
            카카오톡 대화 캡처처럼 채팅 메시지를 하나씩 탭해 구간을 고릅니다. 최대 {MAX_LINES}개.
          </small>
        </section>
      )}

      {status === 'selecting' && (
        <section className="capture-panel selection-panel" aria-live="polite">
          <div className="selection-heading">
            <h2>
              선택한 대화 <span>{lines.length}</span>
            </h2>
            {character && <span className="selection-character">{character.name}</span>}
          </div>
          {capture?.limited && (
            <p className="warning">
              {capture.limitReason === 'chars'
                ? '대화가 너무 길어요. 전체 12,000자까지 고를 수 있어요.'
                : `한 번에 ${MAX_LINES}개까지 고를 수 있어요.`}
            </p>
          )}
          {preview.map((line, i) => (
            <blockquote key={line.id} className="preview-line">
              <small>
                <span>{i === 0 ? '시작' : '마지막'}</span>
                {line.speaker === 'Unknown' ? '상황' : line.speaker}
              </small>
              {line.text.length > 70 ? line.text.slice(0, 70) + '…' : line.text}
            </blockquote>
          ))}
          {blocker && <p className="hint">{blocker}</p>}
          {lines.length > 0 && !character && <DiagnoseButton run={flow.diagnose} />}
          <div className="button-row">
            <button onClick={() => void flow.cancel()}>선택 취소</button>
            <button
              className="primary"
              disabled={!!blocker || !token}
              onClick={() => void flow.make()}
            >
              카드 만들기
            </button>
          </div>
          <small className="notice-cost">
            누르면 선택한 대화와 캐릭터 프로필 이미지를 로컬 서버를 거쳐 Gemini로 보냅니다. 만들
            때마다 API 비용이 발생할 수 있습니다.
          </small>
        </section>
      )}

      {status === 'generating' && (
        <section className="capture-panel" aria-live="polite">
          <h2>카드를 만드는 중…</h2>
          <ol className="steps">
            {GENERATION_STEPS.map((label, i) => (
              <li key={label} className={i < flow.step ? 'done' : i === flow.step ? 'now' : ''}>
                {label}
              </li>
            ))}
          </ol>
          <small>
            보통 30초 안팎 걸립니다. 만드는 동안 패널을 닫지 마세요. 완성되면 바인더에 자동
            저장됩니다.
          </small>
        </section>
      )}

      {status === 'error' && (
        <section className="capture-panel">
          <p role="alert" className="error">
            {error}
          </p>
          <div className="button-row">
            {flow.canRetry && (
              <button className="primary" disabled={!token} onClick={() => void flow.make()}>
                같은 대화로 다시 만들기
              </button>
            )}
            <button onClick={() => void flow.start()}>다시 선택하기</button>
            <button onClick={() => void flow.cancel()}>처음으로</button>
          </div>
          <DiagnoseButton run={flow.diagnose} />
        </section>
      )}

      {status === 'done' && flow.card && (
        <section className="capture-panel">
          <CollectedCard card={flow.card} onUpdate={flow.setCard} />
          <button onClick={() => void flow.start()}>다른 대화로 한 장 더</button>
        </section>
      )}

      {status !== 'error' && error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <ServerSettings token={token} onChange={updateToken} />
      <footer>
        메시지를 탭하는 것만으로는 아무것도 외부로 보내지 않습니다.
        <br />
        카드 만들기를 눌렀을 때만 요청합니다.
      </footer>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);

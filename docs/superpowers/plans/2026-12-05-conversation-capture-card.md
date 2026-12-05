# 대화 캡처 카드 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 채팅방에서 메시지를 탭해 구간을 고르고 "카드 만들기" 한 번으로 AR/SR/SAR 등급 홀로그램 카드팩을 받는 흐름으로 확장을 바꾼다.

**Architecture:** content script가 제타 iframe에서 선택 모드(탭·구간·표시)를 실행하고, service worker가 패널과 프레임 사이를 중계한다. 패널은 등급을 뽑고 로컬 서버 `POST /v1/cards`(Gemini 텍스트로 카드 기획 → Gemini 이미지)를 부른 뒤 즉시 IndexedDB에 발행한다. 카드는 Canvas 렌더러(디자인 v2)가 그리고, 그 위에 직접 작성한 홀로그램 층(shine/glare + 스프링)이 움직인다.

**Tech Stack:** Chrome MV3, React 19 + TypeScript, Vite 6, Node 22 `http`, Node test runner, linkedom, fake-indexeddb, @napi-rs/canvas, Prettier

**Spec:** `docs/superpowers/specs/2026-12-05-conversation-capture-card-design.md` (참고: `docs/research/holo-effect-analysis.md`, 시안 `dev/mockups/render-card-mockup.mjs`, `dev/mockups/holo-prototype.html`)

## Global Constraints

- 선택: 연속 구간, 최대 **20개**. 캐릭터 메시지가 1개 이상 있어야 카드 만들기 가능
- 서버 입력 제한: 메시지 20개, 각 **1,500자**, 합계 **12,000자**, 참고 이미지 8MB, 요청 12MB
- 등급 확률: **AR 60% / SR 30% / SAR 10%** (경계 `<0.6` AR, `<0.9` SR, 나머지 SAR). 포일: AR→`matte`, SR→`silver`, SAR→`holo`
- 카드 기획: `quote`는 그 캐릭터 메시지에서 **그대로 발췌, 120자 이하**. `title`은 **20자 이하**, 없으면 `우리의 한 장면`. `scene`은 **600자 이하** 영어
- 프로필: 같은 캐릭터 식별자, **256×256 이상**, 팝업 대기 **8초**. 썸네일로 대신하지 않음
- 버튼을 누르기 전에는 외부 전송 없음. 자동 재시도 없음. 버튼 옆에 전송·비용 고지
- 카드 데이터 `schemaVersion: 2`. v1 카드도 계속 읽음
- UI 문구는 한국어. 외부 이미지·폰트를 확장에 넣지 않음. 텍스처는 Canvas로 생성
- poke-holo(GPL-3.0) 코드는 복사하지 않고 원리대로 새로 작성
- `npm test`, `npm run build`, `npx prettier --check .` 모두 통과해야 작업 완료

## Review Focus

1. **선택 중 제타가 메시지를 다시 그리거나 더 불러옴** → 구간을 인덱스가 아닌 메시지 ID로 저장하고, 표시는 MutationObserver로 다시 붙인다. (Task 2 테스트: `rangeIds survive re-render`)
2. **구간에 유저 메시지·상황 서술만 있음** → 카드 만들기 비활성, "캐릭터 대사를 하나 이상 포함해 주세요" 표시. (Task 1 테스트: `pickCharacter returns null without character lines`)
3. **생성 중에 메시지를 탭하거나 다시 선택 시작** → 생성 중에는 선택 모드를 켤 수 없고 버튼이 잠김. (Task 8 미리보기 검증 항목)
4. **선택 중 탭 이동·주소 변경·패널 닫힘** → 선택 모드 종료, 표시 제거, 저장된 구간 삭제. (Task 3 테스트: `tab navigation clears capture`)
5. **텍스트 모델이 지어낸 대사나 깨진 JSON을 반환** → 대체값(캐릭터의 마지막 메시지 앞 120자, 기본 제목)으로 진행. (Task 4 테스트: `invented quote falls back`, `malformed JSON falls back`)

---

## 파일 구조

| 파일                                                                                   | 책임                                                                                            |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `src/capture/range.mjs` (+ `.d.mts`)                                                   | 구간 규칙과 그릴 캐릭터 결정 (순수 함수)                                                        |
| `src/zeta-source.mjs`                                                                  | 제타 DOM 읽기: 메시지 목록, 구간 추출, 팝업 프로필 (기존 `extractSelection` 제거)               |
| `src/capture/selection-mode.ts`                                                        | 채팅 iframe 안 선택 모드: 클릭 가로채기, 표시, 재부착                                           |
| `src/capture/protocol.mjs` (+ `.d.mts`)                                                | 패널·워커·프레임 메시지 타입과 검증                                                             |
| `src/content.ts`                                                                       | 프레임에서 선택 모드와 최종 추출(프로필 포함) 연결                                              |
| `src/background.ts`                                                                    | 중계, 탭별 `capture:<tabId>` 저장, 탭 이동 시 정리                                              |
| `server/plan.mjs`                                                                      | Gemini 텍스트 카드 기획 + 응답 검증·대체값                                                      |
| `server/app.mjs`, `server/index.mjs`                                                   | `POST /v1/cards`, `GEMINI_TEXT_MODEL`                                                           |
| `src/collection.mjs`                                                                   | 등급 추첨, 포일 매핑, schema v2, v1 호환                                                        |
| `src/card-renderer.mjs`                                                                | 디자인 v2 앞면 (풀아트, 등급별 가공, 제타 심볼 반짝이)                                          |
| `src/holo/spring.mjs`, `src/holo/textures.ts`, `src/holo/holo.css`, `src/HoloCard.tsx` | 홀로그램 층, 스프링, 확대·쇼케이스·뒤집기·기기 기울기                                           |
| `src/sidepanel.tsx`, `src/panel/*`                                                     | 패널 4상태(선택 전/선택 중/생성 중/완료)                                                        |
| `dev/panel-preview.*`, `dev/fake-chat.html`                                            | 가짜 제타 대화 + 실제 패널 미리보기                                                             |
| 삭제                                                                                   | `src/panel/steps.tsx`, `src/PhotoCard.tsx`(→ HoloCard), `extractSelection`, 생성 결과 세션 보존 |

---

### Task 1: 구간 규칙과 캐릭터 결정

**Files:** Create `src/capture/range.mjs`, `src/capture/range.d.mts` · Test `server/range.test.mjs`

**Interfaces — Produces:**

- `type Range = { startId: string; endId: string } | null`
- `nextRange(ids: string[], range: Range, tappedId: string, max = 20): { range: Range; limited: boolean }`
- `idsInRange(ids: string[], range: Range): string[]`
- `pickCharacter(lines: { id: string; characterKey: string; speaker: string }[]): { characterKey: string; name: string; lastId: string } | null`

- [ ] **Step 1: 실패하는 테스트 작성** (`ids = ['a','b','c','d','e']`)
  - `first tap selects one`: `nextRange(ids,null,'c').range` → `{startId:'c',endId:'c'}`
  - `tap outside extends`: `{c..c}` + `'e'` → `{c..e}`, + `'a'` → `{a..c}`
  - `tap an end removes it`: `{b..d}` + `'b'` → `{c..d}`; `{c..c}` + `'c'` → `null`
  - `tap middle trims tail`: `{a..e}` + `'c'` → `{a..c}`
  - `limit`: 25개 ID, `{0..19}`에 `'22'` 탭 → `limited:true`, 구간 그대로
  - `unknown id ignored`: 없는 ID → 구간 그대로
  - `pickCharacter most lines, tie → last speaker`; `pickCharacter returns null without character lines` (모두 `characterKey:''`)
- [ ] **Step 2:** `node --test server/range.test.mjs` → FAIL (모듈 없음)
- [ ] **Step 3:** 구현. ID 배열 위치로 계산
- [ ] **Step 4:** 테스트 PASS
- [ ] **Step 5:** Commit `feat: capture range rules and character pick`

### Task 2: 제타 DOM 읽기와 선택 모드

**Files:** Modify `src/zeta-source.mjs`, `src/zeta-source.d.mts` · Create `src/capture/selection-mode.ts` · Test `server/zeta-source.test.mjs`

**Interfaces:**

- Consumes: Task 1 `nextRange`, `idsInRange`
- Produces:
  - `listMessages(doc): ChatLine[]` — `ChatLine = { id, speaker, characterKey, imageUrl, imageCandidates: string[], text }` (`text`는 `.chat` 텍스트, 1,500자 자름. 화자 없음은 `speaker:'Unknown', characterKey:''`)
  - `linesInRange(doc, range): ChatLine[]`
  - `popupProfile(doc, characterKey)` (기존 유지)
  - `createSelectionMode(doc, { onChange(range, lines) }): { start(): void; stop(): void; active(): boolean }`

- [ ] **Step 1: 테스트** (기존 linkedom `dom()` 재사용, `extractSelection` 테스트는 삭제)
  - `listMessages reads speaker, key, text` / `narration has no character key`
  - `linesInRange returns ordered lines`
  - `rangeIds survive re-render`: 구간 선택 후 메시지 노드를 같은 ID로 교체해도 `linesInRange` 결과 동일
  - `selection mode intercepts clicks`: 시작 후 메시지 클릭 시 `onChange` 호출, 이벤트 `defaultPrevented`; `stop()` 후 클래스 `zeta-card-selected` 모두 제거
- [ ] **Step 2:** `npm test` → 새 테스트 FAIL
- [ ] **Step 3:** 구현. 선택 모드는 문서 capture 단계 `click`만 가로챔(`[id^="message-MESSAGE-"]` 안일 때), 스크롤·입력창은 건드리지 않음. 표시는 `<style data-zeta-card>` 1개 + 클래스 `zeta-card-selectable`, `zeta-card-selected`(outline + 체크 배지 `::after`). MutationObserver로 선택 ID에 클래스 재부착
- [ ] **Step 4:** PASS
- [ ] **Step 5:** Commit `feat: zeta chat line listing and selection mode`

### Task 3: 패널 ↔ 프레임 메시지

**Files:** Create `src/capture/protocol.mjs`, `.d.mts` · Modify `src/content.ts`, `src/background.ts` · Test `server/protocol.test.mjs`

**Interfaces:**

- Consumes: Task 2 `createSelectionMode`, `linesInRange`, `popupProfile`; Task 1 `pickCharacter`
- Produces (메시지 `type`):
  - 패널→워커→프레임: `CAPTURE_START`, `CAPTURE_CANCEL`, `CAPTURE_FINALIZE` (워커가 `chrome.tabs.sendMessage(tabId, msg)`로 전달, 대화 프레임만 응답)
  - 프레임→워커: `CAPTURE_RANGE { lines: ChatLine[] }` → 워커가 `capture:<tabId>`에 `{ lines, character, updatedAt }` 저장
  - `CAPTURE_FINALIZE` 응답: `{ ok: true, lines, character, profile: { imageUrl, imageCandidates } } | { ok: false, error: string }`
  - `sanitizeLines(raw): ChatLine[] | null` (20개·1,500자·12,000자·같은 캐릭터 이미지 URL만)
- [ ] **Step 1: 테스트** `sanitizeLines` 경계(21개 거절, 1,500자 자름, 합계 초과 거절, 외부 이미지 URL 제거); `tab navigation clears capture`(정리 함수 `clearTab(tabId)`가 `draft:`, `capture:` 키 모두 제거 — storage는 가짜 객체 주입)
- [ ] **Step 2:** FAIL
- [ ] **Step 3:** 구현. FINALIZE 시 프레임은 선택 모드 종료 → 캐릭터 마지막 메시지 아바타 클릭 → 기존 8초 대기 로직(`waitForProfile`)으로 프로필 확보. 기존 드래그 캡처와 `ZETA_SELECTION`은 제거
- [ ] **Step 4:** PASS, `npm run build` 통과
- [ ] **Step 5:** Commit `feat: capture messaging between panel, worker and chat frame`

### Task 4: 서버 카드 기획 + `/v1/cards`

**Files:** Create `server/plan.mjs` · Modify `server/app.mjs`, `server/index.mjs`, `.env.example` · Test `server/plan.test.mjs`, `server/app.test.mjs`

**Interfaces:**

- Produces:
  - `createGeminiPlanner({ apiKey, model, fetchImpl, timeoutMs = 60000 }): { plan(input): Promise<{ quote, title, scene }> }` — `generateContent`에 `responseMimeType: 'application/json'`
  - `finalizePlan(raw: unknown, { characterName, lines }): { quote, title, scene }` (검증·대체값)
  - `validateCardInput(body)` → `{ characterName, lines, rarity, reference }`
  - `POST /v1/cards` 요청 `{ consent: true, characterName, lines, rarity: 'AR'|'SR'|'SAR', referenceImage }` → 응답 `{ imageDataUrl, quote, title }`
  - `createApp({ token, extensionId, provider, planner })`
- [ ] **Step 1: 테스트**
  - `invented quote falls back`: quote가 캐릭터 메시지에 없으면 그 캐릭터 마지막 메시지 앞 120자
  - `quote from user line rejected` (유저 메시지에만 있는 문장 → 대체값)
  - `malformed JSON falls back`, `title over 20 chars → default`, `scene trimmed to 600`
  - `validateCardInput` 경계: 21개, 합계 12,001자, 잘못된 rarity, consent 없음 → 400
  - `/v1/cards calls planner then provider with rarity art direction`(가짜 planner/provider), `planner failure returns 502 without calling provider`
  - 기존 `/v1/generate` 테스트는 삭제하지 않고 유지(엔드포인트 유지)
- [ ] **Step 2:** FAIL
- [ ] **Step 3:** 구현. 이미지 프롬프트는 기존 `buildPrompt({ artRarity: rarity, characterName, quote, context: lines, scene, identityNotes: '' })` 재사용. `GEMINI_TEXT_MODEL` 기본값은 구현 시 모델 목록 API로 확인한 값으로 정하고 `.env.example`에 적는다
- [ ] **Step 4:** PASS
- [ ] **Step 5:** Commit `feat: card planning endpoint with verbatim quote check`

### Task 5: 등급과 저장 v2

**Files:** Modify `src/collection.mjs`, `src/collection.d.mts` · Test `server/collection.test.mjs`

**Interfaces — Produces:**

- `type Rarity = 'AR'|'SR'|'SAR'`; `chooseRarity(random?: number): Rarity`; `FOIL_BY_RARITY: Record<Rarity, Foil>`; `rarityOf(card): Rarity` (v1: foil에서 추정)
- `issueCard(draft: CardDraftV2)` — `CardDraftV2 = { id, characterKey, characterName, title, quote, date, imageBlob, rarity, messageCount }`; 저장 시 `foil = FOIL_BY_RARITY[rarity]`, `schemaVersion: 2`. 같은 ID 재발행은 기존처럼 그대로 반환
- [ ] **Step 1: 테스트** `rarity boundaries` (0→AR, 0.5999→AR, 0.6→SR, 0.8999→SR, 0.9→SAR); `foil follows rarity`; `v1 card reads as rarity from foil`; 기존 동시 발행·번호 테스트는 `rarity` 넣어 유지
- [ ] **Step 2:** FAIL · **Step 3:** 구현 (`chooseFoil` 제거) · **Step 4:** PASS
- [ ] **Step 5:** Commit `feat: unified AR/SR/SAR rarity in collection`

### Task 6: 카드 렌더러 디자인 v2

**Files:** Modify `src/card-renderer.mjs`, `.d.mts` · Test `server/card.test.mjs`

**Interfaces — Produces:** `renderCard(ctx, image, model: { title, characterName, quote, date, serial?, rarity, seed }, side, logo)` → `{ clipped }`. 목업(`dev/mockups/render-card-mockup.mjs`)의 그리기를 옮기되 반짝이 위치는 `seed`로, 제타 심볼은 `logo`에서 추출.

- [ ] **Step 1: 테스트** `three rarities render differently` (테두리 픽셀 색 AR≠SR≠SAR); `same seed same pixels`; `dialogue printed`(기존 테스트 유지); `quote over 3 lines clipped`; `back unchanged`
- [ ] **Step 2:** FAIL · **Step 3:** 구현 · **Step 4:** PASS
- [ ] **Step 5:** Commit `feat: rarity-specific full-art card renderer`

### Task 7: 홀로그램 카드 컴포넌트

**Files:** Create `src/holo/spring.mjs` (+ `.d.mts`), `src/holo/textures.ts`, `src/holo/holo.css`, `src/HoloCard.tsx` · Delete `src/PhotoCard.tsx` · Test `server/spring.test.mjs`

**Interfaces:**

- Consumes: Task 6 `renderCard`, Task 5 `Rarity`
- Produces:
  - `createSpring(init: Record<string, number>, { stiffness, damping }): { set(target, { hard? }), step(dtMs), value, settled(): boolean, stiffness, damping }`
  - `glitterTile(seed, zetaGlyph?)`, `etchTile(seed)`, `foilMask(rarity)`, `zetaGlyphFrom(logo)` → data URL / canvas
  - `<HoloCard card={{ imageUrl, title, characterName, quote, date, serial, rarity, seed }} showcase?: boolean onSavePng? />` — 기울이기, 클릭 확대(첫 회 360°), 뒤집기 버튼, 기기 기울기, `prefers-reduced-motion`, 앞/뒷면 PNG 저장
  - 수치는 시안과 동일: 따라가기 0.066/0.25, 확대 0.033/0.45, 복귀 0.01/0.06(500ms 후), 쇼케이스 4초 ±22°
- [ ] **Step 1: 테스트** `spring settles at target`; `hard set jumps`; `frame-rate independent` (16ms×60 vs 33ms×30 결과 차이 < 1%)
- [ ] **Step 2:** FAIL · **Step 3:** 구현. 시안 `holo-prototype.html`의 CSS·클래스를 React로 옮김. 이벤트는 회전하지 않는 바깥 상자에서 받음 · **Step 4:** PASS, build 통과
- [ ] **Step 5:** Commit `feat: holographic card component`

### Task 8: 사이드 패널 4상태

**Files:** Modify `src/sidepanel.tsx`, `src/CollectionView.tsx`, `src/panel/storage.ts`, `src/panel/generate.ts`, `src/panel/types.ts`, `src/style.css` · Create `src/panel/useCapture.ts` · Delete `src/panel/steps.tsx`, `src/panel/useTabDraft.ts` · Modify `dev/panel-preview.ts`, Create `dev/fake-chat.html`

**Interfaces:**

- Consumes: Task 3 메시지, Task 4 `/v1/cards`, Task 5 `chooseRarity`/`issueCard`, Task 7 `HoloCard`
- Produces: `useCapture(): { state: 'idle'|'selecting'|'generating'|'done'|'error', lines, character, start(), cancel(), make(): Promise<void>, card }`; `requestCard(token, body, signal): Promise<{ imageDataUrl, quote, title }>`
- [ ] **Step 1:** 미리보기 준비: `dev/fake-chat.html`(제타와 같은 DOM 구조의 대화 10개, 캐릭터 2명 + 유저 + 서술)과 `panel-preview.ts`(가짜 chrome API가 fake-chat에 선택 모드를 붙이고, `/v1/cards`는 샘플 이미지 반환)
- [ ] **Step 2:** 구현: 선택 전(대화 선택 시작) → 선택 중(개수, 그릴 캐릭터, 처음·끝 미리보기, 선택 취소, 카드 만들기, 전송·비용 고지) → 생성 중(경과 시간 단계 표시, 선택 잠금) → 완료(미개봉 팩 → 열기 → `HoloCard showcase`). 오류 시 구간 유지하고 다시 시도. 바인더 썸네일에 등급 표시
- [ ] **Step 3: 미리보기 검증 (Playwright 스크린샷):** 탭으로 3→5→4개 조정, 서술만 선택 시 버튼 비활성, 생성 중 선택 잠금, 팩 개봉 후 쇼케이스, 바인더에 등급 표시, 콘솔 오류 0
- [ ] **Step 4:** `npm test && npm run build && npx prettier --check .`
- [ ] **Step 5:** Commit `feat: one-button capture panel`

### Task 9: 문서, 실제 실행, 데모 GIF

**Files:** Modify `README.md`, `docs/4_검증_기록.md`, `docs/images/README.md` · Create `docs/images/demo/*.gif`, `docs/images/screens/*.png`

- [ ] **Step 1:** `dist` 빌드를 사용자 폴더에 반영하고, 사용자에게 확장 새로고침·`npm run server` 실행을 요청
- [ ] **Step 2:** Claude in Chrome 연결 후 공유받은 방에서 하 륜과 짧게 대화 → 선택 모드로 구간 선택 → 카드 만들기 → 팩 개봉. 과정을 GIF(`01-select-messages`, `02-make-card`, `03-open-pack`)와 스크린샷으로 기록. 사이드 패널이 탭 캡처에 잡히지 않으면 화면 녹화로 대신하고 그 사실을 기록
- [ ] **Step 3:** README 구현 상태 표·GIF 주석 해제, 검증 기록 갱신
- [ ] **Step 4:** 최종 `npm test && npm run build && npx prettier --check .`
- [ ] **Step 5:** Commit `docs: real run results and demo gifs`

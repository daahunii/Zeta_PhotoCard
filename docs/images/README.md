# 이미지

README와 문서에 쓰는 이미지입니다.

## card-design/

| 파일                                                     | 내용                                                |
| -------------------------------------------------------- | --------------------------------------------------- |
| `card-design-v2.jpg`                                     | 등급별 카드 시안 v2 한눈에 보기 (README용, 1400px)  |
| `card-design-v2-full.png`                                | 위 이미지 원본                                      |
| `v2-front-ar.png`, `v2-front-sr.png`, `v2-front-sar.png` | 시안 v2 앞면 원본 (1260×1760)                       |
| `v2-back.png`                                            | 공통 뒷면 (1260×1760)                               |
| `card-design-v1.jpg`, `card-design-v1-full.png`          | 시안 v1: 등급 차이가 거의 없던 이전 프레임 (비교용) |
| `panel-preview-old-flow.png`                             | 이전 흐름(한 문장 선택 + 단계별 설정)의 사이드 패널 |

시안 v2 앞면은 `node dev/mockups/render-card-mockup.mjs`로 다시 만들 수 있습니다. 실제 카드 렌더러에 반영하기 전의 디자인 목업입니다.

## demo/ (예정)

README에 넣을 실행 과정 GIF를 둡니다. 계획은 [대화 캡처 카드 설계](../superpowers/specs/2026-12-05-conversation-capture-card-design.md)의 "README 이미지와 데모 GIF" 장에 있습니다.

| 파일 (예정)              | 보여줄 장면                                       |
| ------------------------ | ------------------------------------------------- |
| `01-select-messages.gif` | 대화 선택 시작 → 메시지 탭으로 구간 늘리기·줄이기 |
| `02-make-card.gif`       | 카드 만들기 → 진행 표시 → 미개봉 카드팩           |
| `03-open-pack.gif`       | 카드팩 열기 → 등급 공개 → 카드 기울이기·뒤집기    |
| `04-binder.gif`          | 바인더 검색·카드 보기·PNG 저장                    |

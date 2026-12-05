# Zeta PhotoCard

제타에서 고른 대화와 캐릭터 참고 이미지로 새 장면을 생성하고, 포토카드로 만들어 개인 바인더에 모으는 Chrome 확장 프로그램입니다.

## 구현된 흐름

대사 선택 → 주변 문맥 확인 → 챗봇 프로필 자동 수집 → 장면·외형 특징 입력 → Gemini 이미지 생성 → 외형 비교 확인 → 카드 편집 → 카드 확정 → 팩 개봉 → 바인더 저장·검색·PNG 출력.

매트 60%·실버 30%·홀로그램 10%로 외형이 정해집니다. 카드 내용은 랜덤으로 바뀌지 않습니다. 번호와 포일은 발행할 때 한 번 저장하며 다시 열어도 바뀌지 않습니다. 유료 뽑기 기능은 없습니다.

## 설치

Node.js 22 환경에서 실행합니다.

```sh
npm install
npm run build
```

Chrome의 `chrome://extensions`에서 개발자 모드를 켜고 **압축해제된 확장 프로그램 로드**로 `dist` 폴더를 선택합니다. 기존 설치는 새로고침 후 제타 대화방도 새로고침하세요.

## 이미지 생성 서버

`.env.example`을 `.env`로 복사하고 다음 값을 설정합니다.

- `EXTENSION_ID`: 확장 관리자에서 확인한 ID
- `IMAGE_PROVIDER=gemini`
- `GEMINI_API_KEY`: Gemini API 키 (서버에서만 사용)
- `GEMINI_IMAGE_MODEL`: 기본 `gemini-nano-banana-2.1`

```sh
npm run server
```

서버 터미널에 표시된 **로컬 연결 토큰**만 확장 패널에 입력하세요. 이 토큰은 API 키가 아닙니다. `.env`는 Git에서 제외됩니다.

생성 버튼을 누르면 미리 확인한 참고 이미지·대사·문맥·장면 설명·외형 특징을 로컬 서버와 Gemini에 전송하며 API 비용이 발생합니다. 선택·편집만으로 AI에 전송하지 않습니다. 자동 생성 재시도는 없습니다.

## 사용

1. 제타 대화방에서 한 메시지 안의 대사를 드래그하고 확장 아이콘으로 패널을 엽니다.
2. 선택한 대사와 주변 문맥 최대 5개를 확인합니다. 필요하면 수집된 문맥을 제외할 수 있습니다.
3. 선택한 화자의 챗봇 프로필을 자동으로 가져옵니다. 별도 파일 차부는 필요하지 않습니다. 추가 연출과 외형 특징은 선택사항입니다.
4. 자동으로 가져온 프로필과 맥락을 확인한 뒤 생성 버튼을 누릅니다. 대화 맥락을 기본 장면 설명으로 사용합니다.
5. 참고 이미지와 결과의 고유 특징을 확인하면 카드 편집기가 열립니다.
6. 카드를 확정해 팩을 만들고 개봉하세요. 패널을 닫아도 내 바인더에서 다시 열 수 있습니다.
7. 앞뒷면 PNG는 각각 저장할 수 있습니다. 긴 텍스트가 생략되면 내용을 줄여 주세요.

## 저장과 제한

- 바인더는 해당 브라우저의 IndexedDB에 보관됩니다. 확장 삭제 시 사라질 수 있으며 기기 간 동기화·백업은 아직 없습니다.
- 수집번호는 같은 제타 플롯/캐릭터 식별자별 개인 발행 순서입니다. 이름만 같은 다른 캐릭터는 합치지 않습니다.
- 카드 삭제 전 확인 화면을 표시합니다. 삭제한 번호는 재사용하지 않습니다.
- 프로필의 외형 유지 조건을 우선 적용하지만 얼굴·눈·비율이 완전히 같다고 보장하지 않습니다. 사용자 비교 확인이 필요합니다.
- 포인터에 반응하는 홀로그램은 화면 효과이며 PNG는 정적인 카드입니다.
- 현재 바인더는 사이드 패널 안에 있습니다. 전용 넓은 화면·카드팩 찢기 연출 등은 후속 개선 대상입니다.

## 검증

```sh
npm test
npm run build
```

Gemini 실제 생성과 Chrome의 카드 PNG 다운로드를 확인했습니다. 수집 기능은 같은 컴포넌트를 사용하는 로컬 브라우저 화면에서 미개봉 복구·개봉·번호/포일 유지·검색을 확인했습니다. 설치된 Chrome 확장에서 수집 전체 흐름은 별도 검증이 남아 있습니다.

개발용 수집 화면:

```sh
npm run dev -- --host 127.0.0.1
```

`http://127.0.0.1:5173/dev/collection-preview.html`에서 추가 API 비용 없이 가상 캐릭터로 확인할 수 있습니다. 이 화면은 확장 프로그램 배포 빌드에 포함되지 않습니다.

상세 결과는 `artifacts/identity-card-check/RESULT.md`와 `artifacts/collection-check/RESULT.md`에 기록했습니다.


### Large profile source (2026-12-05)
Selecting a character dialogue opens its avatar viewer automatically. The extension captures the loaded image from `Character images`, checks the character identity, and uses that image as the generation reference. The dialogue and nearby context are retained. Close the viewer normally after inspecting it. If a loaded image of at least 256 x 256 cannot be found within 8 seconds, generation stays blocked; open the profile popup and select the dialogue again. Only observed image URLs are used. Source dimensions vary; the verified sample improved from 64 x 64 to 640 x 640. See `artifacts/popup-profile-check/RESULT.md`.

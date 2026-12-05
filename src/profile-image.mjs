import { profileIdentity } from './zeta-source.mjs';
const MAX = 8 * 1024 * 1024;
/** Only Zeta profile images of the same character may be downloaded. */
function allowed(value, key) {
  return !!key && profileIdentity(value) === key;
}
export async function fetchChatProfile(draft, { fetchImpl = fetch, signal } = {}) {
  if (draft.source !== 'zeta-chat' || !draft.characterKey || !draft.characterName)
    throw Error('캐릭터가 말한 대사를 선택해 주세요.');
  const candidates = [...new Set(draft.imageCandidates || [draft.imageUrl])]
    .filter((u) => allowed(u, draft.characterKey))
    .slice(0, 5);
  if (!candidates.length) throw Error('제타 캐릭터 프로필 주소를 확인할 수 없습니다.');
  for (const url of candidates) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    try {
      const r = await fetchImpl(url, { credentials: 'omit', redirect: 'error', signal });
      if (!r.ok) continue;
      const mime = (r.headers.get('content-type') || '').split(';')[0];
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(mime)) continue;
      if (Number(r.headers.get('content-length')) > MAX) continue;
      const reader = r.body?.getReader();
      if (!reader) continue;
      let size = 0;
      const chunks = [];
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > MAX) {
            await reader.cancel();
            throw Error('Image too large');
          }
          chunks.push(value);
        }
      } finally {
        reader.releaseLock();
      }
      if (size) return { blob: new Blob(chunks, { type: mime }), url };
    } catch (e) {
      if (signal?.aborted) throw e;
    }
  }
  throw Error(
    '대화방 프로필 이미지를 가져오지 못했습니다. 제타 대화방을 새로고침한 후 다시 선택해 주세요.',
  );
}

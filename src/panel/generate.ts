import type { Rarity } from '../collection.mjs';
import { PANEL_TIMEOUT_MS as TIMEOUT_MS } from './timeouts.mjs';

export const SERVER_ENDPOINT = 'http://127.0.0.1:4317';
const IMAGE_DATA_URL = /^data:image\/(png|jpeg|webp);base64,/;

export interface CardRequest {
  referenceImage: string;
  characterName: string;
  characterKey: string;
  rarity: Rarity;
  lines: { speaker: string; characterKey: string; text: string }[];
}

export interface CardResponse {
  imageDataUrl: string;
  quote: string;
  title: string;
}

/**
 * One "카드 만들기" request to the local server (card planning + image).
 * No automatic retry: each request may cost money, so the user decides.
 */
export async function requestCard(
  token: string,
  body: CardRequest,
  signal: AbortSignal,
): Promise<CardResponse> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${SERVER_ENDPOINT}/v1/cards`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ ...body, consent: true }),
      signal: AbortSignal.any([signal, timeout]),
    });
  } catch (error) {
    if (timeout.aborted) {
      throw new Error(
        '응답 대기 시간이 끝났습니다. 서버에서 처리됐을 수 있으니 사용 내역을 확인한 뒤 다시 시도해 주세요.',
      );
    }
    if (signal.aborted) throw error;
    throw new Error('로컬 서버에 연결하지 못했습니다. npm run server 실행 여부를 확인해 주세요.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || '카드를 만들지 못했습니다.');
  if (typeof data.imageDataUrl !== 'string' || !IMAGE_DATA_URL.test(data.imageDataUrl)) {
    throw new Error('서버가 올바른 이미지를 반환하지 않았습니다.');
  }
  return {
    imageDataUrl: data.imageDataUrl,
    quote: String(data.quote || ''),
    title: String(data.title || ''),
  };
}

/** Reads a profile image blob as a data URL and reports its pixel size. */
export async function readReferenceImage(
  blob: Blob,
): Promise<{ dataUrl: string; width: number; height: number }> {
  if (
    !['image/png', 'image/jpeg', 'image/webp'].includes(blob.type) ||
    blob.size > 8 * 1024 * 1024
  ) {
    throw new Error('8MB 이하 PNG·JPEG·WebP 이미지만 사용할 수 있습니다.');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('프로필 이미지를 읽지 못했습니다.'));
    reader.readAsDataURL(blob);
  });
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  return { dataUrl, width: image.naturalWidth, height: image.naturalHeight };
}

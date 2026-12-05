import type { ChatLine } from '../zeta-source.mjs';
import type { CaptureState, FinalizeResult } from '../capture/protocol.mjs';

export type { ChatLine, CaptureState, FinalizeResult };

export type CaptureStatus = 'idle' | 'selecting' | 'generating' | 'done' | 'error';

/** Steps shown while a card is being made (timed, not exact progress). */
export const GENERATION_STEPS = [
  '대화와 프로필 확인',
  '대사·제목 고르기',
  '장면 그리기',
  '카드 만들기',
];

/**
 * Progress shown while a card is made. The server request (card planning + image)
 * reports nothing until it ends, so the bar is honest about what it knows:
 * - each real phase owns a band of the bar and the bar jumps to it when the phase starts;
 * - inside a band it eases toward the band's end but never reaches it by waiting,
 *   so a slow generation creeps instead of sitting at 99%.
 */
export const PHASES = ['prepare', 'request', 'finish', 'done'];

// [start %, end %, time constant ms]: ~63% of the band is covered after one constant.
const BANDS = {
  prepare: [0, 15, 3000],
  request: [15, 95, 20000],
  finish: [95, 100, 400],
};

// Inside the request the scene label takes over after the usual planning time.
const PLANNING_MS = 8000;

function label(phase, elapsedMs) {
  if (phase === 'prepare') return '프로필과 대화 확인';
  if (phase === 'request')
    return elapsedMs < PLANNING_MS ? '대사와 제목을 고르는 중' : '장면을 뽑는 중';
  if (phase === 'finish') return '카드에 담는 중';
  return '완성';
}

/** @returns {{ percent: number, label: string }} */
export function generationProgress(phase, elapsedMs) {
  const band = BANDS[phase];
  if (!band) return { percent: 100, label: label('done', 0) };
  const [from, to, tau] = band;
  const eased = from + (to - from) * (1 - Math.exp(-Math.max(0, elapsedMs) / tau));
  // floor keeps the value strictly below the band end, so phases never overlap.
  return { percent: Math.min(to - 1, Math.floor(eased)), label: label(phase, elapsedMs) };
}

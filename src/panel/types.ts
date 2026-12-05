import type { ChatLine } from '../zeta-source.mjs';
import type { CaptureState, FinalizeResult } from '../capture/protocol.mjs';

export type { ChatLine, CaptureState, FinalizeResult };

export type CaptureStatus = 'idle' | 'selecting' | 'generating' | 'done' | 'error';

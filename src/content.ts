import {
  avatarOf,
  createSelectionMode,
  describeChat,
  linesInRange,
  popupProfile,
} from './zeta-source.mjs';
import { pickCharacter } from './capture/range.mjs';
import { MESSAGE_TYPES } from './capture/protocol.mjs';
import type { FinalizeResult } from './capture/protocol.mjs';

/**
 * Runs inside Zeta's chat iframe (frame.pingpong.ai/v1/).
 * The side panel turns capture mode on; the user taps messages here; on
 * "카드 만들기" this script returns the selected lines plus the large profile
 * image of the character to draw.
 */
const PROFILE_WAIT_MS = 8000;

type Profile = ReturnType<typeof popupProfile>;

/** Waits until the character viewer shows a large enough image of the same character. */
function waitForProfile(characterKey: string): Promise<Profile> {
  return new Promise((resolve) => {
    // Assigned after `finish` is defined, because `finish` clears it.
    // eslint-disable-next-line prefer-const
    let timer: ReturnType<typeof setTimeout>;
    const finish = (value: Profile) => {
      observer.disconnect();
      document.removeEventListener('load', check, true);
      clearTimeout(timer);
      resolve(value);
    };
    const check = () => {
      const found = popupProfile(document, characterKey);
      if (found) finish(found);
    };
    const observer = new MutationObserver(check);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['src', 'srcset'],
    });
    document.addEventListener('load', check, true); // image load events don't bubble
    timer = setTimeout(() => finish(null), PROFILE_WAIT_MS);
    check();
  });
}

async function finalize(mode: ReturnType<typeof createSelectionMode>): Promise<FinalizeResult> {
  const lines = linesInRange(document, mode.range());
  const character = pickCharacter(lines);
  mode.stop();
  if (!lines.length) return { ok: false, error: '선택한 메시지가 없습니다.' };
  if (!character) return { ok: false, error: '캐릭터 대사를 하나 이상 포함해 주세요.' };

  let profile = popupProfile(document, character.characterKey);
  if (!profile) {
    const node = document.getElementById(character.lastId);
    const avatar = node ? avatarOf(node).image : null;
    (avatar?.closest('button') ?? avatar)?.click();
    profile = await waitForProfile(character.characterKey);
  }
  if (!profile) {
    return {
      ok: false,
      error:
        '캐릭터 프로필 팝업에서 큰 이미지를 찾지 못했습니다. 프로필을 한 번 연 뒤 다시 시도해 주세요.',
    };
  }
  return {
    ok: true,
    lines,
    character,
    profile: { imageUrl: profile.imageUrl, imageCandidates: profile.imageCandidates },
  };
}

(() => {
  if (location.origin !== 'https://frame.pingpong.ai' || !location.pathname.startsWith('/v1/')) {
    return;
  }
  // The script can be injected again after an extension reload; run once per frame.
  const flag = '__zetaPhotocardCapture';
  if ((window as any)[flag]) return;
  (window as any)[flag] = true;

  const mode = createSelectionMode(document, {
    onChange: (_range, lines, { limited, reason, debug }) => {
      void chrome.runtime
        .sendMessage({ type: MESSAGE_TYPES.range, lines, limited, reason, debug })
        .catch(console.error);
    },
  });

  chrome.runtime.onMessage.addListener((message, _sender, respond) => {
    switch (message?.type) {
      case MESSAGE_TYPES.start:
        mode.start();
        respond({ ok: true });
        return;
      case MESSAGE_TYPES.cancel:
        mode.stop();
        respond({ ok: true });
        return;
      case MESSAGE_TYPES.diagnose:
        try {
          respond({ ok: true, info: describeChat(document) });
        } catch (e) {
          respond({
            ok: false,
            error: 'describeChat failed: ' + String((e as Error)?.message || e).slice(0, 200),
          });
        }
        return;
      case MESSAGE_TYPES.finalize:
        void finalize(mode).then(respond);
        return true; // respond asynchronously
    }
  });

  addEventListener('pagehide', () => mode.stop());
})();

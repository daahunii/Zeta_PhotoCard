/**
 * Shares a card image.
 * - With the Web Share API the OS share sheet opens with the PNG attached, so the
 *   user can pick Messages, KakaoTalk or any other installed app that accepts images.
 * - Otherwise the image is copied to the clipboard to paste into a chat
 *   (KakaoTalk, Instagram DM, Messages ...).
 * Direct KakaoTalk/Instagram web APIs need an app registered to a web domain,
 * which a chrome-extension:// page cannot be, so the OS share sheet is the way in.
 *
 * @returns {Promise<'shared' | 'cancelled' | 'copied' | 'unsupported'>}
 */
export async function shareCard(blob, fileName, env = globalThis) {
  const { navigator: nav, File: FileCtor, ClipboardItem: Item } = env;
  const file = new FileCtor([blob], fileName, { type: blob.type || 'image/png' });
  const data = { files: [file], title: 'Zeta PhotoCard', text: '제타 포토카드' };
  if (nav?.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share(data);
      return 'shared';
    } catch (error) {
      if (error?.name === 'AbortError') return 'cancelled';
      // Share sheet failed (e.g. no permission): fall back to copying.
    }
  }
  if (nav?.clipboard?.write && Item) {
    try {
      await nav.clipboard.write([new Item({ [blob.type || 'image/png']: blob })]);
      return 'copied';
    } catch {
      return 'unsupported';
    }
  }
  return 'unsupported';
}

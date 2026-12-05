export type ShareResult = 'shared' | 'cancelled' | 'copied' | 'unsupported';
export function shareCard(
  blob: Blob,
  fileName: string,
  env?: { navigator?: any; File: typeof File; ClipboardItem?: any },
): Promise<ShareResult>;

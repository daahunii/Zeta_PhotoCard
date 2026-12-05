export function fetchChatProfile(
  draft: {
    source?: string;
    characterKey?: string;
    characterName: string;
    imageUrl: string;
    imageCandidates?: string[];
  },
  options?: { fetchImpl?: typeof fetch; signal?: AbortSignal },
): Promise<{ blob: Blob; url: string }>;

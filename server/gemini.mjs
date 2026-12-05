export const IMAGE_TIMEOUT_MS = 150000;
const fail = (status, message) => Object.assign(new Error(message), { status });
export function createGeminiProvider({
  apiKey,
  model = 'gemini-nano-banana-2.1',
  fetchImpl = fetch,
  timeoutMs = IMAGE_TIMEOUT_MS,
} = {}) {
  if (!apiKey?.trim()) throw Error('GEMINI_API_KEY is required');
  return {
    async generate({ reference, prompt }) {
      let response;
      try {
        response = await fetchImpl(
          'https://generativelanguage.googleapis.com/v1beta/models/' +
            encodeURIComponent(model) +
            ':generateContent',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [
                    { text: prompt },
                    {
                      inlineData: {
                        mimeType: reference.mime,
                        data: reference.bytes.toString('base64'),
                      },
                    },
                  ],
                },
              ],
              generationConfig: {
                responseModalities: ['TEXT', 'IMAGE'],
                imageConfig: { aspectRatio: '2:3', imageSize: '2K' },
              },
            }),
            signal: AbortSignal.timeout(timeoutMs),
          },
        );
      } catch {
        throw fail(
          504,
          'Gemini 응답을 받지 못했습니다. 처리됐을 수 있으므로 사용 내역을 확인해 주세요.',
        );
      }
      if (!response.ok) {
        const messages = {
          402: 'Gemini 이미지 생성 결제·크레딧·프로젝트 사용 한도를 확인해 주세요. (HTTP 402)',
          400: 'Gemini 요청 형식·API 키·모델 설정을 확인해 주세요.',
          401: 'Gemini API 키를 확인해 주세요.',
          403: 'Gemini 프로젝트 권한·결제·키 제한을 확인해 주세요.',
          404: 'Gemini 모델 또는 API 경로를 사용할 수 없습니다.',
          429: 'Gemini 사용 한도 또는 요청 속도 제한에 도달했습니다.',
        };
        throw fail(
          [402, 429].includes(response.status) ? response.status : 502,
          messages[response.status] || 'Gemini 이미지 생성 요청에 실패했습니다.',
        );
      }
      let data;
      try {
        data = await response.json();
      } catch {
        throw fail(502, 'Gemini 응답 형식 오류');
      }
      const parts = data.candidates?.[0]?.content?.parts || [];
      const block = parts.filter((p) => !p.thought && p.inlineData).at(-1)?.inlineData;
      const image = block ? { mime_type: block.mimeType, data: block.data } : undefined;
      if (
        !image ||
        !['image/png', 'image/jpeg', 'image/webp'].includes(image.mime_type) ||
        typeof image.data !== 'string' ||
        image.data.length > 28 * 1024 * 1024 ||
        image.data.length % 4 !== 0 ||
        !/^[A-Za-z0-9+/]*={0,2}$/.test(image.data)
      )
        throw fail(502, 'Gemini가 유효한 이미지를 반환하지 않았습니다.');
      const bytes = Buffer.from(image.data, 'base64');
      const valid =
        image.mime_type === 'image/png'
          ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
          : image.mime_type === 'image/jpeg'
            ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
            : bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
      if (!valid || bytes.length > 20 * 1024 * 1024)
        throw fail(502, 'Gemini 이미지 형식 또는 크기 오류');
      return { mime: image.mime_type, bytes };
    },
  };
}

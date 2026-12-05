const safeError = (status, message) => Object.assign(new Error(message), { status });
export function createOpenAIProvider({
  apiKey,
  model = 'gpt-image-2.5-sunburst',
  fetchImpl = fetch,
  timeoutMs = 150000,
} = {}) {
  if (!apiKey?.trim()) throw Error('OPENAI_API_KEY is required');
  return {
    async generate({ reference, prompt }) {
      const form = new FormData();
      form.set('model', model);
      form.set('prompt', prompt);
      form.set('size', '1024x1536');
      form.set('quality', 'high');
      form.set('output_format', 'png');
      form.set('n', '1');
      form.append(
        'image[]',
        new Blob([reference.bytes], { type: reference.mime }),
        'reference.' +
          ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[reference.mime] ||
            'png'),
      );
      let response;
      try {
        response = await fetchImpl('https://api.openai.com/v1/images/edits', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + apiKey },
          body: form,
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        throw safeError(
          504,
          'OpenAI 응답을 받지 못했습니다. 요청이 처리됐을 수 있으므로 사용 내역을 확인한 후 재시도해 주세요.',
        );
      }
      if (!response.ok) {
        let errorCode;
        try {
          const body = await response.json();
          errorCode = body?.error?.code;
        } catch {
          // Body was not JSON: fall through to the status-code message.
        }
        if (errorCode === 'insufficient_quota' || errorCode === 'billing_hard_limit_reached')
          throw safeError(
            429,
            'OpenAI API 크레딧 또는 프로젝트 예산이 부족합니다. API 결제·사용 한도를 확인해 주세요.',
          );
        if (errorCode === 'rate_limit_exceeded')
          throw safeError(429, 'OpenAI 요청 속도 제한에 도달했습니다. 잠시 후 다시 시도해 주세요.');
        const messages = {
          401: 'OpenAI API 키를 확인해 주세요.',
          403: 'OpenAI 프로젝트의 모델 접근 권한을 확인해 주세요.',
          429: 'OpenAI 사용 한도 또는 요청 제한을 확인해 주세요.',
          400: 'OpenAI가 생성 요청을 수락하지 않았습니다. 이미지·장면 설명·모델 설정을 확인해 주세요.',
        };
        throw safeError(
          response.status === 429 ? 429 : 502,
          messages[response.status] ||
            'OpenAI 이미지 생성에 실패했습니다. 잠시 후 사용 내역을 확인해 주세요.',
        );
      }
      let data;
      try {
        data = await response.json();
      } catch {
        throw safeError(502, 'OpenAI 응답 형식이 올바르지 않습니다.');
      }
      const encoded = data?.data?.[0]?.b64_json;
      if (
        typeof encoded !== 'string' ||
        !encoded.length ||
        encoded.length > 28 * 1024 * 1024 ||
        encoded.length % 4 !== 0 ||
        !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)
      )
        throw safeError(502, 'OpenAI가 유효한 이미지를 반환하지 않았습니다.');
      const bytes = Buffer.from(encoded, 'base64');
      if (
        bytes.length > 20 * 1024 * 1024 ||
        !bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      )
        throw safeError(502, 'OpenAI 이미지 형식 또는 크기를 확인할 수 없습니다.');
      return { mime: 'image/png', bytes };
    },
  };
}

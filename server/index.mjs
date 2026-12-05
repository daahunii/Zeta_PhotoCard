import { randomBytes } from 'node:crypto';
import { createApp } from './app.mjs';
import { createOpenAIProvider } from './openai.mjs';
import { createGeminiProvider } from './gemini.mjs';
import { createGeminiPlanner } from './plan.mjs';
const token = process.env.LOCAL_SERVER_TOKEN || randomBytes(24).toString('hex');
const extensionId = process.env.EXTENSION_ID;
if (!extensionId) {
  console.error('Set EXTENSION_ID in .env');
  process.exit(1);
}
const providerName = process.env.IMAGE_PROVIDER || 'gemini';
if (!['gemini', 'openai'].includes(providerName)) throw Error('Unsupported IMAGE_PROVIDER');
const model =
  providerName === 'gemini'
    ? process.env.GEMINI_IMAGE_MODEL || 'gemini-nano-banana-2.1'
    : process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2.5-sunburst';
const key = providerName === 'gemini' ? process.env.GEMINI_API_KEY : process.env.OPENAI_API_KEY;
const provider = key?.trim()
  ? providerName === 'gemini'
    ? createGeminiProvider({ apiKey: key, model })
    : createOpenAIProvider({ apiKey: key, model })
  : undefined;
// Card planning (quote, title, scene) always uses Gemini text, whichever image provider is chosen.
const textModel = process.env.GEMINI_TEXT_MODEL || 'gemini-3.5-flash-lite';
const planner = process.env.GEMINI_API_KEY?.trim()
  ? createGeminiPlanner({ apiKey: process.env.GEMINI_API_KEY, model: textModel })
  : undefined;
createApp({ token, extensionId, provider, planner }).listen(4317, '127.0.0.1', () => {
  console.log('Local server: http://127.0.0.1:4317');
  console.log(
    provider
      ? 'Image provider: ' + providerName + ' / ' + model
      : 'Image API key is not configured',
  );
  console.log(
    planner
      ? 'Card planner: gemini / ' + textModel
      : 'Card planner: GEMINI_API_KEY is not configured',
  );
  console.log('Panel connection token (not an API key): ' + token);
});

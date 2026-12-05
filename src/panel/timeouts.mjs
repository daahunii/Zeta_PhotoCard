// How long the panel waits for /v1/cards. Must exceed the server's worst case
// (card planning + image generation) so a paid result is never abandoned.
export const PANEL_TIMEOUT_MS = 240_000;

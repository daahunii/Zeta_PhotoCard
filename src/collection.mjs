/**
 * Local card collection stored in IndexedDB.
 *
 * - `cards`: one record per issued card (image Blob included, so cards survive URL expiry).
 * - `counters`: last serial number per character key, and `day:<key>` = local date
 *   of the last card made for that character (one card per character per day).
 *
 * Serial numbers are assigned inside the same transaction as the card write, so
 * concurrent issues can't share a number, and deleted numbers are never reused.
 */
const DB_NAME = 'zeta-photocard';
const DB_VERSION = 1;
const SCHEMA_VERSION = 2;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

export const RARITIES = ['AR', 'SR', 'SAR'];
export const RARITY_ODDS = { AR: 0.6, SR: 0.3, SAR: 0.1 };
export const FOIL_BY_RARITY = { AR: 'matte', SR: 'silver', SAR: 'holo' };
const RARITY_BY_FOIL = { matte: 'AR', silver: 'SR', holo: 'SAR' };

/**
 * Draws a rarity. Only the card's look and composition are random;
 * the user's chosen conversation never changes.
 * Literal thresholds: 0.6 + 0.3 is 0.8999999999999999 in floating point.
 */
export function chooseRarity(random = crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) {
  if (random < 0.6) return 'AR';
  if (random < 0.9) return 'SR';
  return 'SAR';
}

/** Rarity of any stored card. Cards made before v2 only had a foil. */
export function rarityOf(card) {
  return RARITIES.includes(card?.rarity) ? card.rarity : RARITY_BY_FOIL[card?.foil] || 'AR';
}

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('cards', { keyPath: 'id' });
      request.result.createObjectStore('counters');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Runs `work` in one transaction and resolves with the value passed to `done` after commit. */
async function transaction(stores, mode, work) {
  const db = await openDB();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(stores, mode);
      let result;
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Storage transaction aborted'));
      try {
        work(tx, (value) => {
          result = value;
        });
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  } finally {
    db.close();
  }
}

/**
 * Issues a card. Calling again with the same `draft.id` returns the stored card
 * unchanged (no new number, no foil reroll), which makes double clicks safe.
 */
export function issueCard(draft) {
  const valid =
    draft.id &&
    draft.characterKey &&
    draft.imageBlob instanceof Blob &&
    draft.imageBlob.size <= MAX_IMAGE_BYTES &&
    RARITIES.includes(draft.rarity);
  if (!valid) return Promise.reject(new Error('Invalid card draft'));

  return transaction(['cards', 'counters'], 'readwrite', (tx, done) => {
    const cards = tx.objectStore('cards');
    const counters = tx.objectStore('counters');
    const existing = cards.get(draft.id);
    existing.onsuccess = () => {
      if (existing.result) {
        done(existing.result);
        return;
      }
      const counter = counters.get(draft.characterKey);
      counter.onsuccess = () => {
        const serial = (counter.result || 0) + 1;
        const card = {
          ...draft,
          messageCount: Number.isInteger(draft.messageCount) ? draft.messageCount : 0,
          serial,
          foil: FOIL_BY_RARITY[draft.rarity],
          seed: crypto.getRandomValues(new Uint32Array(1))[0],
          opened: false,
          createdAt: new Date().toISOString(),
          schemaVersion: SCHEMA_VERSION,
        };
        cards.put(card);
        counters.put(serial, draft.characterKey);
        counters.put(localDay(), dayKey(draft.characterKey));
        done(card);
      };
    };
  });
}

/** Local calendar date, YYYY-MM-DD. The daily limit follows the user's own clock. */
export function localDay(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const dayKey = (characterKey) => `day:${characterKey}`;

/**
 * Whether a card was already made for this character today. Checked before the
 * paid generation request. Kept apart from the cards, so deleting a card does
 * not give the day back.
 */
export function madeToday(characterKey, now = new Date()) {
  return transaction(['counters'], 'readonly', (tx, done) => {
    const request = tx.objectStore('counters').get(dayKey(characterKey));
    request.onsuccess = () => done(request.result === localDay(now));
  });
}

export function getCard(id) {
  return transaction(['cards'], 'readonly', (tx, done) => {
    const request = tx.objectStore('cards').get(id);
    request.onsuccess = () => done(request.result || null);
  });
}

export function listCards() {
  return transaction(['cards'], 'readonly', (tx, done) => {
    const request = tx.objectStore('cards').getAll();
    request.onsuccess = () =>
      done(request.result.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  });
}

/** Marks a sealed pack as opened. The foil was fixed at issue time and is not rerolled. */
export function revealCard(id) {
  return transaction(['cards'], 'readwrite', (tx, done) => {
    const store = tx.objectStore('cards');
    const request = store.get(id);
    request.onsuccess = () => {
      if (!request.result) {
        tx.abort();
        return;
      }
      const card = { ...request.result, opened: true };
      store.put(card);
      done(card);
    };
  });
}

/** Deletes a card. Its serial number is not given back to the counter. */
export function deleteCard(id) {
  return transaction(['cards'], 'readwrite', (tx, done) => {
    tx.objectStore('cards').delete(id);
    done(undefined);
  });
}

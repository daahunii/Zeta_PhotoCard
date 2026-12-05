# Collection verification

Completed: 2026-12-05 (Asia/Seoul).

## Implemented

- Card issuance persists image Blob, quote, title, date, foil, seed and serial in IndexedDB.
- Atomic card/counter transaction, idempotent card ID, per-reference numbering.
- Random foil odds: matte 60%, silver 30%, holo 10%; chosen once at issuance.
- Sealed pack is stored before opening; opening persists opened=true without reroll.
- Binder with title/name search, thumbnails, side switching, PNG export and confirmed deletion UI.
- Pointer-responsive tilt and silver/holographic CSS layers, reduced-motion fallback.

## Verified

22 automated tests passed, including concurrent issuance, duplicate submission, reopening, persistent Blob, deletion counter and foil boundaries. Extension production build passed.

Shared-component browser verification at /dev/collection-preview.html:
1. Issued No.001 and observed sealed pack plus binder count=1.
2. Reloaded before opening; recovered the unopened card from binder.
3. Opened card: matte foil.
4. Reloaded afterward; same No.001 and matte persisted.
5. Reconnected after the local server was restarted; same card remained.
6. Search excluded nonmatching characters and restored the Mori card.
7. Dedicated holo preview: overlay uses gradient, screen blend mode and opacity 0.22.

Screenshots: pack.jpg, verified.jpg. Synthetic image only; no extra image-generation API request was made for collection tests.

## Limits

The browser preview uses the same components/storage code but its own localhost origin. Installed Chrome extension collection flow remains unverified after native UI was repeatedly interrupted by user activity. Previous Chrome image-import/card-PNG validation is separate.

Character grouping currently hashes the exact reference input; a different reference image of the same character starts a separate numbering group. No cloud sync or backup. PNG is static and includes foil label/frame; pointer-reactive hologram is an on-screen effect, not an animated export.

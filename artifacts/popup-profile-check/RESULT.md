# Popup profile capture verification

2026-12-05 KST

- Selected dialogue in the installed Chrome extension opens the matching message avatar popup automatically.
- Observed chat viewer: [aria-label="Character images"] img.
- Actual thumbnail: 64 x 64. Actual loaded popup and side-panel reference: 640 x 640.
- Popup source is the observed profile-image URL with w=1080; no URL parameters are invented. Returned dimensions depend on the source image.
- Dialogue and nearby context are captured before opening the popup clears selection.
- The viewer stays open so the user can inspect it and close it normally.
- Only same-character loaded images at least 256 x 256 qualify. Failure blocks generation rather than falling back to the thumbnail.
- 32 tests pass; TypeScript and production Vite build pass.
- This check did not call the paid image generation API.

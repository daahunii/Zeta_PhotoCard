# Identity and card verification

Date: 2026-12-04, Asia/Seoul.

## Identity-preserving generation

One live request through the local authenticated server with strengthened identity prompt and explicit identity notes succeeded in approximately 21 seconds. No private dialogue was used. The reference is ../gemini-smoke-test/reference.png. The new result is generated.jpg.

Visual inspection: charcoal cat, amber eyes, pink ears/nose, white mouth, teal clothing and mustard scarf remain recognizable. Eye shape and facial proportions still differ. This is not an exact identity lock or a quantitative quality comparison. Prompt constraints do not guarantee identical character appearance. A user review gate is present before card assembly. No automated identity similarity validator exists yet.

## Chrome card assembly and export

Reloaded the actual unpacked extension in Chrome. Used manual draft text with synthetic character reference and imported the newly generated scene; no additional image generation was requested in the UI.

Verified:
- reference file decoding and displayed dimensions
- generated-scene file import
- side-by-side comparison
- card hidden before identity confirmation and visible afterward
- Korean name, title and quote editing
- front/back switching
- Chrome downloads show both exports completed
- downloaded files opened and inspected: 1260 x 1760 PNG, front 2,066,712 bytes, back 146,361 bytes

front.png and back.png are the actual Chrome downloads, not separately recreated screenshots. chrome.png records the UI. The app supports pointer tilt; holographic foil, pack opening, issued collection numbers and binder storage are still pending.

The Gemini server path and the Chrome image-import/card-export path have been verified separately. An uninterrupted Chrome -> Gemini -> card run with an actual Zeta character remains unverified.

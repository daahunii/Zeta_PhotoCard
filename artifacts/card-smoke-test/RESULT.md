# Card assembly and identity constraints

## Card assembly

- Shared renderer: src/card-renderer.mjs, also used by the extension PhotoCard component.
- Source: previously generated Gemini scene; no extra image API call for this check.
- Outputs: front.png and back.png, 1260 x 1760 PNG.
- Korean title, name and quote inspected visually; no text clipping in the samples.
- Art uses contain fitting to preserve the entire scene and character.
- The sample number is explicitly SAMPLE; the extension uses PREVIEW until issuance exists.
- PNG save and side switching are connected in the component. Native Chrome download and pointer effects remain unverified.

## Identity preservation

- Server prompt now prioritizes visible identity over conflicting scene/dialogue instructions.
- Constraints cover face, apparent age, species, skin/fur, markings, eyes, hair, proportions, accessories and illustration style.
- New optional identityNotes (maximum 1200 characters), checked server-side.
- Reference/result comparison and explicit user identity confirmation precede card assembly.
- Prompt constraints reduce drift but cannot guarantee identical identity. No automated similarity model or rejection threshold has been implemented.
- Strengthened prompt has not yet been evaluated in a fresh paid generation.

Build passed. Test suite: 18 passed.

# Automatic chatbot profile generation source

Date: 2026-12-05, Asia/Seoul.

## Changed mechanism

Select one chatbot dialogue in the actual Zeta chat iframe. Extract its speaker name, profile image URL/srcset candidates and bounded surrounding loaded messages. The extension automatically downloads the selected character profile, decodes it, displays its dimensions and supplies those bytes to the existing generation request. The scene instruction is populated from conversation context; optional user direction may be edited. No file attachment or manual draft path remains in the production panel.

Context window: up to three preceding messages, the selected message, and one following loaded message (maximum five). This includes scene narration immediately after an initial dialogue. No entire-history crawling or inference of unseen messages.

Only image.zeta-ai.io/profile-image URLs belonging to the same plot/character path are accepted. Only actually observed src/srcset candidates are used. Missing speaker/profile blocks generation instead of borrowing another character's avatar. Switching tabs/URLs clears stale drafts; image loads and generation responses use revision/abort guards.

## Verified

Real installed Chrome extension: reloaded, refreshed actual Zeta chat, dragged the initial dialogue. Speaker name and profile image appeared automatically, with no upload or profile-load click. The selected profile decoded as 64 x 64. Screenshot: chrome.png.

Automated DOM/network tests cover selected-speaker matching, cross-message rejection, narration without speaker, srcset identity matching, surrounding context, fetch fallback, external/unrelated image rejection and size/type checks.

## Limits

The current live example exposes only a 64-pixel thumbnail; no unseen high-resolution URL is fabricated. Actual identity reproduction may be limited by the profile resolution. Gemini receives the exact fetched reference bytes, not a substitute file. A new paid generation with this live chatbot profile was not run in this check. Previous synthetic-image Gemini and card export checks are separate.

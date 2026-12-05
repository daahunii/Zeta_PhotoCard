# Gemini live smoke test

Date: 2026-12-04 (Asia/Seoul)

- Local authenticated server -> Gemini generateContent -> image response: HTTP 200.
- Duration: approximately 26 seconds.
- Actual output: JPEG, 1696 x 2528, 1,715,677 bytes.
- Requested output: portrait 2:3, 2K, PNG. Actual format and dimensions differ; use the returned MIME and inspect actual bytes.
- reference.png: synthetic charcoal cat with amber eyes, teal coat and mustard scarf.
- generated.jpg: new rainy bookstore scene with an umbrella; character colors and main features retained on visual inspection.
- Some background lettering and composition differences remain. This single sample does not establish consistent identity preservation across all characters.
- No private user dialogue or API keys included.
- Chrome side-panel end-to-end generation remains unverified.

---
name: book-video
description: Build and revise literary narrated 9:16, 3:4, or 16:9 image-based book videos with the BookVideo engine, MiniMax TTS timestamps, Pexels scenery, local BGM and SFX, fixed-size captions, and verified HyperFrames rendering. Use when Codex is asked to create or refine a 书摘视频, 读书视频, 情绪共鸣视频, 图文视频, 图片短视频, narrated literary slideshow, or an existing BookVideo episode.
---

# Book Video

Resolve the engine root before running commands:

```bash
ENGINE_ROOT="$(node <skill-directory>/scripts/find-engine-root.mjs)"
cd "$ENGINE_ROOT"
```

Treat `data/episode.json` and `input/script.txt` as editable source. Treat `data/generated/*`, `data/project.json`, `compositions/captions.html`, and `index.html` as generated output. Never edit generated files in HyperFrames Studio.

Read [references/project-format.md](references/project-format.md) before changing episode data, format geometry, caption timing, MiniMax adapters, or archive behavior.

## Confirmation Gate

For a new video, first return only these four items and wait for explicit approval:

1. Video theme, emotion, and estimated duration.
2. Complete narration draft.
3. Opening hook.
4. Two-character opener keyword.

Do not generate voice, fetch images, compose, preview, or render before approval. After approval, create the episode and stop again after presenting the Studio preview. Render the final MP4 only after the user approves that preview.

## Inputs

Collect or infer the book title, emotional theme, local BGM and optional SFX, output preset, desired duration, and tone. Use `vertical-9x16` by default; also support `portrait-3x4` and `landscape-16x9`.

Use the author only as optional on-screen metadata. Never include the author in narration. Keep secrets in `.env.local`; never request them in chat or print, commit, or embed them. Use `npm run demo` for credential-free validation.

## Copy Contract

1. Make the first sentence a concise emotional hook without the book title.
2. Make the second sentence `今天分享的是《书名》`.
3. Keep the book title out of every other narration sentence.
4. Do not mention the author in narration.
5. Avoid reading prompts or meta-language such as `读`, `看`, `这本书`, `书中`, and `作者说`.
6. Continue with self-contained emotional observations in natural spoken Chinese.

Set `literary.introLine` to the hook. Choose a short two-character `literary.introKeyword` that expresses its central idea.

## Caption Contract

- Keep punctuation in narration and timing data, but remove visible punctuation from captions.
- Keep each 9:16 or 3:4 Chinese caption at or below 16 visible characters; use 28 for 16:9.
- Keep each 9:16 or 3:4 English caption at or below 52 visible characters; use 86 for 16:9.
- Render every caption on one line at the format's fixed font size. Split or rewrite over-limit text; never shrink one caption.
- Preserve MiniMax word timestamps and caption `wordIndexes`.
- Suppress ordinary captions during the fixed opener.

## Cover Contract

- Use the actual featured book cover as the eighth and final cover.
- Search Google Images with exact title and author plus `site:weread.qq.com`, then verify the public WeRead reader page and displayed metadata.
- Save the page's exposed cover image, not a Google thumbnail. Do not use undocumented APIs or bypass login.
- If unavailable, use a user-provided, publisher, or bookseller image. Ask for confirmation when the edition is ambiguous.
- Record the page and image source in `data/credits.json` and normalize every montage cover into the same non-cropping box.

## Workflow

1. Inspect the engine and `AGENTS.md`; preserve existing local media and user changes.
2. Run `npm run doctor`. Install dependencies only when absent or changed.
3. Initialize with `npm run init:project` when needed.
4. Write approved narration to `input/script.txt`; set metadata, format, audio, hook, keyword, intro media, and eight covers in `data/episode.json`.
5. Run `npm run pipeline`. Use stage timings in `data/generated/build.json` when diagnosing slow runs.
6. Review `data/generated/scenes.json`. Improve generic searches into concrete cinematic English Pexels queries, then run `npm run images` and `npm run compose`.
7. Run `npm test` and `npm run check`; fix errors before visual review.
8. Start `npm run dev -- --background --no-open`, report the URL, and inspect representative frames for cropping, caption overflow, overlap, and audio timing.
9. Render a draft only when requested with `npm run render:preview`.
10. After explicit preview approval, run `npm run render` and report the absolute MP4 and verification-report paths.

## Visual Contract

- Use the established opener: local video behind a black SVG mask; hook and two-character keyword reveal that video; top and bottom mask halves retract slowly.
- Align both keyword characters vertically and animate them independently from left and right with a heavy Chinese display face.
- End the intro video exactly with the mask retraction, then cut directly to the cover montage.
- Normalize eight covers. Keep the first seven equally fast and hold only the eighth much longer. Sync a trimmed gear SFX hit to every cover change.
- Hold the final cover, play the quiet water-drop SFX, and apply the `ripple-waves` shader into the first scene without a black frame.
- Use restrained 8-11 second scenery shots, deterministic slow motion, 600 ms dissolves, and the established masthead treatment.
- Keep exactly one complete local file for Noto Serif SC Variable, Noto Sans SC Variable, and Weibei SC.
- Use `0.16` as the default BGM volume. Preserve explicit episode values unless the user requests a change or the mix masks narration.

## Quality Gates

- Validate copy, caption limits, media existence, geometry, generated-file freshness, narration coverage, and final audio/video duration.
- Treat opener, cover rhythm, ripple, and black-frame checks as template regression tests. Run them after template, shader, media-normalization, or HyperFrames-version changes rather than for every content-only episode.
- If Studio changes generated HTML, restore source data and run `npm run compose`; never promote generated HTML to source.

## Commands

- Full pipeline: `npm run pipeline`
- Voice only: `npm run voice`
- Captions and scenes: `npm run plan`
- Images: `npm run images`
- Composition: `npm run compose`
- Resume: `npm run pipeline -- --from plan`
- Selected stages: `npm run pipeline -- --only images,compose`
- Validation: `npm test && npm run check`
- Asset audit: `npm run audit:assets`
- Cleanup preview/apply: `npm run clean` / `npm run clean -- --apply`
- Draft/final render: `npm run render:preview` / `npm run render`
- Archive: `npm run archive -- --slug <slug>`

When a MiniMax response shape changes, preserve the raw response locally, update the adapter with a focused fixture test, and never expose signed URLs or secrets.

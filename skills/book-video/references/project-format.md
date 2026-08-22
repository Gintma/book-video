# BookVideo Project Format

Resolve the engine location with `scripts/find-engine-root.mjs`. The editable manifest is `data/episode.json`; the editable narration is `input/script.txt`. Generated MiniMax words, captions, scenes, and build hashes live under `data/generated/`. The merged `data/project.json` is a generated compatibility artifact.

## Data Ownership

- `data/episode.json`: human settings and episode metadata.
- `input/script.txt`: approved narration.
- `data/generated/words.json`: normalized MiniMax timestamps and narration duration.
- `data/generated/captions.json`: caption pages derived from timestamps.
- `data/generated/scenes.json`: timed scenery plan.
- `data/generated/build.json`: stage hashes, cache decisions, and elapsed time.
- `data/project.json`, `index.html`, `compositions/captions.html`: generated render inputs.

## Formats

- `vertical-9x16`: 1080x1920 at 30 fps.
- `portrait-3x4`: 1080x1440 at 30 fps.
- `landscape-16x9`: 1920x1080 at 30 fps.
- `feed-4x5` and `square-1x1`: reserved and rejected until implemented.

Validation requires dimensions to match the named preset. Caption limits are 16 Chinese and 52 English visible characters for 9:16 and 3:4, or 28 Chinese and 86 English characters for 16:9.

## Timestamps

Use integer milliseconds:

```json
{
  "text": "示例",
  "startMs": 420,
  "endMs": 780
}
```

Words must be ordered, non-negative, and non-overlapping. Caption pages retain `wordIndexes`. Scene overlap is allowed only across different tracks for the 600 ms dissolve.

## Literary Settings

```json
{
  "author": "作者名",
  "signature": "栏目名",
  "introLine": "开场情绪钩子",
  "introKeyword": "边界",
  "introVideo": "assets/video/bg.mp4",
  "coverImages": ["assets/images/cover-01.png"],
  "coverTimingMode": "last-slow",
  "introDurationMs": 4600,
  "transitionMs": 600,
  "showTranslation": true
}
```

Use `last-slow`: the first seven covers hold one timing unit and the final featured cover holds seven. The final cover remains visible for the water-drop and `ripple-waves` transition.

Put SFX paths, optional source trims, durations, and levels under `audio.waterDrop*` and `audio.coverSwitch*`. Use `audio.bgmVolume: 0.16` for new episodes.

## Scenes

```json
{
  "id": "scene-01",
  "startMs": 0,
  "endMs": 4200,
  "caption": "这一段旁白的内容",
  "searchQuery": "specific English Pexels search phrase",
  "motion": "push-in",
  "trackIndex": 0,
  "image": "assets/images/scene-01.jpg"
}
```

Supported motion values are `push-in`, `pull-out`, `pan-left`, and `pan-right`. Prefer queries that name visible subjects, actions, and places.

## Local Resources

All render-time media must be local. Keep these complete font files under `assets/fonts/`:

- `noto-serif-sc-variable.ttf`
- `noto-sans-sc-variable.ttf`
- `weibei-sc-bold.otf`

The composition step copies GSAP from `node_modules` into `assets/vendor/`. Never repopulate Fontsource Unicode-shard directories.

## Archives

Use `npm run archive -- --slug <slug>`. Archives default to a sibling `book-video-episodes` directory outside the active engine so HyperFrames Studio does not index historical assets.

## MiniMax Compatibility

The adapter accepts word objects with seconds, millisecond timing fields, parallel word/time arrays, and JSON/SRT/VTT-like subtitle resources. Keep response-shape support in `src/captions.mjs` or `src/minimax.mjs` and add fixture-style tests.

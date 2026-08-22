import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderCaptionsComposition, renderComposition} from "../src/html.mjs";

const rippleComponent = readFileSync(
  new URL("../compositions/ripple-waves.html", import.meta.url),
  "utf8",
);

function compositionData(html) {
  const match = html.match(/(?:const DATA|var captionsData) = (\{[^\n]+\});/);
  assert.ok(match, "composition should embed deterministic animation data");
  return JSON.parse(match[1]);
}

const project = {
  title: "测试 & 字幕",
  format: {width: 1080, height: 1920, fps: 30},
  style: {
    background: "#101214",
    foreground: "#ffffff",
    accent: "#ffd84d",
    captionBottom: 300,
  },
  audio: {
    narration: "voice.wav",
    narrationDurationMs: 500,
    bgm: "bgm.wav",
    bgmVolume: 0.1,
    waterDrop: "drop.wav",
    waterDropDurationMs: 900,
    waterDropVolume: 0.16,
    coverSwitch: "switch.wav",
    coverSwitchMediaStartMs: 100,
    coverSwitchDurationMs: 60,
    coverSwitchVolume: 0.25,
  },
  literary: {
    introDurationMs: 400,
    introVideo: "intro.mp4",
    introLine: "这是开头\n第二行",
    introKeyword: "生活",
    coverImages: Array.from({length: 8}, (_, index) => `cover-${index + 1}.png`),
  },
  captions: {
    words: [{text: "你好", startMs: 100, endMs: 500}],
    pages: [
      {
        id: "caption-01",
        text: "你好",
        translation: "Hello",
        startMs: 100,
        endMs: 500,
        wordIndexes: [0],
      },
    ],
  },
  scenes: [
    {id: "scene-01", startMs: 0, endMs: 1000, motion: "push-in", image: "image.png"},
  ],
};

test("renders a deterministic HyperFrames composition", () => {
  const html = renderComposition(project);
  const captionsHtml = renderCaptionsComposition(project);
  assert.match(html, /data-width="1080" data-height="1920" data-fps="30"/);
  const rootDuration = html.match(/id="root"[^>]+data-duration="([^"]+)"/)?.[1];
  const narrationDuration = html.match(/id="narration"[^>]+data-duration="([^"]+)"/)?.[1];
  assert.equal(narrationDuration, rootDuration, "narration track should span the full composition");
  assert.match(html, /window\.__timelines\["main"\] = tl/);
  assert.match(html, /class="clip scene"/);
  assert.match(html, /class="clip intro"/);
  assert.match(html, /《测试 &amp; 字幕》/);
  assert.match(html, /data-composition-id="captions"/);
  assert.match(html, /data-composition-src="compositions\/captions\.html"/);
  assert.match(html, /id="captions-host"[^>]+style="z-index:42"/);
  assert.match(html, /\.masthead\s*\{\s*z-index: 40;/);
  assert.match(html, /\.signature\s*\{\s*z-index: 41;/);
  assert.doesNotMatch(html, /id="caption-track"/);
  assert.match(captionsHtml, /<template id="captions-template">/);
  assert.match(captionsHtml, /id="root" data-composition-id="captions"/);
  assert.match(captionsHtml, /window\.__timelines\["captions"\] = captionsTimeline/);
  assert.match(captionsHtml, /caption-translation"[^>]*>Hello/);
  assert.match(captionsHtml, /data-word-index="0"/);
  assert.match(html, /assets\/fonts\/noto-serif-sc-variable\.ttf/);
  assert.match(html, /assets\/fonts\/noto-sans-sc-variable\.ttf/);
  assert.match(html, /assets\/fonts\/weibei-sc-bold\.otf/);
  assert.match(captionsHtml, /assets\/fonts\/noto-serif-sc-variable\.ttf/);
  assert.match(captionsHtml, /assets\/fonts\/noto-sans-sc-variable\.ttf/);
  assert.doesNotMatch(html, /@fontsource|assets\/vendor\/files|noto-(?:sans|serif)-sc\.css/);
  assert.doesNotMatch(captionsHtml, /assets\/vendor\/files/);
  assert.match(html, /测试 &amp; 字幕/);
  assert.doesNotMatch(html, /scene-badge/);
});

test("merges a short trailing caption into the preceding caption layer", () => {
  const html = renderCaptionsComposition({
    ...project,
    captions: {
      sentencePerPage: false,
      stripPunctuation: false,
      singleLine: false,
      words: [
        {text: "你好", startMs: 100, endMs: 500},
        {text: "呀。", startMs: 500, endMs: 620},
      ],
      pages: [
        {...project.captions.pages[0]},
        {
          id: "caption-02",
          text: "呀。",
          startMs: 500,
          endMs: 620,
          wordIndexes: [1],
        },
      ],
    },
  });
  const data = compositionData(html);
  assert.equal((html.match(/class="caption-page"/g) ?? []).length, 1);
  assert.match(html, /id="captions-caption-01" class="caption-page"/);
  assert.match(html, /data-word-index="1">呀。<\/span>/);
  assert.doesNotMatch(html, /id="captions-caption-02"/);
  assert.deepEqual(data.pages, [{id: "captions-caption-01", start: 0.4, duration: 0.22}]);
});

test("renders sentence captions on one line without punctuation", () => {
  const html = renderCaptionsComposition({
    ...project,
    captions: {
      sentencePerPage: true,
      stripPunctuation: true,
      singleLine: true,
      words: [
        {text: "愿你", startMs: 100, endMs: 500},
        {text: "温柔", startMs: 500, endMs: 900},
        {text: "。", startMs: 900, endMs: 1000},
      ],
      pages: [{
        id: "caption-01",
        text: "愿你温柔。",
        translation: "Stay gentle.",
        startMs: 100,
        endMs: 1000,
        wordIndexes: [0, 1, 2],
      }],
    },
  });
  assert.match(html, /class="caption-copy" style="white-space:nowrap;"/);
  assert.match(html, /\.caption-copy\s*\{[^}]*font-size: 56px;/s);
  assert.doesNotMatch(html, /class="caption-copy" style="font-size:/);
  assert.match(html, />愿你<\/span><span[^>]*>温柔<\/span>/);
  assert.doesNotMatch(html, />。<\/span>/);
  assert.match(html, /caption-translation" style="white-space:nowrap;">Stay gentle<\/div>/);
  assert.doesNotMatch(html, /Stay gentle\./);
});

test("supports a steeper fast-to-slow cover timing curve", () => {
  const defaultData = compositionData(renderComposition({
    ...project,
    literary: {...project.literary, coverTimingMode: "power", coverTimingPower: 1.35},
  }));
  const acceleratedData = compositionData(renderComposition({
    ...project,
    literary: {...project.literary, coverTimingMode: "power", coverTimingPower: 1.65},
  }));
  const defaultFirstGap = defaultData.coverStarts[1] - defaultData.coverStarts[0];
  const acceleratedFirstGap = acceleratedData.coverStarts[1] - acceleratedData.coverStarts[0];
  assert.ok(acceleratedFirstGap < defaultFirstGap);
  assert.equal(acceleratedData.coverStarts.at(-1), defaultData.coverStarts.at(-1));
  assert.equal(acceleratedData.coverTimingPower, 1.65);
});

test("keeps the first seven covers equally fast and slows only the final cover", () => {
  const data = compositionData(renderComposition(project));
  const holds = data.coverStarts.slice(1)
    .map((start, index) => Number((start - data.coverStarts[index]).toFixed(3)));
  holds.push(Number((data.waterDropAt - data.coverStarts.at(-1)).toFixed(3)));
  const fastHolds = holds.slice(0, -1);
  assert.equal(data.coverTimingMode, "last-slow");
  assert.ok(Math.max(...fastHolds) - Math.min(...fastHolds) <= 0.002);
  assert.ok(holds.at(-1) >= Math.max(...fastHolds) * 6.8);
});

test("times the montage from the actual title announcement after a split hook", () => {
  const data = compositionData(renderComposition({
    ...project,
    audio: {...project.audio, narrationDurationMs: 12000},
    literary: {...project.literary, introDurationMs: 7600},
    captions: {
      ...project.captions,
      pages: [
        {id: "caption-01", text: "这是我听过关于停止", startMs: 43, endMs: 2048},
        {id: "caption-02", text: "讨好最好的一段话。", startMs: 2048, endMs: 4011},
        {id: "caption-03", text: "今天分享的是《测试》。", startMs: 4399, endMs: 7343},
        {id: "caption-04", text: "正文开始。", startMs: 7747, endMs: 10563},
      ],
    },
    scenes: [
      {...project.scenes[0], endMs: 12000},
    ],
  }));

  assert.equal(data.coverStart, 4.011);
  assert.equal(data.waterDropAt, 7.18);
  assert.equal(data.scenes[0].start, 7.18);
});

test("renders the intro video behind a split text-cutout mask", () => {
  const html = renderComposition(project, {
    hasNarration: true,
    hasBgm: true,
    hasIntroVideo: true,
    hasWaterDrop: true,
    hasCoverSwitch: true,
  });
  assert.match(html, /id="intro-video-full"[^>]+src="intro\.mp4"/);
  assert.match(html, /id="intro-cutout-mask"/);
  assert.match(html, /id="intro-top-mask-panel"/);
  assert.match(html, /id="intro-bottom-mask-panel"/);
  assert.match(html, /id="intro-hook-dissolve-filter"/);
  assert.match(html, /id="intro-keyword-mask-left"[^>]*>生<\/text>/);
  assert.match(html, /id="intro-keyword-mask-right"[^>]*>活<\/text>/);
  assert.match(html, /\.intro-keyword-mask\s*\{[^}]*stroke-width: 18px;[^}]*paint-order: stroke fill;/s);
  assert.match(html, /id="water-drop"[^>]+src="drop\.wav"/);
  assert.match(html, /id="water-drop"[^>]+data-volume="0\.16"/);
  assert.equal((html.match(/id="cover-switch-\d"/g) ?? []).length, 8);
  assert.match(html, /id="cover-switch-1"[^>]+src="switch\.wav"/);
  assert.match(html, /id="cover-switch-1"[^>]+data-media-start="0\.1"/);
  const data = compositionData(html);
  const introVideoDuration = Number(
    html.match(/id="intro-video-full"[^>]+data-duration="([^"]+)"/)?.[1],
  );
  const coverSwitchStarts = [...html.matchAll(/id="cover-switch-\d+"[^>]+data-start="([^"]+)"/g)]
    .map((match) => Number(match[1]));
  const coverSwitchDurations = [...html.matchAll(/id="cover-switch-\d+"[^>]+data-duration="([^"]+)"/g)]
    .map((match) => Number(match[1]));
  const coverGaps = data.coverStarts.slice(1)
    .map((start, index) => Number((start - data.coverStarts[index]).toFixed(3)));
  const coverHolds = [
    ...coverGaps,
    Number((data.waterDropAt - data.coverStarts.at(-1)).toFixed(3)),
  ];
  assert.equal(introVideoDuration, data.coverStart);
  assert.equal(
    Number((data.maskRetractStart + data.maskRetractDuration).toFixed(3)),
    data.coverStart,
  );
  assert.deepEqual(coverSwitchStarts, data.coverStarts);
  assert.ok(coverSwitchDurations.slice(0, -1).every((duration, index) => duration < coverGaps[index]));
  assert.ok(Math.max(...coverHolds.slice(0, -1)) - Math.min(...coverHolds.slice(0, -1)) <= 0.002);
  assert.ok(coverHolds.at(-1) >= Math.max(...coverHolds.slice(0, -1)) * 6.8);
  assert.match(html, /#intro-keyword-mask-left[\s\S]+x: -620/);
  assert.match(html, /#intro-keyword-mask-right[\s\S]+x: 620/);
  assert.match(html, /duration: DATA\.maskRetractDuration, ease: "sine\.inOut"/);
  assert.match(html, /data-composition-id="ripple-waves"/);
  assert.match(html, /data-composition-src="compositions\/ripple-waves\.html"/);
  assert.match(html, /data-ripple-from="cover-8\.png"/);
  assert.match(html, /data-ripple-to="image\.png"/);
  assert.match(html, /data-ripple-width="1080"/);
  assert.match(html, /data-ripple-cover-height="1160"/);
  assert.match(html, /id="ripple-edge-content" class="ripple-edge-content"/);
  assert.match(html, /tl\.set\("#ripple-edge-content", \{opacity: 0\}, DATA\.waterDropAt \+ DATA\.rippleDuration\)/);
  assert.match(html, /style="z-index:5"/);
  assert.doesNotMatch(html, /createRippleRenderer/);
  assert.doesNotMatch(html, /id="ripple-ring-/);
  assert.doesNotMatch(html, /id="ripple-distorted-surface"/);
  assert.doesNotMatch(html, /id="ripple-target-surface"/);
  assert.doesNotMatch(html, /id="intro-video-word-/);
});

test("renders a dedicated landscape layout without stretching the portrait geometry", () => {
  const landscapeProject = {
    ...project,
    format: {preset: "landscape-16x9", width: 1920, height: 1080, fps: 30},
  };
  const html = renderComposition(landscapeProject);
  const captionsHtml = renderCaptionsComposition(landscapeProject);
  assert.match(html, /data-resolution="landscape"/);
  assert.match(html, /data-width="1920" data-height="1080" data-fps="30"/);
  assert.match(html, /intro-hook-mask-line" x="960" y="122"/);
  assert.match(html, /intro-keyword-mask-left"[^>]+x="576" y="760"/);
  assert.match(html, /intro-keyword-mask-right"[^>]+x="1344" y="760"/);
  assert.match(html, /\.book-cover-image \{[^}]*width: 524px; height: 800px;/s);
  assert.match(html, /data-ripple-width="1920"/);
  assert.match(html, /data-ripple-height="1080"/);
  assert.match(html, /data-ripple-cover-width="524"/);
  assert.match(html, /data-ripple-cover-height="800"/);
  assert.match(captionsHtml, /padding: 0 120px 126px;/);
  assert.match(captionsHtml, /max-width: 1540px;/);
  assert.match(captionsHtml, /font-size: 48px;/);
});

test("renders a dedicated 3:4 layout with stable caption and cover geometry", () => {
  const portraitProject = {
    ...project,
    format: {preset: "portrait-3x4", width: 1080, height: 1440, fps: 30},
  };
  const html = renderComposition(portraitProject);
  const captionsHtml = renderCaptionsComposition(portraitProject);
  assert.match(html, /data-resolution="portrait"/);
  assert.match(html, /data-width="1080" data-height="1440" data-fps="30"/);
  assert.match(html, /intro-hook-mask-line" x="540" y="150"/);
  assert.match(html, /intro-keyword-mask-left"[^>]+x="300" y="880"/);
  assert.match(html, /intro-keyword-mask-right"[^>]+x="780" y="880"/);
  assert.match(html, /\.book-title \{[^}]*font-size: 102px;[^}]*font-weight: 900;[^}]*-webkit-text-stroke: 1px currentColor;/s);
  assert.match(html, /\.book-author \{[^}]*font-size: 40px;[^}]*font-weight: 700;/s);
  assert.match(html, /\.book-cover-image \{[^}]*width: 650px; height: 990px;/s);
  assert.match(html, /data-ripple-width="1080"/);
  assert.match(html, /data-ripple-height="1440"/);
  assert.match(html, /data-ripple-cover-width="650"/);
  assert.match(html, /data-ripple-cover-height="990"/);
  assert.match(captionsHtml, /padding: 0 72px 210px;/);
  assert.match(captionsHtml, /max-width: 936px;/);
  assert.match(captionsHtml, /font-size: 56px;/);
  assert.doesNotMatch(html, /intro-hook-mask-line" x="540" y="230"/);
});

test("uses the registry ripple-waves shader as an isolated sub-composition", () => {
  assert.match(rippleComponent, /<template id="ripple-waves-template">/);
  assert.match(rippleComponent, /id="root"[\s\S]+data-composition-id="ripple-waves"/);
  assert.match(rippleComponent, /uniform sampler2D uFrom/);
  assert.match(rippleComponent, /exp\(sin\(distanceFromDrop \* 25\.0/);
  assert.doesNotMatch(rippleComponent, /data-var-src=/);
  assert.match(rippleComponent, /var rippleFromSource = rippleHostData\.rippleFrom \|\| rippleVariables\.rippleFrom/);
  assert.match(rippleComponent, /var rippleToSource = rippleHostData\.rippleTo \|\| rippleVariables\.rippleTo/);
  assert.match(rippleComponent, /&quot;id&quot;:&quot;canvasWidth&quot;/);
  assert.match(rippleComponent, /rippleOutputCanvas\.width = rippleWidth/);
  assert.match(rippleComponent, /rippleRoot\.style\.width = rippleWidth \+ "px"/);
  assert.match(rippleComponent, /rippleHostData\.rippleFrom/);
  assert.match(rippleComponent, /rippleGl\.viewport\(0, 0, rippleWidth, rippleHeight\)/);
  assert.match(rippleComponent, /\.ripple-stage\s*\{[^}]*background: transparent;/s);
  assert.match(rippleComponent, /window\.__timelines\["ripple-waves"\] = rippleTimeline/);
});

import {withDefaults} from "./project.mjs";

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function seconds(milliseconds) {
  return Number((milliseconds / 1000).toFixed(3));
}

function compositionLayout(format, style) {
  const isLandscape = format.preset === "landscape-16x9" || format.width > format.height;
  if (format.preset === "vertical-9x16") {
    return {
      isLandscape,
      captionSide: 72,
      captionBottom: style.captionBottom,
      captionMaxWidth: 936,
      captionFontSize: 56,
      translationMaxWidth: 900,
      translationFontSize: 27,
      mastheadTop: 104,
      mastheadSide: 72,
      titleMaxWidth: 920,
      titleFontSize: 62,
      titleFontWeight: 760,
      titleStrokeWidth: 0,
      authorMarginTop: 12,
      authorFontSize: 28,
      authorFontWeight: 450,
      signatureSide: 72,
      signatureBottom: 118,
      signatureFontSize: 27,
      hookFontSize: 72,
      hookFirstY: 230,
      hookLineGap: 108,
      keywordFontSize: 570,
      keywordStrokeWidth: 18,
      keywordLeftX: 300,
      keywordRightX: 780,
      keywordY: 1175,
      keywordTravel: 620,
      coverWidth: 760,
      coverHeight: 1160,
      washTopSize: 210,
      washTopBlur: 250,
      washBottomSize: 260,
      washBottomBlur: 300,
    };
  }
  if (format.preset === "portrait-3x4") {
    return {
      isLandscape: false,
      captionSide: 72,
      captionBottom: Math.min(style.captionBottom, 210),
      captionMaxWidth: 936,
      captionFontSize: 56,
      translationMaxWidth: 900,
      translationFontSize: 27,
      mastheadTop: 64,
      mastheadSide: 72,
      titleMaxWidth: 920,
      titleFontSize: 102,
      titleFontWeight: 900,
      titleStrokeWidth: 1,
      authorMarginTop: 10,
      authorFontSize: 40,
      authorFontWeight: 700,
      signatureSide: 72,
      signatureBottom: 70,
      signatureFontSize: 25,
      hookFontSize: 64,
      hookFirstY: 150,
      hookLineGap: 90,
      keywordFontSize: 420,
      keywordStrokeWidth: 14,
      keywordLeftX: 300,
      keywordRightX: 780,
      keywordY: 880,
      keywordTravel: 620,
      coverWidth: 650,
      coverHeight: 990,
      washTopSize: 170,
      washTopBlur: 210,
      washBottomSize: 200,
      washBottomBlur: 240,
    };
  }
  return {
    isLandscape,
    captionSide: 120,
    captionBottom: 126,
    captionMaxWidth: 1540,
    captionFontSize: 48,
    translationMaxWidth: 1400,
    translationFontSize: 24,
    mastheadTop: 44,
    mastheadSide: 100,
    titleMaxWidth: 1600,
    titleFontSize: 52,
    titleFontWeight: 760,
    titleStrokeWidth: 0,
    authorMarginTop: 8,
    authorFontSize: 24,
    authorFontWeight: 450,
    signatureSide: 100,
    signatureBottom: 42,
    signatureFontSize: 23,
    hookFontSize: 58,
    hookFirstY: 122,
    hookLineGap: 82,
    keywordFontSize: 390,
    keywordStrokeWidth: 13,
    keywordLeftX: 576,
    keywordRightX: 1344,
    keywordY: 760,
    keywordTravel: 1114,
    coverWidth: 524,
    coverHeight: 800,
    washTopSize: 140,
    washTopBlur: 200,
    washBottomSize: 170,
    washBottomBlur: 230,
  };
}

function projectDuration(project) {
  return seconds(
    Math.max(
      1000,
      project.literary.introDurationMs,
      ...project.scenes.map((scene) => scene.endMs),
      ...project.captions.pages.map((page) => page.endMs),
      ...project.captions.words.map((word) => word.endMs),
    ),
  );
}

function stripCaptionPunctuation(value) {
  return String(value ?? "").replace(/[\p{P}\p{S}]/gu, "").trim();
}

function captionWords(page, words, {stripPunctuation = false} = {}) {
  const indexes = page.wordIndexes ?? [];
  if (!indexes.length) {
    const text = stripPunctuation ? stripCaptionPunctuation(page.text) : page.text;
    return `<span class="caption-plain">${escapeHtml(text)}</span>`;
  }
  return indexes
    .map((index) => {
      const word = words[index];
      if (!word) return "";
      const text = stripPunctuation ? stripCaptionPunctuation(word.text) : word.text;
      if (!text) return "";
      const cjk = /[\u3400-\u9fff]/.test(text) ? " cjk" : "";
      return `<span class="caption-word${cjk}" data-word-index="${index}">${escapeHtml(text)}</span>`;
    })
    .join("");
}

function mergeShortCaptionFragments(pages) {
  return pages.reduce((merged, page) => {
    const previous = merged.at(-1);
    const isPunctuationOnly = /^[\p{P}\s]+$/u.test(String(page.text ?? ""));
    const isShortFragment =
      Array.from(String(page.text ?? "").trim()).length <= 4 && page.endMs - page.startMs <= 800;
    const followsPrevious = previous && page.startMs - previous.endMs <= 250;
    if ((!isPunctuationOnly && !isShortFragment) || !followsPrevious) return [...merged, page];
    merged[merged.length - 1] = {
      ...previous,
      text: `${previous.text ?? ""}${page.text ?? ""}`,
      endMs: Math.max(previous.endMs, page.endMs),
      wordIndexes: [...(previous.wordIndexes ?? []), ...(page.wordIndexes ?? [])],
    };
    return merged;
  }, []);
}

function sceneMarkup(scene, index, visualStartMs = scene.startMs) {
  const start = seconds(visualStartMs);
  const duration = seconds(scene.endMs - visualStartMs);
  const trackIndex = Number.isInteger(scene.trackIndex) ? scene.trackIndex : index % 2;
  return `<section id="${escapeHtml(scene.id)}" class="clip scene" data-start="${start}" data-duration="${duration}" data-track-index="${trackIndex}" style="z-index:${index + 1}"><div id="${escapeHtml(scene.id)}-surface" class="scene-surface"><img id="${escapeHtml(scene.id)}-image" class="scene-image" src="${escapeHtml(scene.image)}" alt="" data-layout-allow-overflow /><div class="image-wash"></div></div></section>`;
}

function captionMarkup(page, project, layout) {
  const id = `captions-${page.id}`;
  const translationText = project.captions.stripPunctuation
    ? stripCaptionPunctuation(page.translation)
    : page.translation;
  const translationStyle = project.captions.singleLine ? ' style="white-space:nowrap;"' : "";
  const translation = project.literary.showTranslation && page.translation
    ? `<div class="caption-translation"${translationStyle}>${escapeHtml(translationText)}</div>`
    : "";
  const singleLine = project.captions.singleLine ? "white-space:nowrap;" : "";
  return `<div id="${escapeHtml(id)}" class="caption-page"><div id="${escapeHtml(id)}-shell" class="caption-shell"><div class="caption-copy" style="${singleLine}">${captionWords(page, project.captions.words, {stripPunctuation: project.captions.stripPunctuation})}</div>${translation}</div></div>`;
}

export function renderCaptionsComposition(project) {
  project = withDefaults(project);
  const duration = projectDuration(project);
  const introDurationMs = Math.max(0, project.literary.introDurationMs);
  const {width, height} = project.format;
  const {style} = project;
  const layout = compositionLayout(project.format, style);
  const visiblePages = project.captions.pages
    .map((page) => ({...page, startMs: Math.max(page.startMs, introDurationMs)}))
    .filter((page) => page.endMs > page.startMs);
  const pages = project.captions.sentencePerPage
    ? visiblePages
    : mergeShortCaptionFragments(visiblePages);
  const data = {
    duration,
    pages: pages.map((page) => ({
      id: `captions-${page.id}`,
      start: seconds(page.startMs),
      duration: seconds(page.endMs - page.startMs),
    })),
    words: project.captions.words.map((word, index) => ({
      index,
      start: seconds(word.startMs),
      end: seconds(word.endMs),
    })),
  };
  return `<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8">
  </head>
  <body>
    <template id="captions-template">
      <style>
        @font-face {
          font-family: "Noto Serif SC Variable";
          src: url("assets/fonts/noto-serif-sc-variable.ttf") format("truetype");
          font-style: normal;
          font-weight: 200 900;
          font-display: block;
        }
        @font-face {
          font-family: "Noto Sans SC Variable";
          src: url("assets/fonts/noto-sans-sc-variable.ttf") format("truetype");
          font-style: normal;
          font-weight: 100 900;
          font-display: block;
        }
        #root {
          position: absolute;
          inset: 0;
          width: ${width}px;
          height: ${height}px;
          overflow: hidden;
          color: ${style.foreground};
          font-family: "Noto Serif SC Variable", serif;
        }
        .caption-page {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: flex-end;
          justify-content: center;
          padding: 0 ${layout.captionSide}px ${layout.captionBottom}px;
        }
        .caption-shell {
          width: fit-content;
          max-width: ${layout.captionMaxWidth}px;
          text-align: center;
          text-shadow: 0 3px 12px rgba(0, 0, 0, 0.95), 0 0 30px rgba(0, 0, 0, 0.72);
          will-change: transform, opacity;
        }
        .caption-copy {
          max-width: ${layout.captionMaxWidth}px;
          color: ${style.foreground};
          font-size: ${layout.captionFontSize}px;
          font-weight: 650;
          line-height: 1.34;
          letter-spacing: 0;
          text-align: center;
          text-wrap: balance;
        }
        .caption-word {
          display: inline-block;
          margin-left: 0.14em;
          color: ${style.foreground};
          opacity: 0.82;
          transform-origin: 50% 60%;
          will-change: transform, opacity, text-shadow;
        }
        .caption-word:first-child,
        .caption-word.cjk,
        .caption-word.cjk + .caption-word { margin-left: 0; }
        .caption-translation {
          margin-top: 10px;
          max-width: ${layout.translationMaxWidth}px;
          color: rgba(244, 241, 232, 0.82);
          font-family: "Noto Sans SC Variable", sans-serif;
          font-size: ${layout.translationFontSize}px;
          font-weight: 380;
          line-height: 1.35;
          letter-spacing: 0;
          text-align: center;
          text-wrap: balance;
        }
        .caption-plain { display: inline; }
      </style>

      <div id="root" data-composition-id="captions" data-start="0" data-duration="${duration}" data-width="${width}" data-height="${height}">
        ${pages.map((page) => captionMarkup(page, project, layout)).join("\n        ")}
      </div>

      <script>
        window.__timelines = window.__timelines || {};
        var captionsData = ${JSON.stringify(data)};
        var captionsTimeline = gsap.timeline({paused: true});
        var captionShells = [...document.querySelectorAll("#root .caption-shell")];
        captionsTimeline.set(captionShells, {opacity: 0}, 0);
        captionsData.pages.forEach((page) => {
          captionsTimeline.fromTo(
            \`#\${page.id}-shell\`,
            {y: 18, opacity: 0},
            {y: 0, opacity: 1, duration: 0.48, ease: "sine.out"},
            page.start,
          );
          if (page.duration > 0.7) {
            captionsTimeline.to(
              \`#\${page.id}-shell\`,
              {y: -10, opacity: 0, duration: 0.28, ease: "power2.in"},
              page.start + page.duration - 0.28,
            );
          } else {
            captionsTimeline.set(\`#\${page.id}-shell\`, {opacity: 0}, page.start + page.duration);
          }
        });

        var captionWordElements = new Map(
          [...document.querySelectorAll("#root [data-word-index]")]
            .map((element) => [Number(element.dataset.wordIndex), element]),
        );
        var captionDriver = {time: 0};
        var captionAttack = 0.14;
        var captionRelease = 0.28;
        var captionRest = 0.14;
        captionsTimeline.to(
          captionDriver,
          {
            time: captionsData.duration,
            duration: captionsData.duration,
            ease: "none",
            onUpdate: () => {
              for (var word of captionsData.words) {
                var element = captionWordElements.get(word.index);
                if (!element) continue;
                var envelope = 0;
                if (captionDriver.time >= word.start && captionDriver.time < word.end) {
                  envelope = Math.min((captionDriver.time - word.start) / captionAttack, 1);
                } else if (captionDriver.time >= word.end && captionDriver.time < word.end + captionRelease) {
                  envelope = 1 - ((captionDriver.time - word.end) / captionRelease) * (1 - captionRest);
                } else if (captionDriver.time >= word.end + captionRelease) {
                  envelope = captionRest;
                }
                element.style.opacity = String(0.82 + envelope * 0.18);
                element.style.transform = \`scale(\${1 + envelope * 0.045})\`;
                element.style.textShadow = \`0 2px 14px rgba(0,0,0,0.92), 0 0 \${envelope * 16}px rgba(217,227,214,\${envelope * 0.42})\`;
              }
            },
          },
          0,
        );
        window.__timelines["captions"] = captionsTimeline;
      </script>
    </template>
  </body>
</html>
`;
}

export function renderComposition(
  project,
  {
    hasNarration = true,
    hasBgm = true,
    hasIntroVideo = false,
    hasWaterDrop = false,
    hasCoverSwitch = false,
  } = {},
) {
  project = withDefaults(project);
  const introDurationMs = Math.max(0, project.literary.introDurationMs);
  const duration = projectDuration(project);
  const introDuration = seconds(Math.min(introDurationMs, duration * 1000));
  const bodyDuration = Math.max(0.001, Number((duration - introDuration).toFixed(3)));
  const {width, height, fps} = project.format;
  const {style, literary} = project;
  const layout = compositionLayout(project.format, style);
  const visibleCaptionPages = mergeShortCaptionFragments(
    project.captions.pages
      .map((page) => ({...page, startMs: Math.max(page.startMs, introDurationMs)}))
      .filter((page) => page.endMs > page.startMs),
  );
  const introImage = project.scenes[0]?.image ?? "";
  const rippleTexture = literary.rippleTexture || introImage;
  const announcementStartIndex = project.captions.pages.findIndex((page) =>
    String(page.text || "").includes("今天分享"),
  );
  const hookEndPage = announcementStartIndex > 0
    ? project.captions.pages[announcementStartIndex - 1]
    : project.captions.pages[0];
  let announcementEndIndex = announcementStartIndex;
  while (
    announcementEndIndex >= 0
    && announcementEndIndex < project.captions.pages.length - 1
    && !/[。！？!?]$/u.test(String(project.captions.pages[announcementEndIndex]?.text || "").trim())
  ) {
    announcementEndIndex += 1;
  }
  const announcementEndPage = announcementStartIndex >= 0
    ? project.captions.pages[announcementEndIndex]
    : project.captions.pages[1];
  const hookEnd = Math.min(
    introDuration,
    seconds(hookEndPage?.endMs ?? Math.min(introDurationMs, 3200)),
  );
  const coverStart = Math.min(introDuration, Math.max(1.8, hookEnd));
  const maskRetractDuration = Number(
    Math.min(1.48, Math.max(0.24, coverStart - 0.08)).toFixed(3),
  );
  const maskRetractStart = Number((coverStart - maskRetractDuration).toFixed(3));
  const spokenIntroEnd = seconds(announcementEndPage?.endMs ?? introDurationMs);
  const waterDropAt = Math.max(
    coverStart + 1.4,
    Math.min(introDuration - 0.42, spokenIntroEnd - 0.08),
  );
  const coverExitAt = waterDropAt;
  const introVideoDuration = Math.min(coverStart, introDuration);
  const rippleDuration = 1.1;
  const waterDropDuration = project.audio.waterDropDurationMs
    ? seconds(project.audio.waterDropDurationMs)
    : 1;
  const coverSwitchDuration = project.audio.coverSwitchDurationMs
    ? seconds(project.audio.coverSwitchDurationMs)
    : 0.35;
  const coverSwitchMediaStart = seconds(project.audio.coverSwitchMediaStartMs ?? 0);
  const coverImages = literary.coverImages.length
    ? literary.coverImages
    : [
        "assets/images/book-cover-pride.jpg",
        "assets/images/book-cover-little-prince.jpg",
        "assets/images/book-cover-solitude.jpg",
        "assets/images/book-cover-to-live.jpg",
        "assets/images/book-cover-walden.png",
        "assets/images/book-cover-my-altai-cropped.jpg",
      ];
  const coverTimingMode = literary.coverTimingMode === "power" ? "power" : "last-slow";
  const coverTimingPower = Math.min(
    2,
    Math.max(1, Number(literary.coverTimingPower) || 1.35),
  );
  const coverInterval = Math.max(0, waterDropAt - coverStart);
  const coverMontageSpan = coverTimingMode === "power" && coverImages.length > 1
    ? Math.min((coverImages.length - 1) * 0.22, Math.max(0, coverInterval - 0.36))
    : coverInterval;
  const coverStarts = coverTimingMode === "power"
    ? coverImages.map((_, index) => {
        if (coverImages.length <= 1) return coverStart;
        const progress = index / (coverImages.length - 1);
        return Number(
          (coverStart + coverMontageSpan * Math.pow(progress, coverTimingPower)).toFixed(3),
        );
      })
    : (() => {
        const weights = coverImages.map((_, index) => {
          if (index === coverImages.length - 1) return 7;
          return 1;
        });
        const weightTotal = weights.reduce((sum, weight) => sum + weight, 0) || 1;
        let elapsedWeight = 0;
        return coverImages.map((_, index) => {
          const start = Number((coverStart + coverInterval * (elapsedWeight / weightTotal)).toFixed(3));
          elapsedWeight += weights[index];
          return start;
        });
      })();
  const finalCoverImage = coverImages.at(-1) ?? introImage;
  const captionsHost = visibleCaptionPages.length
    ? `\n      <div id="captions-host" data-composition-id="captions" data-composition-src="compositions/captions.html" style="z-index:42" data-start="0" data-duration="${duration}" data-track-index="4" data-width="${width}" data-height="${height}"></div>`
    : "";
  const introLines = String(literary.introLine || "").split("\n").filter(Boolean).slice(0, 2);
  const keywordCharacters = Array.from(String(literary.introKeyword || "")).slice(0, 2);
  const maskSplitY = Math.round(height * 0.52);
  const firstSceneVisualStartMs = introDuration > 0
    ? Math.max(project.scenes[0]?.startMs ?? 0, Math.round(waterDropAt * 1000))
    : project.scenes[0]?.startMs ?? 0;
  const animationData = {
    duration,
    introDuration,
    scenes: project.scenes.map((scene, index) => ({
      id: scene.id,
      start: seconds(index === 0 ? firstSceneVisualStartMs : scene.startMs),
      duration: seconds(scene.endMs - (index === 0 ? firstSceneVisualStartMs : scene.startMs)),
      motion: scene.motion,
      fadeDuration: index === 0 && introDuration > 0 ? 0.24 : null,
    })),
    bgmVolume: project.audio.bgmVolume,
    coverStart,
    coverStarts,
    coverTimingMode,
    coverTimingPower,
    coverExitAt,
    maskRetractStart,
    maskRetractDuration,
    waterDropAt,
    rippleDuration,
  };

  const narration = hasNarration
    ? `<audio id="narration" src="${escapeHtml(project.audio.narration)}" data-start="0" data-duration="${duration}" data-track-index="10" data-volume="1"></audio>`
    : "";
  const bgm = hasBgm
    ? `<audio id="bgm" src="${escapeHtml(project.audio.bgm)}" data-start="0" data-duration="${duration}" data-track-index="11" data-volume="${project.audio.bgmVolume}"></audio>`
    : "";
  const introVideos = hasIntroVideo && introDuration > 0
    ? `
      <video id="intro-video-full" class="clip intro-video intro-video-full" src="${escapeHtml(literary.introVideo)}" data-start="0" data-duration="${introVideoDuration}" data-track-index="12" muted playsinline></video>`
    : "";
  const waterDrop = hasWaterDrop && introDuration > 0
    ? `<audio id="water-drop" src="${escapeHtml(project.audio.waterDrop)}" data-start="${waterDropAt}" data-duration="${waterDropDuration}" data-track-index="20" data-volume="${project.audio.waterDropVolume}"></audio>`
    : "";
  const coverSwitches = hasCoverSwitch && introDuration > 0
      ? coverImages
        .map((_, index) => {
          const start = coverStarts[index];
          const volume = Number(
            (project.audio.coverSwitchVolume * (index === coverImages.length - 1 ? 1.25 : 1)).toFixed(3),
          );
          return `<audio id="cover-switch-${index + 1}" src="${escapeHtml(project.audio.coverSwitch)}" data-start="${start}" data-media-start="${coverSwitchMediaStart}" data-duration="${coverSwitchDuration}" data-track-index="${21 + index}" data-volume="${volume}"></audio>`;
        })
        .join("\n      ")
    : "";
  const coverMontage = coverImages
    .map(
      (image, index) => `<div id="book-flash-${index + 1}" class="book-flash${index === coverImages.length - 1 ? " book-flash-final" : ""}" data-layout-allow-overflow><div class="book-stage-backdrop" style="background-image:url('${escapeHtml(image)}')" data-layout-allow-overflow></div><img class="book-cover-image" src="${escapeHtml(image)}" alt="" /></div>`,
    )
    .join("");
  const rippleOverlay = introDuration > 0
    ? `
      <div
        id="ripple-waves-host"
        data-composition-id="ripple-waves"
        data-composition-src="compositions/ripple-waves.html"
        style="z-index:5"
        data-start="${waterDropAt}"
        data-duration="${rippleDuration}"
        data-track-index="15"
        data-width="${width}"
        data-height="${height}"
        data-ripple-from="${escapeHtml(finalCoverImage)}"
        data-ripple-to="${escapeHtml(rippleTexture)}"
        data-ripple-width="${width}"
        data-ripple-height="${height}"
        data-ripple-cover-width="${layout.coverWidth}"
        data-ripple-cover-height="${layout.coverHeight}"
        data-layout-allow-overflow
        data-layout-allow-occlusion
      ></div>`
    : "";
  const rippleEdgeGuard = introDuration > 0
    ? `
      <section id="ripple-edge-guard" class="clip ripple-edge-guard" data-start="${waterDropAt}" data-duration="${rippleDuration}" data-track-index="16" data-layout-allow-occlusion>
        <div id="ripple-edge-content" class="ripple-edge-content">
          <div class="ripple-edge-band ripple-edge-band-top"><div class="ripple-edge-source" style="background-image:url('${escapeHtml(finalCoverImage)}')"></div><div class="ripple-edge-target" style="background-image:url('${escapeHtml(rippleTexture)}')"></div></div>
          <div class="ripple-edge-band ripple-edge-band-bottom"><div class="ripple-edge-source" style="background-image:url('${escapeHtml(finalCoverImage)}')"></div><div class="ripple-edge-target" style="background-image:url('${escapeHtml(rippleTexture)}')"></div></div>
        </div>
      </section>`
    : "";
  const intro = introDuration > 0
    ? `
      <section id="intro" class="clip intro" data-start="0" data-duration="${introDuration}" data-track-index="8">
        <svg id="intro-mask-overlay" class="intro-mask-overlay" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true" data-layout-allow-overflow>
          <defs>
            <filter id="intro-hook-dissolve-filter" x="-12%" y="-40%" width="124%" height="180%" color-interpolation-filters="sRGB">
              <feTurbulence id="intro-hook-noise" type="fractalNoise" baseFrequency="0.014 0.045" numOctaves="2" seed="19" result="hook-noise" />
              <feGaussianBlur in="hook-noise" stdDeviation="0.42" result="hook-noise-soft" />
              <feDisplacementMap id="intro-hook-displacement" in="SourceGraphic" in2="hook-noise-soft" scale="0" xChannelSelector="R" yChannelSelector="B" />
            </filter>
            <mask id="intro-cutout-mask" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="-8" y="-8" width="${width + 16}" height="${height + 16}">
              <rect x="-8" y="-8" width="${width + 16}" height="${height + 16}" fill="white" />
              <g id="intro-hook-cutouts" fill="black" filter="url(#intro-hook-dissolve-filter)">
                ${introLines.map((line, index) => `<text class="intro-hook-mask-line" x="${width / 2}" y="${layout.hookFirstY + index * layout.hookLineGap}" text-anchor="middle">${escapeHtml(line)}</text>`).join("\n                ")}
              </g>
              <g id="intro-keyword-cutouts" fill="black">
                <text id="intro-keyword-mask-left" class="intro-keyword-mask" x="${layout.keywordLeftX}" y="${layout.keywordY}" text-anchor="middle">${escapeHtml(keywordCharacters[0] || "")}</text>
                <text id="intro-keyword-mask-right" class="intro-keyword-mask" x="${layout.keywordRightX}" y="${layout.keywordY}" text-anchor="middle">${escapeHtml(keywordCharacters[1] || "")}</text>
              </g>
            </mask>
          </defs>
          <g id="intro-top-mask-panel">
            <rect x="-4" y="-4" width="${width + 8}" height="${maskSplitY + 8}" fill="#050706" mask="url(#intro-cutout-mask)" />
          </g>
          <g id="intro-bottom-mask-panel">
            <rect x="-4" y="${maskSplitY - 4}" width="${width + 8}" height="${height - maskSplitY + 8}" fill="#050706" mask="url(#intro-cutout-mask)" />
          </g>
        </svg>

        <div id="intro-cover-stage" class="intro-cover-stage" data-layout-allow-occlusion>
          ${coverMontage}
        </div>
      </section>`
    : "";
  const masthead = `<section id="masthead" class="clip masthead" data-start="${introDuration}" data-duration="${bodyDuration}" data-track-index="6"><div id="masthead-inner" class="masthead-inner"><div class="book-title">《${escapeHtml(project.title)}》</div><div class="book-author">${escapeHtml(literary.author)} / 著</div></div></section>`;
  const signature = `<section id="signature" class="clip signature" data-start="${introDuration}" data-duration="${bodyDuration}" data-track-index="7"><div id="signature-copy" class="signature-copy">${escapeHtml(literary.signature)}</div></section>`;

  const html = `<!doctype html>
<html lang="zh-CN" data-resolution="${layout.isLandscape ? "landscape" : "portrait"}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${width}, height=${height}" />
    <title>${escapeHtml(project.title)}</title>
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
      @font-face {
        font-family: "Noto Sans SC Variable";
        src: url("assets/fonts/noto-sans-sc-variable.ttf") format("truetype");
        font-style: normal;
        font-weight: 100 900;
        font-display: block;
      }
      @font-face {
        font-family: "Noto Serif SC Variable";
        src: url("assets/fonts/noto-serif-sc-variable.ttf") format("truetype");
        font-style: normal;
        font-weight: 200 900;
        font-display: block;
      }
      @font-face {
        font-family: "Weibei SC";
        src: url("assets/fonts/weibei-sc-bold.otf") format("opentype");
        font-style: normal;
        font-weight: 900;
        font-display: block;
      }
      * { box-sizing: border-box; }
      html, body {
        margin: 0;
        width: ${width}px;
        height: ${height}px;
        overflow: hidden;
        background: ${style.background};
      }
      body {
        font-family: "Noto Serif SC Variable", serif;
        color: ${style.foreground};
      }
        #root {
        position: relative;
        width: ${width}px;
        height: ${height}px;
        overflow: hidden;
      }
      .clip { position: absolute; inset: 0; }
      .base-ground {
        z-index: 0;
        background: ${style.background};
      }
      .scene { overflow: hidden; }
      .scene-surface {
        position: absolute;
        inset: 0;
        overflow: hidden;
        background: ${style.background};
        will-change: opacity;
      }
      .scene-image {
        position: absolute;
        inset: -6%;
        width: 112%;
        height: 112%;
        display: block;
        object-fit: cover;
        will-change: transform;
      }
      .image-wash {
        position: absolute;
        inset: 0;
        background: rgba(7, 13, 10, 0.28);
        box-shadow:
          inset 0 ${layout.washTopSize}px ${layout.washTopBlur}px rgba(3, 6, 5, 0.64),
          inset 0 -${layout.washBottomSize}px ${layout.washBottomBlur}px rgba(3, 6, 5, 0.56);
      }
      .masthead {
        z-index: 40;
      }
      .masthead-inner {
        position: absolute;
        top: ${layout.mastheadTop}px;
        left: ${layout.mastheadSide}px;
        right: ${layout.mastheadSide}px;
        text-align: center;
        text-shadow: 0 4px 24px rgba(0, 0, 0, 0.8);
        will-change: transform, opacity;
      }
      .book-title {
        margin: 0 auto;
        max-width: ${layout.titleMaxWidth}px;
        font-size: ${layout.titleFontSize}px;
        font-weight: ${layout.titleFontWeight};
        -webkit-text-stroke: ${layout.titleStrokeWidth}px currentColor;
        paint-order: stroke fill;
        line-height: 1.24;
        letter-spacing: 0;
        text-wrap: balance;
      }
      .book-author {
        margin-top: ${layout.authorMarginTop}px;
        color: rgba(244, 241, 232, 0.9);
        font-size: ${layout.authorFontSize}px;
        font-weight: ${layout.authorFontWeight};
        line-height: 1.3;
        letter-spacing: 0;
      }
      .signature {
        z-index: 41;
      }
      .signature-copy {
        position: absolute;
        left: ${layout.signatureSide}px;
        right: ${layout.signatureSide}px;
        bottom: ${layout.signatureBottom}px;
        color: rgba(244, 241, 232, 0.82);
        font-size: ${layout.signatureFontSize}px;
        font-weight: 450;
        line-height: 1.2;
        letter-spacing: 0;
        text-align: center;
        text-shadow: 0 2px 18px rgba(0, 0, 0, 0.9);
        will-change: opacity;
      }
      .intro {
        z-index: auto;
        overflow: hidden;
      }
      .intro-video {
        position: absolute;
        inset: 0;
        width: ${width}px;
        height: ${height}px;
        display: block;
        object-fit: cover;
        filter: saturate(0.72) contrast(1.03) brightness(0.82);
        will-change: opacity, transform;
      }
      .intro-video-full {
        z-index: 12;
      }
      .intro-mask-overlay {
        position: absolute;
        inset: 0;
        width: ${width}px;
        height: ${height}px;
        z-index: 14;
        overflow: visible;
      }
      #intro-top-mask-panel,
      #intro-bottom-mask-panel {
        will-change: transform;
      }
      .intro-hook-mask-line {
        font-family: "Noto Serif SC Variable", serif;
        font-size: ${layout.hookFontSize}px;
        font-weight: 760;
        letter-spacing: 0;
      }
      #intro-hook-cutouts {
        transform-origin: 50% 16%;
        will-change: transform, opacity;
      }
      .intro-keyword-mask {
        font-family: "Weibei SC", "Noto Serif SC Variable", serif;
        font-size: ${layout.keywordFontSize}px;
        font-weight: 900;
        letter-spacing: 0;
        stroke: #000;
        stroke-width: ${layout.keywordStrokeWidth}px;
        stroke-linecap: round;
        stroke-linejoin: round;
        paint-order: stroke fill;
        will-change: transform, opacity;
      }
      .intro-cover-stage {
        position: absolute;
        inset: 0;
        z-index: 18;
        overflow: hidden;
        background: #131712;
        opacity: 0;
        will-change: opacity;
      }
      .book-flash {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        overflow: hidden;
        opacity: 0;
        will-change: transform, opacity;
      }
      .book-stage-backdrop {
        position: absolute;
        inset: -8%;
        background-position: center;
        background-size: cover;
        filter: blur(34px) saturate(0.74) brightness(0.56);
        opacity: 0.78;
        transform: scale(1.13);
      }
      .book-flash::after {
        content: "";
        position: absolute;
        inset: 0;
        background: rgba(5, 7, 6, 0.16);
      }
      .book-cover-image {
        position: relative;
        z-index: 1;
        display: block;
        width: ${layout.coverWidth}px;
        height: ${layout.coverHeight}px;
        object-fit: cover;
        border: 3px solid rgba(244, 241, 232, 0.58);
        border-radius: 7px;
        box-shadow: 0 30px 100px rgba(0, 0, 0, 0.56), 0 0 30px rgba(244, 241, 232, 0.2);
        transform-origin: 50% 50%;
        will-change: transform, opacity;
      }
      .book-flash-final .book-cover-image {
        width: ${layout.coverWidth}px;
        height: ${layout.coverHeight}px;
      }
      .ripple-edge-guard {
        z-index: 50;
      }
      .ripple-edge-content {
        position: absolute;
        inset: 0;
        will-change: opacity;
      }
      .ripple-edge-band {
        position: absolute;
        left: 0;
        width: ${width}px;
        height: 4px;
        overflow: hidden;
        background: #313733;
      }
      .ripple-edge-band-top {
        top: 0;
      }
      .ripple-edge-band-bottom {
        bottom: 0;
      }
      .ripple-edge-source,
      .ripple-edge-target {
        position: absolute;
        inset: 0;
        background-position: center;
        background-repeat: no-repeat;
        background-size: cover;
      }
      .ripple-edge-source {
        filter: saturate(0.64) brightness(0.32);
      }
      .ripple-edge-target {
        opacity: 0;
        filter: brightness(0.36);
      }
      .ripple-edge-band-top .ripple-edge-source,
      .ripple-edge-band-top .ripple-edge-target {
        background-position-y: top;
      }
      .ripple-edge-band-bottom .ripple-edge-source,
      .ripple-edge-band-bottom .ripple-edge-target {
        background-position-y: bottom;
      }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${duration}" data-width="${width}" data-height="${height}" data-fps="${fps}">
      <div id="base-ground" class="clip base-ground" data-start="0" data-duration="${duration}" data-track-index="5"></div>
${project.scenes.map((scene, index) => sceneMarkup(scene, index, index === 0 ? firstSceneVisualStartMs : scene.startMs)).join("\n")}
${masthead}
${signature}
${captionsHost}
${introVideos}
${intro}
${rippleOverlay}
${rippleEdgeGuard}
      ${narration}
      ${bgm}
      ${waterDrop}
      ${coverSwitches}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const DATA = ${JSON.stringify(animationData)};
      const tl = gsap.timeline({paused: true});
      const motion = {
        "push-in": [{scale: 1.02, x: 0, y: 0}, {scale: 1.09, x: -10, y: -12}],
        "pull-out": [{scale: 1.1, x: -8, y: -10}, {scale: 1.025, x: 0, y: 0}],
        "pan-left": [{scale: 1.07, x: 34, y: -6}, {scale: 1.07, x: -34, y: 6}],
        "pan-right": [{scale: 1.07, x: -34, y: 6}, {scale: 1.07, x: 34, y: -6}],
      };


      DATA.scenes.forEach((scene) => {
        const [from, to] = motion[scene.motion];
        const fadeDuration = scene.fadeDuration ?? Math.min(0.8, scene.duration * 0.22);
        tl.fromTo(
          \`#\${scene.id}-surface\`,
          {opacity: 0},
          {opacity: 1, duration: fadeDuration, ease: "sine.out"},
          scene.start,
        );
        tl.fromTo(
          \`#\${scene.id}-image\`,
          from,
          {...to, duration: scene.duration, ease: "none"},
          scene.start,
        );
        if (scene.duration > fadeDuration * 2) {
          tl.to(
            \`#\${scene.id}-surface\`,
            {opacity: 0, duration: fadeDuration, ease: "sine.in"},
            scene.start + scene.duration - fadeDuration,
          );
        }
      });

      if (DATA.introDuration > 0) {
        tl.fromTo("#intro-video-full", {scale: 1.02}, {scale: 1.08, duration: ${introVideoDuration}, ease: "none"}, 0);
        tl.fromTo("#intro-hook-cutouts", {y: -12, opacity: 0}, {y: 0, opacity: 1, duration: 0.44, ease: "power3.out"}, 0.08);
        tl.fromTo(
          "#intro-keyword-mask-left",
          {x: -${layout.keywordTravel}, opacity: 0},
          {x: 0, opacity: 1, duration: 0.72, ease: "power3.out"},
          0.12,
        );
        tl.fromTo(
          "#intro-keyword-mask-right",
          {x: ${layout.keywordTravel}, opacity: 0},
          {x: 0, opacity: 1, duration: 0.72, ease: "power3.out"},
          0.16,
        );
        tl.fromTo(
          "#intro-hook-displacement",
          {attr: {scale: 0}},
          {attr: {scale: 28}, duration: 0.48, ease: "sine.in"},
          1.08,
        );
        tl.to("#intro-hook-cutouts", {y: -14, opacity: 0, duration: 0.48, ease: "sine.in"}, 1.08);
        tl.to(
          "#intro-top-mask-panel",
          {y: -${maskSplitY}, duration: DATA.maskRetractDuration, ease: "sine.inOut"},
          DATA.maskRetractStart,
        );
        tl.to(
          "#intro-bottom-mask-panel",
          {y: ${height - maskSplitY}, duration: DATA.maskRetractDuration, ease: "sine.inOut"},
          DATA.maskRetractStart,
        );

        const coverFlashes = [...document.querySelectorAll(".book-flash")];
        tl.set("#intro-cover-stage", {opacity: 1}, DATA.coverStart);
        coverFlashes.forEach((flash, index) => {
          const start = DATA.coverStarts[index];
          const nextStart = DATA.coverStarts[index + 1] ?? DATA.coverExitAt;
          const displayDuration = Math.max(0.08, nextStart - start);
          if (index > 0) tl.set(coverFlashes[index - 1], {opacity: 0}, start);
          tl.set(flash, {opacity: 1}, start);
          tl.fromTo(
            flash.querySelector(".book-cover-image"),
            {scale: index === coverFlashes.length - 1 ? 1.04 : 1.1},
            {
              scale: 1,
              duration: index === coverFlashes.length - 1 ? Math.min(0.5, displayDuration) : displayDuration,
              ease: "sine.out",
            },
            start,
          );
        });

          tl.to("#intro-cover-stage", {opacity: 0, duration: 0.08, ease: "sine.inOut"}, DATA.coverExitAt);
          tl.set("#intro-cover-stage", {opacity: 0}, DATA.coverExitAt + 0.08);
          tl.fromTo(
            ".ripple-edge-target",
            {opacity: 0},
            {opacity: 1, duration: DATA.rippleDuration, ease: "power1.inOut"},
            DATA.waterDropAt,
          );
          tl.to(
            "#ripple-edge-content",
            {opacity: 0, duration: 0.12, ease: "sine.inOut"},
            DATA.waterDropAt + DATA.rippleDuration - 0.12,
          );
          tl.set("#ripple-edge-content", {opacity: 0}, DATA.waterDropAt + DATA.rippleDuration);
        }

      tl.fromTo(
        "#masthead-inner",
        {y: -22, opacity: 0},
        {y: 0, opacity: 1, duration: 0.78, ease: "power3.out"},
        DATA.introDuration + 0.08,
      );
      tl.fromTo(
        "#signature-copy",
        {opacity: 0},
        {opacity: 1, duration: 0.9, ease: "sine.out"},
        DATA.introDuration + 0.34,
      );

      if (document.getElementById("bgm")) {
        tl.fromTo("#bgm", {volume: 0}, {volume: DATA.bgmVolume, duration: 1.2, ease: "none"}, 0);
        if (document.getElementById("water-drop")) {
          tl.to("#bgm", {volume: DATA.bgmVolume * 0.72, duration: 0.2, ease: "sine.inOut"}, DATA.waterDropAt - 0.1);
          tl.to("#bgm", {volume: DATA.bgmVolume, duration: 0.9, ease: "sine.inOut"}, DATA.waterDropAt + 0.32);
        }
        if (DATA.duration > 2) {
          tl.to("#bgm", {volume: 0, duration: 1.5, ease: "none"}, DATA.duration - 1.5);
        }
      }
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;
  return html.replace(
    /<style>([\s\S]*?)<\/style>/,
    (_, css) => `<style>${css.replace(/\s+/g, " ").trim()}</style>`,
  );
}

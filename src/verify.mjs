function parseFrameRate(value) {
  if (typeof value === "number") return value;
  const [numerator, denominator = "1"] = String(value ?? "0").split("/");
  const result = Number(numerator) / Number(denominator);
  return Number.isFinite(result) ? result : 0;
}

export function validateOutputReport({
  project,
  outputProbe,
  narrationProbe,
  rootDuration,
  narrationSlotDuration,
  toleranceSeconds = 1.25,
}) {
  const errors = [];
  const video = outputProbe.streams?.find((stream) => stream.codec_type === "video");
  const audio = outputProbe.streams?.find((stream) => stream.codec_type === "audio");
  const outputDuration = Number(outputProbe.format?.duration ?? video?.duration ?? 0);
  const expectedDuration = Math.max(
    1,
    ...project.scenes.map((scene) => scene.endMs / 1000),
    ...project.captions.words.map((word) => word.endMs / 1000),
    ...project.captions.pages.map((page) => page.endMs / 1000),
  );
  const lastWordEnd = Math.max(0, ...project.captions.words.map((word) => word.endMs / 1000));
  const narrationDuration = Number(narrationProbe?.format?.duration ?? 0);

  if (!video) errors.push("output has no video stream");
  if (!audio) errors.push("output has no audio stream");
  if (video && (video.width !== project.format.width || video.height !== project.format.height)) {
    errors.push(
      `output geometry is ${video.width}x${video.height}; expected ${project.format.width}x${project.format.height}`,
    );
  }
  if (video && Math.abs(parseFrameRate(video.avg_frame_rate) - project.format.fps) > 0.1) {
    errors.push(`output frame rate is ${parseFrameRate(video.avg_frame_rate)}; expected ${project.format.fps}`);
  }
  if (!Number.isFinite(outputDuration) || outputDuration < expectedDuration - toleranceSeconds) {
    errors.push(`output duration is ${outputDuration}s; expected at least ${expectedDuration - toleranceSeconds}s`);
  }
  if (Math.abs(rootDuration - expectedDuration) > 0.02) {
    errors.push(`composition duration is ${rootDuration}s; project duration is ${expectedDuration}s`);
  }
  if (narrationSlotDuration + 0.001 < rootDuration) {
    errors.push(`narration slot ends at ${narrationSlotDuration}s before composition end ${rootDuration}s`);
  }
  if (lastWordEnd && narrationDuration + toleranceSeconds < lastWordEnd) {
    errors.push(`narration media is ${narrationDuration}s but timestamps continue to ${lastWordEnd}s`);
  }
  return {
    ok: errors.length === 0,
    errors,
    expectedDuration,
    outputDuration,
    narrationDuration,
    width: video?.width ?? null,
    height: video?.height ?? null,
    fps: video ? parseFrameRate(video.avg_frame_rate) : null,
  };
}

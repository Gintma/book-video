import {readFile, writeFile} from "node:fs/promises";
import path from "node:path";
import {parseSubtitlePayload} from "./captions.mjs";
import {ensureParent, writeJson} from "./io.mjs";

function endpoint(host) {
  return `${host.replace(/\/$/, "")}/v1/t2a_v2`;
}

async function fetchChecked(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`MiniMax request failed (${response.status}): ${body.slice(0, 800)}`);
  }
  return response;
}

async function downloadResource(value) {
  if (typeof value !== "string" || !value) throw new Error("MiniMax returned an empty resource");
  if (/^https?:\/\//.test(value)) {
    const response = await fetchChecked(value);
    return Buffer.from(await response.arrayBuffer());
  }
  if (/^[0-9a-f]+$/i.test(value) && value.length % 2 === 0) return Buffer.from(value, "hex");
  throw new Error("MiniMax returned an unsupported audio resource format");
}

function findSubtitleResource(response) {
  const data = response.data ?? {};
  return (
    data.subtitle_file ??
    data.subtitle_url ??
    data.subtitle ??
    response.subtitle_file ??
    response.subtitle_url ??
    response.subtitle
  );
}

async function resolveSubtitle(resource) {
  if (resource && typeof resource === "string" && /^https?:\/\//.test(resource)) {
    const response = await fetchChecked(resource);
    const text = await response.text();
    return parseSubtitlePayload(text);
  }
  return parseSubtitlePayload(resource);
}

export async function materializeMiniMaxNarration({root, project, response, outputPath}) {
  const audioResource = response.data?.audio ?? response.data?.audio_url;
  const subtitleResource = findSubtitleResource(response);
  const words = subtitleResource
    ? await resolveSubtitle(subtitleResource)
    : parseSubtitlePayload(response);
  if (!words.length) {
    throw new Error(
      "MiniMax returned audio but no parseable word timestamps. Raw response was saved for adapter updates.",
    );
  }

  const absoluteOutput = path.resolve(root, outputPath);
  await ensureParent(absoluteOutput);
  await writeFile(absoluteOutput, await downloadResource(audioResource));
  const audioDurationMs = Number(response.extra_info?.audio_length);
  return {
    words,
    audioPath: outputPath,
    audioDurationMs: Number.isFinite(audioDurationMs) && audioDurationMs > 0 ? audioDurationMs : null,
    raw: response,
  };
}

export async function generateMiniMaxNarration({root, project, scriptPath, outputPath, rawPath}) {
  const apiKey = process.env.MINIMAX_API_KEY;
  if (!apiKey) throw new Error("MINIMAX_API_KEY is missing from .env.local");
  const host = process.env.MINIMAX_API_HOST || "https://api.minimaxi.com";
  const text = (await readFile(path.resolve(root, scriptPath), "utf8")).trim();
  if (!text) throw new Error(`${scriptPath} is empty`);

  const response = await fetchChecked(endpoint(host), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: project.voice.model,
      text,
      stream: false,
      voice_setting: {
        voice_id: project.voice.voiceId,
        speed: project.voice.speed,
        vol: project.voice.volume,
        pitch: project.voice.pitch,
        emotion: project.voice.emotion,
      },
      audio_setting: {
        sample_rate: 32000,
        bitrate: 128000,
        format: "mp3",
        channel: 1,
      },
      language_boost: "Chinese",
      subtitle_enable: true,
      subtitle_type: "word",
      output_format: "url",
    }),
  }).then((result) => result.json());

  if (response.base_resp?.status_code && response.base_resp.status_code !== 0) {
    throw new Error(`MiniMax API error: ${response.base_resp.status_msg || response.base_resp.status_code}`);
  }

  await writeJson(path.resolve(root, rawPath), response);
  return materializeMiniMaxNarration({root, project, response, outputPath});
}

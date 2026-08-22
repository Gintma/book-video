import {writeFile} from "node:fs/promises";
import path from "node:path";
import {ensureParent} from "./io.mjs";

async function fetchChecked(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Pexels request failed (${response.status}): ${body.slice(0, 800)}`);
  }
  return response;
}

export async function searchPexels(query, {apiKey, perPage = 12, orientation = "portrait"} = {}) {
  if (!apiKey) throw new Error("PEXELS_API_KEY is missing from .env.local");
  const params = new URLSearchParams({
    query,
    orientation,
    size: "large",
    locale: "zh-CN",
    per_page: String(perPage),
  });
  const response = await fetchChecked(`https://api.pexels.com/v1/search?${params}`, {
    headers: {Authorization: apiKey},
  });
  const body = await response.json();
  return {
    photos: body.photos ?? [],
    remaining: response.headers.get("x-ratelimit-remaining"),
  };
}

export function choosePhoto(photos, usedIds = new Set()) {
  const unused = photos.filter((photo) => !usedIds.has(photo.id));
  const candidates = unused.length ? unused : photos;
  return candidates
    .filter((photo) => photo.src?.original)
    .sort((a, b) => b.height / b.width - a.height / a.width || b.width * b.height - a.width * a.height)[0];
}

export async function downloadPhoto(photo, destination) {
  const response = await fetchChecked(photo.src.original);
  await ensureParent(destination);
  await writeFile(destination, Buffer.from(await response.arrayBuffer()));
  return {
    id: photo.id,
    photographer: photo.photographer,
    photographerUrl: photo.photographer_url,
    sourceUrl: photo.url,
    localPath: destination,
  };
}

export function sceneImagePath(sceneId) {
  return path.posix.join("assets", "images", `${sceneId}.jpg`);
}

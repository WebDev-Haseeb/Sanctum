export function extractYouTubeId(input: string): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes("youtu.be")) {
      return url.pathname.slice(1).slice(0, 11) || null;
    }
    if (url.hostname.includes("youtube.com")) {
      const v = url.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const m = url.pathname.match(/\/(embed|shorts|v)\/([a-zA-Z0-9_-]{11})/);
      if (m) return m[2];
    }
  } catch {
    /* not a url */
  }
  return null;
}

export type YtMeta = { videoId: string; title: string; thumbnail: string };

export async function fetchYouTubeMeta(videoId: string): Promise<YtMeta> {
  const fallback: YtMeta = {
    videoId,
    title: `YouTube · ${videoId}`,
    thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
  try {
    const res = await fetch(
      `https://noembed.com/embed?url=https://www.youtube.com/watch?v=${videoId}`,
    );
    if (!res.ok) return fallback;
    const j = (await res.json()) as { title?: string; thumbnail_url?: string };
    return {
      videoId,
      title: j.title || fallback.title,
      thumbnail: j.thumbnail_url || fallback.thumbnail,
    };
  } catch {
    return fallback;
  }
}

export interface Segment {
  tags: string[]; // Tags that only apply to this segment.
  initSection: string | null; // `#EXT-X-MAP` tag that applies to this segment.
  url: string;
  isLive: boolean;
}

export interface Playlist {
  header: string[];
  targetDuration: number;
  mediaSequence: number;
  segments: Segment[];
}

/**
 * Returns whether a Video Weaver playlist contains an ad.
 * @param playlist
 * @returns
 */
export function includesAd(playlist: string): boolean {
  return playlist.toLowerCase().includes("stitched-ad");
}

/**
 * Parses a media playlist, leaving out ad metadata and prefetch hints.
 * @param text
 * @param playlistUrl Used to resolve relative URLs.
 * @returns
 */
export function parsePlaylist(text: string, playlistUrl: string): Playlist {
  const playlist: Playlist = {
    header: [],
    targetDuration: 0,
    mediaSequence: 0,
    segments: [],
  };
  let tags: string[] = [];
  let initSection: string | null = null;
  let isLive = true;

  for (const line of text.split(/\r?\n/)) {
    if (line === "") continue;
    const [tag] = line.split(":", 1);
    const value = line.substring(tag.length + 1);
    if (!line.startsWith("#")) {
      const url = new URL(line, playlistUrl).href;
      playlist.segments.push({ tags, initSection, url, isLive });
      tags = [];
      isLive = true;
      continue;
    }
    switch (tag) {
      case "#EXTM3U":
      case "#EXT-X-VERSION":
      case "#EXT-X-TWITCH-PREFETCH":
        break;
      case "#EXT-X-TARGETDURATION":
        playlist.targetDuration = Number(value);
        break;
      case "#EXT-X-MEDIA-SEQUENCE":
        playlist.mediaSequence = Number(value);
        break;
      case "#EXT-X-MAP":
        initSection = line.replace(
          /URI="([^"]+)"/,
          (_, uri) => `URI="${new URL(uri, playlistUrl).href}"`
        );
        break;
      case "#EXTINF":
        // Live segments are titled "live", ad segments are not.
        isLive = /,live\b/i.test(value);
        tags.push(line);
        break;
      case "#EXT-X-BYTERANGE":
      case "#EXT-X-DISCONTINUITY":
      case "#EXT-X-PROGRAM-DATE-TIME":
      case "#EXT-X-TWITCH-LIVE-SEQUENCE":
        tags.push(line);
        break;
      default:
        if (!isAdDateRange(line)) playlist.header.push(line);
        break;
    }
  }

  return playlist;
}

export function stringifyPlaylist(playlist: Playlist): string {
  const { header, targetDuration, mediaSequence, segments } = playlist;
  const hasInitSection = segments.some(segment => segment.initSection != null);
  const lines = [
    "#EXTM3U",
    `#EXT-X-VERSION:${hasInitSection ? 6 : 3}`,
    `#EXT-X-TARGETDURATION:${targetDuration}`,
    `#EXT-X-MEDIA-SEQUENCE:${mediaSequence}`,
    ...header,
  ];
  let initSection: string | null = null;
  for (const segment of segments) {
    if (segment.initSection != null && segment.initSection !== initSection) {
      initSection = segment.initSection;
      lines.push(initSection);
    }
    lines.push(...segment.tags, segment.url);
  }
  return lines.join("\n") + "\n";
}

/**
 * Marks the first segment as coming from a different source than the previous
 * one.
 * @param segments
 * @returns
 */
export function startWithDiscontinuity(segments: Segment[]): Segment[] {
  if (segments.length === 0) return segments;
  const [first, ...others] = segments;
  if (first.tags.includes("#EXT-X-DISCONTINUITY")) return segments;
  return [
    { ...first, tags: ["#EXT-X-DISCONTINUITY", ...first.tags] },
    ...others,
  ];
}

function isAdDateRange(line: string): boolean {
  if (line.includes('X-TV-TWITCH-STREAM-SOURCE="live"')) return false;
  return /CLASS="twitch-(?:stitched-ad|ad-quartile|stream-source|trigger)"/.test(
    line
  );
}

/**
 * Player types to request, in order of preference. Twitch decides whether to
 * insert ads per player type.
 */
export const BACKUP_PLAYER_TYPES: readonly string[] = [
  "mobile_player",
  "popout",
  "embed",
  "site",
  "autoplay", // Limited to 360p, last resort.
];

/**
 * Returns whether a Video Weaver playlist contains an ad.
 * @param playlist
 * @returns
 */
export function includesAd(playlist: string): boolean {
  return playlist.toLowerCase().includes("stitched-ad");
}

/**
 * Removes ad segments from a Video Weaver playlist. Live segments are titled
 * "live" (e.g. `#EXTINF:2.000,live`), ad segments are not.
 * @param playlist
 * @returns
 */
export function removeAdSegments(playlist: string): string {
  const output: string[] = [];
  let segmentTags: string[] = []; // Tags that apply to the next segment.
  let isLiveSegment = true;
  let removedBeforeFirstLive = 0;
  let hasLiveSegment = false;

  for (const line of playlist.split(/\r?\n/)) {
    if (line === "") continue;
    if (!line.startsWith("#")) {
      // Segment URL.
      if (isLiveSegment) {
        output.push(...segmentTags, line);
        hasLiveSegment = true;
      } else if (!hasLiveSegment) {
        removedBeforeFirstLive++;
      }
      segmentTags = [];
      isLiveSegment = true;
    } else if (line.startsWith("#EXTINF:")) {
      isLiveSegment = /^#EXTINF:[\d.]+,live\b/i.test(line);
      segmentTags.push(line);
    } else if (
      line.startsWith("#EXT-X-DISCONTINUITY") ||
      line.startsWith("#EXT-X-PROGRAM-DATE-TIME:") ||
      line.startsWith("#EXT-X-TWITCH-LIVE-SEQUENCE:")
    ) {
      segmentTags.push(line);
    } else if (
      line.startsWith("#EXT-X-TWITCH-PREFETCH:") ||
      (line.startsWith("#EXT-X-DATERANGE:") && isAdDateRange(line))
    ) {
      continue;
    } else {
      output.push(line);
    }
  }

  // Keep the sequence number of the first remaining segment.
  return (
    output
      .map(line => {
        const match = /^#EXT-X-MEDIA-SEQUENCE:(\d+)$/.exec(line);
        if (match == null) return line;
        return `#EXT-X-MEDIA-SEQUENCE:${Number(match[1]) + removedBeforeFirstLive}`;
      })
      .join("\n") + "\n"
  );
}

function isAdDateRange(line: string): boolean {
  if (line.includes('X-TV-TWITCH-STREAM-SOURCE="live"')) return false;
  return /CLASS="twitch-(?:stitched-ad|ad-quartile|stream-source|trigger)"/.test(
    line
  );
}

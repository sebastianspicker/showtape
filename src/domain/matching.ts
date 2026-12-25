/** Version notes such as "Live at Wembley"; the word boundary keeps "Livelihood" a title. */
const startsMetadata = (value: string) =>
  /^\s*(?:\d{4}\s+)?(?:live|acoustic|remaster(?:ed)?|radio edit|bonus track)(?![\p{L}\p{N}])/iu.test(
    value
  );
const whitespace = /\s/u;
const asciiWord = /[A-Za-z0-9_]/;
const isWhitespace = (value: string | undefined): boolean =>
  value !== undefined && whitespace.test(value);
const isAsciiWord = (value: string | undefined): boolean =>
  value !== undefined && asciiWord.test(value);
const startsWithIgnoreCase = (value: string, index: number, literal: string): boolean =>
  value.slice(index, index + literal.length).toLowerCase() === literal;
const wordEndAt = (value: string, index: number, literal: string): number | null => {
  if (!startsWithIgnoreCase(value, index, literal)) return null;
  const end = index + literal.length;
  return isAsciiWord(value[end]) ? null : end;
};
const spacedWordsEndAt = (
  value: string,
  index: number,
  first: string,
  second: string
): number | null => {
  if (!startsWithIgnoreCase(value, index, first)) return null;
  let cursor = index + first.length;
  if (!isWhitespace(value[cursor])) return null;
  while (isWhitespace(value[cursor])) cursor++;
  return wordEndAt(value, cursor, second);
};
const featuredMetadataEnd = (value: string, index: number): number | null =>
  wordEndAt(value, index, 'live') ??
  wordEndAt(value, index, 'acoustic') ??
  wordEndAt(value, index, 'remastered') ??
  wordEndAt(value, index, 'remaster') ??
  spacedWordsEndAt(value, index, 'radio', 'edit') ??
  spacedWordsEndAt(value, index, 'bonus', 'track') ??
  spacedWordsEndAt(value, index, 'live', 'version');

type FeaturedMetadataCandidate = {
  hyphen: number;
  whitespaceStart: number;
  end: number;
  capture: string;
};

const featuredMetadataCandidates = (value: string): FeaturedMetadataCandidate[] => {
  const candidates: FeaturedMetadataCandidate[] = [];
  for (let hyphen = value.indexOf('-'); hyphen >= 0; hyphen = value.indexOf('-', hyphen + 1)) {
    let metadataStart = hyphen + 1;
    while (isWhitespace(value[metadataStart])) metadataStart++;
    const metadataEnd = featuredMetadataEnd(value, metadataStart);
    if (metadataEnd === null) continue;

    let end = metadataEnd;
    while (isWhitespace(value[end])) end++;
    let whitespaceStart = hyphen;
    while (whitespaceStart > 0 && isWhitespace(value[whitespaceStart - 1])) whitespaceStart--;
    candidates.push({
      hyphen,
      whitespaceStart,
      end,
      capture: value.slice(metadataStart, metadataEnd),
    });
  }
  return candidates;
};

const featureMarkerEnd = (value: string, index: number): number | null => {
  // "Left" or "Defeat" end in a marker spelling but are not a featuring credit.
  if (isAsciiWord(value[index - 1])) return null;
  const marker = startsWithIgnoreCase(value, index, 'feat')
    ? 'feat'
    : startsWithIgnoreCase(value, index, 'ft')
      ? 'ft'
      : null;
  if (!marker) return null;
  // "50 ft. Queenie" is a length and "A Feat of Strength" a noun.
  if (/\d\s$/.test(value.slice(Math.max(0, index - 2), index))) return null;
  if (/^feat\s+of\s/i.test(value.slice(index, index + 12))) return null;

  let cursor = index + marker.length;
  if (value[cursor] === '.') cursor++;
  if (!isWhitespace(value[cursor])) return null;
  while (isWhitespace(value[cursor])) cursor++;
  return cursor;
};

const replaceFeaturedMetadata = (value: string): string => {
  // #lizard forgives: a linear scanner that replaced a regex in a security fix; one job, fully tested.
  const candidates = featuredMetadataCandidates(value);
  const parentheses = [...value.matchAll(/\(/g)].map((match) => match.index);
  const lineFeeds = [...value.matchAll(/\n/g)].map((match) => match.index);
  let candidateIndex = 0;
  let parenthesisIndex = 0;
  let lineFeedIndex = 0;
  let cursor = 0;
  let scan = 0;
  let output = '';

  while (scan < value.length) {
    let marker = scan;
    let afterMarker: number | null = null;
    while (marker < value.length && afterMarker === null) {
      afterMarker = featureMarkerEnd(value, marker);
      if (afterMarker === null) marker++;
    }
    if (afterMarker === null) break;

    while (candidateIndex < candidates.length && candidates[candidateIndex]!.hyphen < afterMarker) {
      candidateIndex++;
    }
    while (
      parentheses[parenthesisIndex] !== undefined &&
      parentheses[parenthesisIndex]! < afterMarker
    ) {
      parenthesisIndex++;
    }
    while (lineFeeds[lineFeedIndex] !== undefined && lineFeeds[lineFeedIndex]! < afterMarker) {
      lineFeedIndex++;
    }

    const candidate = candidates[candidateIndex];
    const blockedByParenthesis =
      candidate !== undefined &&
      parentheses[parenthesisIndex] !== undefined &&
      parentheses[parenthesisIndex]! < candidate.hyphen;
    const blockedByLineFeed =
      candidate !== undefined &&
      lineFeeds[lineFeedIndex] !== undefined &&
      lineFeeds[lineFeedIndex]! < candidate.whitespaceStart;
    if (!candidate || blockedByParenthesis || blockedByLineFeed) {
      scan = marker + 1;
      continue;
    }

    let matchStart = marker;
    while (matchStart > cursor && isWhitespace(value[matchStart - 1])) matchStart--;
    output += `${value.slice(cursor, matchStart)} ${candidate.capture} `;
    cursor = candidate.end;
    scan = cursor;
    candidateIndex++;
  }

  return output + value.slice(cursor);
};

const trailingMetadata =
  /^(?:live|remastered|\d{4}\s+remaster(?:ed)?|radio\s+edit|bonus\s+track|live\s+version)$/i;
const removeTrailingMetadata = (value: string): string => {
  const hyphen = value.lastIndexOf('-');
  if (hyphen < 0) return value;

  let metadataStart = hyphen + 1;
  while (isWhitespace(value[metadataStart])) metadataStart++;
  let metadataEnd = value.length;
  while (metadataEnd > metadataStart && isWhitespace(value[metadataEnd - 1])) metadataEnd--;
  if (!trailingMetadata.test(value.slice(metadataStart, metadataEnd))) return value;

  let whitespaceStart = hyphen;
  while (whitespaceStart > 0 && isWhitespace(value[whitespaceStart - 1])) whitespaceStart--;
  return value.slice(0, whitespaceStart);
};

export function normalizeTrackName(name: string): string {
  if (!name || typeof name !== 'string') return '';
  let result = name
    // The extra parentheses close nested notes such as "(Live (Extended))".
    .replace(/\([^)]{0,500}\)+/g, (match) => (startsMetadata(match.slice(1, -1)) ? ' ' : match))
    .replace(/\([^)]{0,500}$/, (match) => (startsMetadata(match.slice(1)) ? ' ' : match));
  result = replaceFeaturedMetadata(result);
  const marker = /(?<!\d)\s(?:feat(?!\s+of\s)|ft)\.?\s+/i.exec(result);
  if (marker?.index) {
    const rest = result.slice(marker.index + marker[0].length);
    const boundary = rest.search(/[(\n]/);
    result =
      boundary < 0
        ? result.slice(0, marker.index)
        : result.slice(0, marker.index) + ' ' + rest.slice(boundary);
  }
  const normalized = removeTrailingMetadata(result)
    .replace(/[\s\-–—]+/g, ' ')
    .trim();
  // "(Live and Let Die)" is all title: never reduce a name to nothing.
  return normalized || name.replace(/\s+/g, ' ').trim();
}

/** Letters and digits only, without case or accents. Kana voicing marks are kept. */
const fold = (value: string): string =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\bpart\b/g, 'pt')
    .replace(/[^\p{L}\p{N}]/gu, '');
const bracketed = /\([^()]{0,500}\)|\[[^[\]]{0,500}\]/g;
interface TitleForms {
  full: string;
  /** The title without its brackets. */
  base: string;
  brackets: string[];
}
const titleForms = (name: string): TitleForms => {
  const title = normalizeTrackName(name);
  const full = fold(title);
  return {
    full,
    base: fold(normalizeTrackName(name.replace(bracketed, ' '))) || full,
    brackets: title.match(bracketed) ?? [],
  };
};
/** "(Part 2)", "(Pts. 6-9)" or "(II)" names a different piece, not a version of the same one. */
const namesPart = (bracket: string): boolean =>
  /\b(?:parts?|pts?|vol|volume|no)\b|^\W*(?:\d{1,2}|[ivx]+)\W*$/i.test(bracket);
/** Same title apart from brackets that only one of the two has, as in "Street Spirit (Fade Out)". */
const sameBaseTitle = (wanted: TitleForms, found: TitleForms): boolean => {
  if (wanted.base !== found.base) return false;
  if ([...wanted.brackets, ...found.brackets].some(namesPart)) return false;
  const [fewer, more] =
    wanted.brackets.length <= found.brackets.length ? [wanted, found] : [found, wanted];
  const others = more.brackets.map(fold);
  return fewer.brackets.every((bracket) => others.includes(fold(bracket)));
};

/** Comparable artist name; names made of symbols only, such as "!!!", are compared as written. */
const artistKey = (name: string): string =>
  fold(name.replace(/^\s*the\s+(?=\S)/i, '').replace(/\+/g, '&')) || name.trim().toLowerCase();
const creditSeparator = /\s*[,/&+;]\s*|\s+(?:and|with|feat\.?|ft\.?|featuring|vs\.?|x)\s+/i;
const creditKeys = (name: string): string[] =>
  name.split(creditSeparator).filter(Boolean).map(artistKey);
/** Whole credited names only: "Pink" is neither "Pink Floyd" nor a "Pink Tribute Band". */
const compareArtists = (wanted: string, found: string): 'same' | 'credited' | 'different' => {
  const [wantedKey, foundKey] = [artistKey(wanted), artistKey(found)];
  if (wantedKey === foundKey) return 'same';
  if (!foundKey) return 'different';
  return creditKeys(found).includes(wantedKey) || creditKeys(wanted).includes(foundKey)
    ? 'credited'
    : 'different';
};
const versionNote =
  /\b(?:live|acoustic|remix|mix|demo|instrumental|karaoke|tribute|cover|sped up|slowed|edit)\b/gi;
const versionNotes = (value: string): Set<string> =>
  new Set((value.match(versionNote) ?? []).map((note) => note.toLowerCase()));
/** Version words count only where versions are noted: in brackets or after a dash. */
const catalogNotes = (name: string): Set<string> =>
  versionNotes((name.match(/\(.{0,500}|\[.{0,500}|\s[-–—]\s.{0,500}/g) ?? []).join(' '));

export interface CatalogCandidate {
  name: string;
  artistName?: string;
}

/**
 * The catalog result that names the same song by the same artist, or null. Search engines always
 * return something, so an unverified first hit would put wrong songs into the playlist unnoticed.
 */
export function pickCatalogMatch<T extends CatalogCandidate>(
  entry: { name: string; artist?: string; info?: string },
  candidates: readonly T[]
): T | null {
  const wanted = titleForms(entry.name);
  if (!wanted.full) return null;
  const artist = entry.artist?.trim();
  const expectedNotes = new Set([...catalogNotes(entry.name), ...versionNotes(entry.info ?? '')]);
  // Every setlist entry was played live; a note such as "live debut" asks for no live recording.
  expectedNotes.delete('live');
  let best: { candidate: T; penalty: number } | null = null;
  for (const candidate of candidates) {
    const found = titleForms(candidate.name);
    const sameTitle = found.full === wanted.full;
    if (!sameTitle && !sameBaseTitle(wanted, found)) continue;
    const credit = artist ? compareArtists(artist, candidate.artistName ?? '') : 'same';
    if (credit === 'different') continue;
    const unexpected = [...catalogNotes(candidate.name)].filter((note) => !expectedNotes.has(note));
    const penalty =
      (credit === 'same' ? 0 : 0.5) + (sameTitle ? 0 : 1) + (unexpected.length ? 2 : 0);
    if (!best || penalty < best.penalty) best = { candidate, penalty };
  }
  return best?.candidate ?? null;
}
// Avoid ending the bounded query with half of a UTF-16 surrogate pair.
const queryPrefix = (value: string): string => value.slice(0, 200).replace(/[\uD800-\uDBFF]$/, '');
export const buildSearchQuery = (track: string, artist?: string): string =>
  [queryPrefix(normalizeTrackName(track)), queryPrefix(artist?.trim() ?? '')]
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
export function dedupeTrackIdsOrdered(ids: string[]): string[] {
  const seen = new Set<string>();
  return ids.flatMap((value) => {
    const id = typeof value === 'string' ? value.trim() : '';
    return !id || seen.has(id) ? [] : (seen.add(id), [id]);
  });
}

/** Identifies the exact ordered export sequence and duplicate policy. */
export const createSelectionSignature = (songIds: string[], dedupeTracks: boolean): string =>
  JSON.stringify({ dedupeTracks, songIds });

import type { MediaType } from "../model/types";

export interface TitleRating {
  name: string;
  score: string;
  /** The title's page on that site, when it is known. */
  url?: string;
}

interface MdbListTitle {
  ids?: { imdb?: string | null };
  ratings?: { source: string; value: number | null; url?: unknown }[];
}

const rottenTomatoes = (path: string) => `https://www.rottentomatoes.com${path}`;

const sources: {
  source: string;
  name: string;
  format: (value: number) => string;
  link?: (path: string, type: MediaType) => string;
}[] = [
  { source: "tomatoes", name: "Rotten Tomatoes", format: (value) => `${value}%`, link: rottenTomatoes },
  { source: "popcorn", name: "Popcornmeter", format: (value) => `${value}%`, link: rottenTomatoes },
  { source: "metacritic", name: "Metacritic", format: (value) => String(value), link: (path, type) => `https://www.metacritic.com/${type}${path}/` },
  { source: "letterboxd", name: "Letterboxd", format: (value) => value.toFixed(1), link: (path) => `https://letterboxd.com${path}` },
  { source: "trakt", name: "Trakt", format: (value) => `${value}%` },
];

const storageKey = "title-scores";
const lifetime = 1000 * 60 * 60 * 24 * 7;
const maxSaved = 300;
type Saved = Record<string, { at: number; ratings: TitleRating[] }>;

const readSaved = (): Saved => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
    return saved && typeof saved === "object" ? saved as Saved : {};
  } catch {
    return {};
  }
};

const save = (key: string, ratings: TitleRating[]) => {
  const entries = Object.entries({ ...readSaved(), [key]: { at: Date.now(), ratings } })
    .sort(([, a], [, b]) => b.at - a.at)
    .slice(0, maxSaved);
  try {
    localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Storage is full or blocked; the scores are simply fetched again next time.
  }
};

/**
 * Goes through the dev server, which adds the key (see vite.config.ts). MDBList allows a set number
 * of requests a day, so scores are kept for a week, the longest it permits.
 */
export const fetchTitleRatings = async (id: number, type: MediaType, signal: AbortSignal) => {
  const key = `${type}/${id}`;
  const saved = readSaved()[key];
  if (saved && Array.isArray(saved.ratings) && Date.now() - saved.at < lifetime) return saved.ratings;

  const response = await fetch(`/api/mdblist/tmdb/${type === "tv" ? "show" : "movie"}/${id}`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  });
  if (!response.ok) throw new Error(`MDBList answered ${response.status}`);
  const { ids, ratings = [] } = await response.json() as MdbListTitle;
  const found = sources.flatMap(({ source, name, format, link }): TitleRating[] => {
    const rating = ratings.find((item) => item.source === source);
    if (typeof rating?.value !== "number" || rating.value <= 0) return [];
    const path = typeof rating.url === "string" && /^\/[\w/-]+$/.test(rating.url) ? rating.url : undefined;
    // MDBList gives no Trakt address, but Trakt finds a title by its IMDb ID.
    const trakt = source === "trakt" && ids?.imdb && /^tt\d+$/.test(ids.imdb)
      ? `https://app.trakt.tv/${type === "tv" ? "shows" : "movies"}/${ids.imdb}` : undefined;
    return [{ name, score: format(rating.value), url: path && link ? link(path, type) : trakt }];
  });
  save(key, found);
  return found;
};

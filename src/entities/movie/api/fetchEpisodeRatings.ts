import { fetchImdbId } from "./fetchImdbRating";

/** IMDb scores by season number, then episode number. */
export type EpisodeRatingMap = Record<string, Record<string, number>>;

interface RatedShow {
  seasons?: Record<string, Record<string, { r?: number }>>;
}

/** Built daily from IMDb's own data files, for the 10,000 series with the most votes. */
const dataset = "https://raw.githubusercontent.com/ya0903/imdb-episode-dataset/main/data/shows";

export const fetchEpisodeRatings = async (id: number, signal: AbortSignal): Promise<EpisodeRatingMap | null> => {
  const imdbId = await fetchImdbId(id, "tv", signal);
  if (!imdbId) return null;
  const response = await fetch(`${dataset}/${imdbId}.json`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Episode ratings answered ${response.status}`);

  const { seasons = {} } = await response.json() as RatedShow;
  return Object.fromEntries(Object.entries(seasons).map(([season, episodes]) => [
    season,
    Object.fromEntries(Object.entries(episodes).flatMap(([episode, { r }]) =>
      typeof r === "number" && r > 0 && r <= 10 ? [[episode, r]] : [])),
  ]));
};

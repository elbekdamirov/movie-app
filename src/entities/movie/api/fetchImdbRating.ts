import axios from "axios";
import { api } from "@/shared/api";
import type { MediaType } from "../model/types";

const omdbKey = import.meta.env.VITE_OMDB_API_KEY;

const readRating = (value?: string) => {
  const rating = Number(value);
  return Number.isFinite(rating) && rating > 0 && rating <= 10 ? rating : null;
};

/**
 * Reads only as far as the score, then drops the connection. The score comes first, but a series
 * is followed by every episode it has, which runs to several megabytes for a long one.
 */
const fetchCinemetaRating = async (imdbId: string, type: MediaType, signal: AbortSignal) => {
  const response = await fetch(
    `https://v3-cinemeta.strem.io/meta/${type === "tv" ? "series" : "movie"}/${imdbId}.json`,
    { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) },
  );
  if (response.status === 404) return null;
  if (!response.ok || !response.body) throw new Error(`Cinemeta answered ${response.status}`);

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) return null;
    // Keep a short tail so a score split across two chunks is still found.
    text = text.slice(-40) + decoder.decode(value, { stream: true });
    const score = /"imdbRating":\s*"?([\d.]+)[",}]/.exec(text)?.[1];
    if (score) {
      void reader.cancel().catch(() => undefined);
      return readRating(score);
    }
  }
};

/** Uses OMDb when a key is set, and otherwise Cinemeta, a public catalogue that needs none. */
export const fetchImdbRating = async (imdbId: string, type: MediaType, signal: AbortSignal) => {
  if (omdbKey) {
    const { data } = await axios.get<{ imdbRating?: string }>("https://www.omdbapi.com/", {
      params: { i: imdbId, apikey: omdbKey },
      signal,
      timeout: 5000,
    });
    return readRating(data.imdbRating);
  }
  return fetchCinemetaRating(imdbId, type, signal);
};

/** For lists, where TMDB does not include the IMDb ID. */
export const fetchImdbId = async (id: number, type: MediaType, signal: AbortSignal) => {
  const { data } = await api.get<{ imdb_id?: string | null }>(`/${type}/${id}/external_ids`, { signal });
  return data.imdb_id && /^tt\d+$/.test(data.imdb_id) ? data.imdb_id : null;
};

export const fetchTitleImdbRating = async (id: number, type: MediaType, signal: AbortSignal) => {
  const imdbId = await fetchImdbId(id, type, signal);
  return imdbId ? fetchImdbRating(imdbId, type, signal) : null;
};

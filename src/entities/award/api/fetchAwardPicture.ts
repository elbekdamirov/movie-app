import { api } from "@/shared/api";
import type { MediaType } from "@/entities/movie";

export interface AwardSubject {
  type: MediaType | "person";
  name: string;
  id?: number;
  /** Ceremony year: a title found by name must have come out by then. */
  year: number;
}

interface PictureSource {
  name?: string;
  title?: string;
  original_name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  profile_path?: string | null;
  backdrop_path?: string | null;
}

const plain = (text = "") =>
  text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export const fetchAwardPicture = async ({ type, name, id, year }: AwardSubject, signal: AbortSignal) => {
  let source: PictureSource | undefined;
  if (id) {
    source = (await api.get<PictureSource>(`/${type}/${id}`, { signal })).data;
  } else {
    const { data } = await api.get<{ results: PictureSource[] }>(`/search/${type}`, { params: { query: name }, signal });
    const releaseYear = (item: PictureSource) => Number((item.release_date ?? item.first_air_date ?? "").slice(0, 4));
    // Remakes share a name, so take the newest one that was out by the ceremony.
    [source] = data.results
      .filter((item) =>
        [item.name, item.title, item.original_name].some((label) => plain(label) === plain(name))
        && (type === "person" || (releaseYear(item) > 0 && releaseYear(item) <= year))
        && !!(item.poster_path || item.profile_path))
      .sort((a, b) => releaseYear(b) - releaseYear(a));
  }
  return {
    picture: source?.profile_path ?? source?.poster_path ?? null,
    backdrop: source?.backdrop_path ?? null,
  };
};

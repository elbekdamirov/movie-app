import { queryOptions, useInfiniteQuery, useQuery, type InfiniteData } from "@tanstack/react-query";
import { fetchMovies, fetchMovieById, fetchMovieInfo, fetchGenres, fetchSeason, fetchRecommendations, fetchFeed } from "../api/fetchApi";
import { fetchEpisodeRatings } from "../api/fetchEpisodeRatings";
import { fetchTitleImdbRating } from "../api/fetchImdbRating";
import { fetchTitleRatings } from "../api/fetchTitleRatings";
import { getMediaPath, MAX_TMDB_PAGE } from "./types";
import type { Feed, IMovie, IMovieDetail, IMovieInfo, IMovieParams, IPagedResponse, MediaType } from "./types";

export const seasonQueryOptions = (id: number, season: number) =>
  queryOptions({
    queryKey: ["movieKey", "tv", id, "season", season],
    queryFn: ({ signal }) => fetchSeason(id, season, signal),
    retry: 0,
    staleTime: 1000 * 60 * 5,
  });

export const useSeason = (id: number, season: number) => useQuery(seasonQueryOptions(id, season));

export const getNextPage = ({ results, page, total_pages }: IPagedResponse<unknown>) =>
  results.length && page < Math.min(total_pages, MAX_TMDB_PAGE) ? page + 1 : undefined;

/** Lists shift while someone scrolls, so a title can come back on a later page; keep the first one. */
const joinPages = ({ pages }: InfiniteData<IPagedResponse<IMovie>>) => ({
  results: [...new Map(pages.flatMap(({ results }) => results).reverse().map((item) => [getMediaPath(item), item])).values()].reverse(),
  total_results: pages[0].total_results,
  limited: pages[0].total_pages > MAX_TMDB_PAGE,
});

export const useFeed = (feed: Feed, enabled = true) =>
  useInfiniteQuery({
    queryKey: ["movieKey", "feed", feed],
    queryFn: ({ pageParam, signal }) => fetchFeed(feed, pageParam, signal),
    enabled,
    initialPageParam: 1,
    getNextPageParam: getNextPage,
    retry: 1,
    refetchOnWindowFocus: false,
    staleTime: 1000 * 60 * 5,
  });

const ratingLifetime = 1000 * 60 * 60 * 12;

export const useImdbRating = (id: number, type: MediaType = "movie", enabled = true) => useQuery({
  queryKey: ["imdbRating", type, id],
  queryFn: ({ signal }) => fetchTitleImdbRating(id, type, signal),
  enabled,
  staleTime: ratingLifetime,
  gcTime: ratingLifetime,
  retry: 2,
  refetchOnWindowFocus: false,
});

export const useEpisodeRatings = (id: number) => useQuery({
  queryKey: ["episodeRatings", id],
  queryFn: ({ signal }) => fetchEpisodeRatings(id, signal),
  staleTime: ratingLifetime,
  gcTime: ratingLifetime,
  retry: 1,
  refetchOnWindowFocus: false,
});

/** Only on the dev server, which holds the key: MDBList's free plan does not cover public sites. */
export const useTitleRatings = (id: number, type: MediaType) => useQuery({
  queryKey: ["titleRatings", type, id],
  queryFn: ({ signal }) => fetchTitleRatings(id, type, signal),
  enabled: import.meta.env.DEV,
  staleTime: ratingLifetime,
  retry: false,
  refetchOnWindowFocus: false,
});

export const useMovie = () => {
  const getMovies = (params: Omit<IMovieParams, "page">, type: MediaType = "movie") =>
    useInfiniteQuery({
      queryKey: ["movieKey", type, "discover", params],
      queryFn: ({ pageParam, signal }) => fetchMovies({ ...params, page: pageParam }, type, signal),
      initialPageParam: 1,
      getNextPageParam: getNextPage,
      select: joinPages,
      retry: 0,
      refetchOnWindowFocus: false,
      // Long enough to open a title and come back to the same place in the list.
      staleTime: 1000 * 60 * 30,
      gcTime: 1000 * 60 * 30,
    });

  const getMovieById = (id: string, type: MediaType = "movie") =>
    useQuery({
      queryKey: ["movieKey", type, id],
      queryFn: ({ signal }) => fetchMovieById(id, type, signal),
      enabled: /^[1-9]\d*$/.test(id),
      retry: 0,
    });

  const getMovieInfo = <T extends keyof IMovieInfo>(id: string, path: T, type: MediaType = "movie") =>
    useQuery({
      queryKey: ["movieKey", type, id, path],
      queryFn: ({ signal }) => fetchMovieInfo(id, path, type, signal),
    });

  const getGenres = (type: MediaType = "movie", enabled = true) =>
    useQuery({
      queryKey: ["genres", type],
      queryFn: ({ signal }) => fetchGenres(type, signal),
      enabled,
      staleTime: 1000 * 60 * 60,
    });

  const getRecommendations = (movie: IMovieDetail, type: MediaType) =>
    useQuery({
      queryKey: ["movieKey", type, movie.id, "recommendations"],
      queryFn: ({ signal }) => fetchRecommendations(movie, type, signal),
      staleTime: 1000 * 60 * 10,
      retry: 0,
    });

  return { getMovies, getMovieById, getMovieInfo, getGenres, getRecommendations };
};

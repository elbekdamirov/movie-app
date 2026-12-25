import { useInfiniteQuery, useQuery, type InfiniteData } from "@tanstack/react-query";
import { getNextPage, MAX_TMDB_PAGE, type IPagedResponse } from "@/entities/movie";
import { fetchMovieBySearch, type SearchParams, type SearchResult } from "../api/fetchApi";

const joinPages = ({ pages }: InfiniteData<IPagedResponse<SearchResult>>) => ({
  results: [...new Map(pages.flatMap(({ results }) => results).reverse().map((item) => [`${item.media_type}/${item.id}`, item])).values()].reverse(),
  total_results: pages[0].total_results,
  limited: pages[0].total_pages > MAX_TMDB_PAGE,
});

export const useSearchMovie = () => {
  const getMovieBySearch = (params: SearchParams, enabled: boolean) =>
    useQuery({
      queryKey: ["searchMovieKey", params],
      queryFn: ({ signal }) => fetchMovieBySearch(params, signal),
      enabled,
      retry: 0,
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    });

  return { getMovieBySearch };
};

export const useSearchPages = (params: Omit<SearchParams, "page">, enabled: boolean) =>
  useInfiniteQuery({
    queryKey: ["searchMovieKey", "pages", params],
    queryFn: ({ pageParam, signal }) => fetchMovieBySearch({ ...params, page: pageParam }, signal),
    enabled,
    initialPageParam: 1,
    getNextPageParam: getNextPage,
    select: joinPages,
    retry: 0,
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 30,
    refetchOnWindowFocus: false,
  });

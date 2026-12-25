import { MAX_TMDB_COUNT, useMovie, type MediaType } from "@/entities/movie";
import { MovieFilter } from "@/features/movie-filter";
import { MovieFilterYear } from "@/features/movie-filter-year";
import { InfiniteScroll } from "@/features/movie-pagination";
import { MovieSort } from "@/features/movie-sort";
import { StatusMessage } from "@/shared/ui";
import { MovieList } from "@/widgets/movie-list";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";

export const Movie = memo(({ type = "movie" }: { type?: MediaType }) => {
  const { getMovies } = useMovie();
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  const sort_by = searchParams.get("sort_by") || "popularity.desc";
  const with_genres = searchParams.get("with_genres") || undefined;
  const range = searchParams.get("year_range")?.match(/^(\d{4})-(\d{4})$/);
  const dateKey = type === "tv" ? "first_air_date" : "primary_release_date";
  const dateFilters = range && range[1] <= range[2]
    ? { [`${dateKey}.gte`]: `${range[1]}-01-01`, [`${dateKey}.lte`]: `${range[2]}-12-31` }
    : {};

  const {
    data, isPending, refetch, hasNextPage, fetchNextPage, isFetchingNextPage, isFetchNextPageError,
  } = getMovies({ sort_by, with_genres, ...dateFilters }, type);

  return (
    <div className="page-section">
      <div className="container">
        <div className="catalog-toolbar">
          <div className="flex items-baseline gap-3">
            <h1 className="page-title">{t(type === "tv" ? "header.nav.series" : "header.nav.movies")}</h1>
            <p className="muted" aria-live="polite">
              {data && (data.total_results > MAX_TMDB_COUNT
                ? t("catalog.manyResults", { number: new Intl.NumberFormat(i18n.resolvedLanguage).format(MAX_TMDB_COUNT) })
                : t("catalog.results", { count: data.total_results }))}
            </p>
          </div>
          <div className="catalog-selects">
            <MovieFilterYear />
            <MovieSort type={type} />
          </div>
        </div>
        <MovieFilter type={type} />
      </div>

      {!data && !isPending ? (
        <StatusMessage message={t("catalog.loadError")} onRetry={() => void refetch()} />
      ) : data && !data.results.length ? (
        <StatusMessage message={t("catalog.empty")} />
      ) : (
        <MovieList movies={data?.results} loading={isPending} loadingMore={isFetchingNextPage} />
      )}

      {data && (
        <InfiniteScroll
          hasNextPage={hasNextPage}
          isFetching={isFetchingNextPage}
          isError={isFetchNextPageError}
          limited={data.limited}
          onLoadMore={fetchNextPage}
        />
      )}
    </div>
  );
});

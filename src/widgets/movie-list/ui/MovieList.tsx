import { getMediaPath, MovieCard, type IMovie } from "@/entities/movie";
import { memo, type FC } from "react";
import { useTranslation } from "react-i18next";

interface Props {
  movies?: (IMovie & { credit?: string })[];
  loading: boolean;
  loadingMore?: boolean;
  horizontal?: boolean;
  landscape?: boolean;
  ranked?: boolean;
}

export const MovieList: FC<Props> = memo(({ movies = [], loading, loadingMore = false, horizontal = false, landscape = false, ranked = false }) => {
  const { t } = useTranslation();

  return (
    <div className={horizontal ? `movie-rail-cards${landscape ? " movie-rail-cards--wide" : ""}${ranked ? " movie-rail-cards--ranked" : ""}` : `container media-grid${landscape ? " media-grid--wide" : ""}`} aria-busy={loading || loadingMore}>
      {loading
        ? Array.from({ length: 12 }, (_, i) => <MovieCard key={i} loading landscape={landscape} />)
        : movies.map((item, index) => {
            const genre = item.genre_ids?.[0];
            return (
              <MovieCard
                key={getMediaPath(item)}
                movie={item}
                credit={item.credit}
                landscape={landscape}
                rank={ranked ? index + 1 : undefined}
                eager={!horizontal && index < 6}
                genre={genre ? t(`genres.${genre}`, { defaultValue: "" }) : undefined}
              />
            );
          })}
      {loadingMore && Array.from({ length: 20 }, (_, i) => <MovieCard key={`more-${i}`} loading landscape={landscape} />)}
    </div>
  );
});

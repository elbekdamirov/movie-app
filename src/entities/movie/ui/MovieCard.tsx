import { createImageSrcSet, createImageUrl, getReleaseYear } from "@/shared/utils";
import { memo, type FC, type SyntheticEvent } from "react";
import { getMediaPath, type IMovie } from "../model/types";
import { Link } from "react-router-dom";
import { FaBookmark, FaPlay, FaRegBookmark, FaStar } from "react-icons/fa";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import type { AppDispatch, RootState } from "@/app/store";
import { toggleBookmark } from "../model/bookmarkSlice";
import { useImdbRating } from "../model/useMovie";
import { useInView } from "@/shared/hooks/useInView";

interface Props {
  movie?: IMovie;
  genre?: string;
  credit?: string;
  loading?: boolean;
  landscape?: boolean;
  /** Position in a chart, shown as a large number beside the poster. */
  rank?: number;
  /** Set for cards visible on arrival, so their artwork is not deferred. */
  eager?: boolean;
}

export const SaveTitleButton = ({ movie, hero = false }: { movie: IMovie; hero?: boolean }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<AppDispatch>();
  const path = getMediaPath(movie);
  const isSaved = useSelector((state: RootState) =>
    state.bookmarks.saved.some((item) => getMediaPath(item) === path),
  );
  const label = t(isSaved ? "media.unsave" : "media.save");
  return (
    <button
      type="button"
      onClick={() => dispatch(toggleBookmark(movie))}
      title={label}
      aria-label={label}
      aria-pressed={isSaved}
      className={hero
        ? "action action-on-image hero-save"
        : "media-card-save"}
    >
      {isSaved ? <FaBookmark aria-hidden="true" /> : <FaRegBookmark aria-hidden="true" />}
    </button>
  );
};

/** The IMDb score, looked up once the card is on screen. The TMDB score stands in until then. */
const CardScore = ({ movie }: { movie: IMovie }) => {
  const { ref, inView } = useInView<HTMLSpanElement>("0px");
  const { data: rating } = useImdbRating(movie.id, movie.media_type, inView);
  if (rating) return <span className="media-card-score"><span className="imdb-mark">IMDb</span>{rating.toFixed(1)}</span>;
  return (
    <span ref={ref} className={movie.vote_count > 0 ? "media-card-score" : "media-card-score media-card-score--none"}>
      <FaStar className="star" aria-hidden="true" />{movie.vote_average.toFixed(1)}
    </span>
  );
};

const showArtwork = (event: SyntheticEvent<HTMLImageElement>) => { event.currentTarget.dataset.loaded = ""; };

/** A ticket: the poster on top, and a stub below that tears loose under the pointer. */
export const MovieCard: FC<Props> = memo(({ movie, genre, credit, loading = false, landscape = false, rank, eager = false }) => {
  const { t } = useTranslation();
  const artClass = `media-card-art${landscape ? " media-card-art--wide" : ""}`;

  if (loading) {
    return (
      <div className="media-card media-card--loading" aria-hidden="true">
        <div className={artClass} />
        <div className="media-card-stub"><span /><span /></div>
      </div>
    );
  }

  if (!movie) return null;
  const path = getMediaPath(movie);
  const year = getReleaseYear(movie.release_date);
  const wide = landscape && !!movie.backdrop_path;
  const image = wide ? movie.backdrop_path : movie.poster_path;
  const label = landscape || !genre ? t(movie.media_type === "tv" ? "media.series" : "media.movie") : genre;

  const card = (
    <article className="media-card">
      <Link to={path}>
        <div className={artClass}>
          <img
            src={createImageUrl(image, wide ? "w300" : "w342")}
            srcSet={createImageSrcSet(image, wide ? [300, 780] : [185, 342, 500])}
            sizes={landscape ? "(max-width: 580px) 60vw, 300px" : "(max-width: 580px) 42vw, 210px"}
            alt=""
            loading={eager ? "eager" : "lazy"}
            decoding="async"
            onLoad={showArtwork}
            onError={showArtwork}
          />
          <CardScore movie={movie} />
        </div>
        <div className="media-card-stub">
          <h3 className="media-card-title" title={movie.title}>{movie.title}</h3>
          <p className="media-card-meta">{year && <span>{year}</span>}<span>{label}</span></p>
          {credit && <p className="muted truncate text-sm" title={credit}>{credit}</p>}
        </div>
      </Link>
      <Link className={`media-card-play${landscape ? " media-card-play--wide" : ""}`} to={`${path}?play=1`} aria-label={t("detail.playNow", { title: movie.title })}>
        <FaPlay aria-hidden="true" />
      </Link>
      <SaveTitleButton movie={movie} />
    </article>
  );

  return rank ? <div className="ranked-card"><span aria-hidden="true">{rank}</span>{card}</div> : card;
});

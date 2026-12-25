import { getMediaPath, SaveTitleButton, type IMovie } from "@/entities/movie";
import { memo, useEffect, useRef, useState, type FC } from "react";
import { createImageSrcSet, createImageUrl, getReleaseYear } from "@/shared/utils";
import { trackMouseDrag } from "@/shared/utils/trackMouseDrag";
import { MovieLoading } from "@/shared/ui";
import { FaPause, FaPlay, FaStar } from "react-icons/fa";
import { HiChevronLeft, HiChevronRight } from "react-icons/hi2";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

interface Props {
  movies: IMovie[];
  loading: boolean;
}

const slideWidths = [780, 1280];

const preloadSlide = (movie?: IMovie) => {
  if (!movie) return;
  const image = new Image();
  image.sizes = "100vw";
  image.srcset = createImageSrcSet(movie.backdrop_path, slideWidths) ?? "";
};

export const Hero: FC<Props> = memo(({ movies, loading }) => {
  const [{ index, leaving }, setSlide] = useState<{ index: number; leaving?: number }>({ index: 0 });
  const [paused, setPaused] = useState(false);
  const touchStart = useRef<number>(null);
  const { t } = useTranslation();

  // The covered slide is dropped on a timer, since browsers can skip an animation's end event.
  useEffect(() => {
    if (leaving === undefined) return;
    const timer = window.setTimeout(() => setSlide((current) => ({ index: current.index })), 1000);
    return () => window.clearTimeout(timer);
  }, [index, leaving]);

  if (loading) return <div className="hero hero--loading"><MovieLoading label={t("catalog.loading")} inline /></div>;
  if (!movies.length) return null;

  const active = Math.min(index, movies.length - 1);
  const movie = movies[active];
  const path = getMediaPath(movie);
  const show = (next: number) => {
    const target = (next + movies.length) % movies.length;
    if (target !== active) setSlide({ index: target, leaving: active });
  };

  const swipe = (distance: number) => {
    if (Math.abs(distance) > 50) show(active + (distance < 0 ? 1 : -1));
  };

  return (
    <section
      className={`hero on-dark${paused ? " hero--paused" : ""}`}
      aria-roledescription="carousel"
      aria-label={t("catalog.featured")}
      onTouchStart={(event) => { touchStart.current = event.touches[0].clientX; }}
      onTouchEnd={(event) => {
        swipe(event.changedTouches[0].clientX - (touchStart.current ?? 0));
      }}
      onPointerDown={(event) => trackMouseDrag(event.nativeEvent, { onEnd: swipe })}
    >
      {movies.map((item, position) => (position === active || position === leaving) && (
        <div key={getMediaPath(item)} className={`hero-slide${position === active && leaving !== undefined ? " hero-slide--entering" : ""}${position === active ? " hero-slide--active" : ""}`}>
          <img
            src={createImageUrl(item.backdrop_path, "w1280")}
            srcSet={createImageSrcSet(item.backdrop_path, slideWidths)}
            sizes="100vw"
            alt=""
            fetchPriority="high"
            onLoad={() => preloadSlide(movies[(position + 1) % movies.length])}
          />
        </div>
      ))}

      <div className="container hero-content">
        <div className="hero-copy" key={path}>
          <h2><Link to={path}>{movie.title}</Link></h2>
          <p className="hero-meta">
            {movie.vote_count > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <FaStar className="star" aria-hidden="true" />{movie.vote_average.toFixed(1)}
              </span>
            )}
            <span>{getReleaseYear(movie.release_date)}</span>
            <span>{t(movie.media_type === "tv" ? "media.series" : "media.movie")}</span>
            {movie.genre_ids?.slice(0, 2).map((genre) => <span key={genre}>{t(`genres.${genre}`, { defaultValue: "" })}</span>)}
          </p>
          {movie.overview && <p className="hero-overview">{movie.overview}</p>}
          <div className="hero-actions">
            <Link className="action action-primary action-large" to={`${path}?play=1`}>
              <FaPlay className="size-3.5" aria-hidden="true" /> {t("watch")}
            </Link>
            <Link className="action action-on-image action-large" to={path}>{t("media.details")}</Link>
            <SaveTitleButton movie={movie} hero />
          </div>
        </div>

        {movies.length > 1 && (
          <div className="hero-controls">
            <button type="button" className="hero-arrow" aria-label={t("catalog.previousSlide")} onClick={() => show(active - 1)}><HiChevronLeft aria-hidden="true" /></button>
            <div className="hero-thumbs">
              {movies.map((item, position) => (
                <button
                  type="button"
                  key={getMediaPath(item)}
                  title={item.title}
                  aria-label={t("hero.show", { title: item.title })}
                  aria-pressed={position === active}
                  onPointerEnter={() => preloadSlide(item)}
                  onClick={() => show(position)}
                >
                  <img src={createImageUrl(item.backdrop_path, "w300")} alt="" />
                  {/* This bar is the slideshow clock: when it fills, the next title comes up. */}
                  {position === active && <span className="hero-progress" onAnimationEnd={() => show(active + 1)} />}
                </button>
              ))}
            </div>
            <button type="button" className="hero-arrow" aria-label={t("catalog.nextSlide")} onClick={() => show(active + 1)}><HiChevronRight aria-hidden="true" /></button>
            <button type="button" className="hero-arrow hero-pause" aria-label={t(paused ? "hero.play" : "hero.pause")} onClick={() => setPaused((value) => !value)}>
              {paused ? <FaPlay aria-hidden="true" /> : <FaPause aria-hidden="true" />}
            </button>
          </div>
        )}
      </div>
    </section>
  );
});

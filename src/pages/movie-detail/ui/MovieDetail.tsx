import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import type { RootState } from "@/app/store";
import { FaPlay } from "react-icons/fa";
import { HiCheck, HiChevronLeft, HiChevronRight, HiFilm, HiOutlineShare, HiXMark } from "react-icons/hi2";
import { NavLink, Outlet, useParams, useSearchParams } from "react-router-dom";
import { useCast } from "@/entities/cast";
import {
  getMediaPath, getTrailerUrl, MovieFacts, MovieInfo, SaveTitleButton, useMovie,
  type IMovieDetail, type MediaType,
} from "@/entities/movie";
import type { EpisodeSelection } from "@/entities/movie/model/watchProgressSlice";
import { MediaPlayer } from "@/features/media-player";
import { MovieLoading, StatusMessage } from "@/shared/ui";
import { createImageUrl, formatTime } from "@/shared/utils";
import { MovieRail } from "@/widgets/movie-list";
import { EpisodeRatings } from "./EpisodeRatings";
import { EpisodeRail } from "./EpisodeRail";

const Gallery = ({ title, paths }: { title: string; paths: string[] }) => {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<number>();
  const move = (step: number) =>
    setOpen((current) => current === undefined ? current : (current + step + paths.length) % paths.length);

  return (
    <section id="photos" className="container detail-section">
      <div className="section-heading"><h2>{t("media.gallery")}</h2></div>
      <div className="horizontal-scroll flex gap-3 p-1" role="group" aria-label={t("media.gallery")}>
        {paths.map((path, index) => (
          <button
            key={path}
            type="button"
            className="gallery-thumb"
            aria-label={t("galleryView.open", { number: index + 1 })}
            onClick={() => {
              setOpen(index);
              dialog.current?.showModal();
            }}
          >
            <img src={createImageUrl(path, "w300")} alt="" loading="lazy" decoding="async" />
          </button>
        ))}
      </div>
      <dialog
        ref={dialog}
        className="gallery-dialog"
        aria-label={t("media.gallery")}
        onClose={() => setOpen(undefined)}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") move(-1);
          if (event.key === "ArrowRight") move(1);
        }}
      >
        {open !== undefined && <img key={open} src={createImageUrl(paths[open], "w1280")} alt={`${title}, ${open + 1}`} />}
        <button type="button" className="gallery-previous" aria-label={t("galleryView.previous")} onClick={() => move(-1)}><HiChevronLeft aria-hidden="true" /></button>
        <button type="button" className="gallery-next" aria-label={t("galleryView.next")} onClick={() => move(1)}><HiChevronRight aria-hidden="true" /></button>
        <button type="button" className="gallery-close" aria-label={t("galleryView.close")} onClick={() => dialog.current?.close()}><HiXMark aria-hidden="true" /></button>
      </dialog>
    </section>
  );
};

const TrailerDialog = ({ url, title, onClose }: { url: string; title: string; onClose: () => void }) => {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="trailer-dialog"
      aria-label={`${title}, ${t("media.trailer")}`}
      onCancel={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div>
        <button type="button" className="dialog-close" aria-label={t("detail.closeTrailer")} onClick={onClose}><HiXMark aria-hidden="true" /></button>
        <iframe
          src={`${url}?autoplay=1`}
          title={`${title}, ${t("media.trailer")}`}
          allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    </dialog>
  );
};

const ShareButton = ({ title }: { title: string }) => {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const share = async () => {
    const url = window.location.origin + window.location.pathname;
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title, url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch {
      // The visitor closed the share sheet, or the browser blocked the clipboard.
    }
  };

  return (
    <button type="button" className="action action-on-image" onClick={() => void share()}>
      {copied ? <HiCheck aria-hidden="true" /> : <HiOutlineShare aria-hidden="true" />}
      <span aria-live="polite">{t(copied ? "detail.copied" : "detail.share")}</span>
    </button>
  );
};

const DetailContent = ({ movie, type }: { movie: IMovieDetail; type: MediaType }) => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const playing = searchParams.get("play") === "1";
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [request, setRequest] = useState({
    episode: undefined as EpisodeSelection | undefined,
    resume: searchParams.get("resume") === "1",
  });
  const progress = useSelector((state: RootState) => state.watchProgress.saved.find((item) =>
    item.id === movie.id && item.media_type === type));
  const id = String(movie.id);
  const savedMovie = {
    id: movie.id,
    media_type: type,
    title: movie.title,
    release_date: movie.release_date,
    overview: movie.overview,
    backdrop_path: movie.backdrop_path,
    poster_path: movie.poster_path,
    original_language: movie.original_language,
    vote_average: movie.vote_average,
    vote_count: movie.vote_count,
    popularity: movie.popularity,
    genre_ids: movie.genres.map((genre) => genre.id),
  };
  const { getMovieInfo, getRecommendations } = useMovie();
  const { getCasts } = useCast();
  const { data: recommendations } = getRecommendations(movie, type);
  const { data: images } = getMovieInfo(id, "images", type);
  const { data: credits } = getCasts(id, type);
  const makers = type === "tv"
    ? movie.created_by ?? []
    : credits?.crew.filter((person) => person.job === "Director") ?? [];

  const trailerUrl = getTrailerUrl(movie.videos);
  const seasons = movie.seasons?.filter((season) => season.episode_count > 0).sort((a, b) =>
    Number(a.season_number === 0) - Number(b.season_number === 0) || a.season_number - b.season_number,
  ) ?? [];
  const canPlay = type === "movie" || seasons.length > 0;

  // The player lives in the address, so the browser's Back button closes it.
  const openPlayer = (resume: boolean, episode?: EpisodeSelection) => {
    setRequest({ episode, resume });
    const next = new URLSearchParams(searchParams);
    next.set("play", "1");
    setSearchParams(next);
  };
  const closePlayer = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("play");
    next.delete("resume");
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    document.title = `${movie.title} | MovieTime`;
  }, [movie.title]);

  const firstEpisode = seasons[0] && t("media.resumeEpisode", { season: seasons[0].season_number, episode: 1 });
  const resumeLabel = progress && (progress.episode
    ? t("detail.resumeEpisode", { episode: t("media.resumeEpisode", { ...progress.episode }) })
    : t("detail.resumeAt", { time: formatTime(progress.position) }));
  const backdrops = images?.backdrops.slice(0, 12).map(({ file_path }) => file_path) ?? [];
  const sections = [
    type === "tv" && seasons.length > 0 && ["episodes", t("media.episodes")],
    ["about", t(type === "tv" ? "detail.aboutSeries" : "detail.aboutMovie")],
    ["people", t("detail.people")],
    backdrops.length > 0 && ["photos", t("media.gallery")],
    !!recommendations?.length && ["similar", t("media.moreLikeThis")],
  ].filter((section): section is string[] => Array.isArray(section));

  return (
    <div className="detail-page">
      <MovieInfo
        movie={movie}
        type={type}
        logos={images?.logos}
        makers={makers.slice(0, 3)}
        stars={credits?.cast.slice(0, 4) ?? []}
        actions={
          <>
            {canPlay && progress && (
              <button type="button" className="action action-primary action-large action-progress" onClick={() => openPlayer(true)}>
                <FaPlay className="size-3.5" aria-hidden="true" /> {resumeLabel}
                {progress.duration && <span style={{ width: `${(progress.position / progress.duration) * 100}%` }} />}
              </button>
            )}
            {canPlay && (
              <button type="button" className={`action action-large ${progress ? "action-on-image" : "action-primary"}`} onClick={() => openPlayer(false)}>
                <FaPlay className="size-3.5" aria-hidden="true" />
                {progress ? t("detail.startOver") : type === "tv" ? t("detail.watchEpisode", { episode: firstEpisode }) : t("watch")}
              </button>
            )}
            {trailerUrl && (
              <button type="button" className="action action-on-image" onClick={() => setTrailerOpen(true)}>
                <HiFilm aria-hidden="true" /> {t("media.trailer")}
              </button>
            )}
            <SaveTitleButton hero movie={savedMovie} />
            <ShareButton title={movie.title} />
          </>
        }
      />

      <nav className="detail-jump" aria-label={t("detail.jump")}>
        <div className="container">
          {sections.map(([target, label]) => (
            <button key={target} type="button" onClick={() => document.getElementById(target)?.scrollIntoView({
              behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
            })}>{label}</button>
          ))}
        </div>
      </nav>

      {type === "tv" && seasons.length > 0 && (
        <div id="episodes" className="detail-section">
          <EpisodeRail id={movie.id} seasons={seasons} progress={progress} onPlay={(episode) => openPlayer(true, episode)} />
          <EpisodeRatings id={movie.id} seasons={seasons} onPlay={(episode) => openPlayer(true, episode)} />
        </div>
      )}

      <section id="about" className="detail-section"><MovieFacts movie={movie} type={type} /></section>

      <section id="people" className="detail-section" aria-label={t("detail.people")}>
        <nav className="container detail-tabs" aria-label={t("detail.people")}>
          <NavLink to={`${getMediaPath(savedMovie)}`} end>{t("media.cast")}</NavLink>
          <NavLink to="others">{t("media.crew")}</NavLink>
          <NavLink to="reviews">{t("media.reviews")}</NavLink>
        </nav>
        <Outlet context={{ id, type }} />
      </section>

      {backdrops.length > 0 && <Gallery title={movie.title} paths={backdrops} />}

      {!!recommendations?.length && (
        <section id="similar" className="detail-section" aria-labelledby="similar-title">
          <div className="container section-heading"><h2 id="similar-title">{t("media.moreLikeThis")}</h2></div>
          <MovieRail movies={recommendations.slice(0, 18)} loading={false} label={t("media.moreLikeThis")} />
        </section>
      )}

      {trailerOpen && trailerUrl && <TrailerDialog url={trailerUrl} title={movie.title} onClose={() => setTrailerOpen(false)} />}
      {playing && canPlay && (
        <MediaPlayer
          media={{
            id: movie.id,
            media_type: type,
            title: movie.title,
            backdrop_path: movie.backdrop_path,
            poster_path: movie.poster_path,
          }}
          seasons={seasons}
          resume={request.resume}
          initialEpisode={request.episode}
          onClose={closePlayer}
        />
      )}
    </div>
  );
};

export const MovieDetail = ({ type = "movie" }: { type?: MediaType }) => {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  const { getMovieById } = useMovie();
  const { data, isPending, isError, refetch } = getMovieById(id, type);

  if (!/^[1-9]\d*$/.test(id)) return <StatusMessage message={t("media.notFound")} />;
  if (isPending) return <MovieLoading label={t("catalog.loading")} />;
  if (isError || !data) return <StatusMessage message={t("media.notFound")} onRetry={() => void refetch()} />;

  return <DetailContent key={`${type}/${id}`} movie={data} type={type} />;
};

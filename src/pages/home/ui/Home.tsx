import { getMediaPath, useFeed, useSurprise, type Feed, type IMovie } from "@/entities/movie";
import { PersonCard, usePopularPeople } from "@/entities/crew";
import type { RootState } from "@/app/store";
import { StatusMessage } from "@/shared/ui";
import { useInView } from "@/shared/hooks/useInView";
import { ContinueWatching } from "@/widgets/continue-watching";
import { Hero } from "@/widgets/hero";
import { HorizontalRail, MovieRail } from "@/widgets/movie-list";
import { NewYearScene } from "@/widgets/winter";
import { isWinter } from "@/shared/utils/season";
import { memo, Suspense, useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaDice } from "react-icons/fa";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";

// Lists that skip titles almost nobody has rated, plus news, talk shows and soaps.
const wellKnown = { "vote_count.gte": 200 };
const series = { "vote_count.gte": 100, without_genres: "10763,10764,10766,10767" };

const feeds = {
  featured: { path: "/trending/all/day" },
  top10: { path: "/trending/all/week" },
  christmas: { path: "/discover/movie", type: "movie", params: { ...wellKnown, with_keywords: 207317 } }, // Keyword "christmas"
  popular: { path: "/movie/popular", type: "movie" },
  series: { path: "/discover/tv", type: "tv", params: series },
  nowPlaying: { path: "/movie/now_playing", type: "movie" },
  onAir: { path: "/tv/on_the_air", type: "tv" },
  topMovies: { path: "/movie/top_rated", type: "movie" },
  topSeries: { path: "/tv/top_rated", type: "tv" },
  upcoming: { path: "/movie/upcoming", type: "movie" },
  classics: {
    path: "/discover/movie", type: "movie",
    params: { sort_by: "vote_count.desc", "primary_release_date.gte": "1980-01-01", "primary_release_date.lte": "1999-12-31" },
  },
  korean: { path: "/discover/tv", type: "tv", params: { ...series, with_original_language: "ko", with_genres: 18 } },
  anime: { path: "/discover/tv", type: "tv", params: { ...series, with_original_language: "ja", with_genres: 16 } },
} satisfies Record<string, Feed>;

const genreFeed = (genre: number): Feed => ({ path: "/discover/movie", type: "movie", params: { ...wellKnown, with_genres: genre } });
const genreRows = [28, 35, 27, 16, 878, 10749, 53, 10751, 80, 99].map((genre) => ({ genre, feed: genreFeed(genre) }));
const genreTiles = [28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 53, 10752, 37];

interface RowProps {
  id: string;
  title: string;
  feed: Feed;
  link?: string;
  landscape?: boolean;
  ranked?: boolean;
}

const HomeRow = ({ id, title, feed, link, landscape, ranked }: RowProps) => {
  const { t } = useTranslation();
  const { ref, inView } = useInView<HTMLElement>();
  const {
    data, isPending, isError, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch,
  } = useFeed(feed, inView);
  const loadMore = useCallback(() => {
    void fetchNextPage({ cancelRefetch: false });
  }, [fetchNextPage]);

  const movies = useMemo(() => {
    const titles = new Map<string, IMovie>();
    for (const page of data?.pages ?? []) {
      for (const movie of page.results) if (movie.poster_path) titles.set(getMediaPath(movie), movie);
    }
    return ranked ? [...titles.values()].slice(0, 10) : [...titles.values()];
  }, [data, ranked]);

  if (data && !movies.length) return null;

  return (
    <section ref={ref} className="home-movie-section" aria-labelledby={id}>
      <div className="container section-heading">
        <h2 id={id}>{title}</h2>
        {link && <Link className="section-link" to={link} aria-label={`${t("home.seeAll")}: ${title}`}>{t("home.seeAll")}</Link>}
      </div>
      {isError && !data ? (
        <StatusMessage message={t("catalog.loadError")} onRetry={() => void refetch()} />
      ) : (
        <MovieRail
          movies={movies}
          loading={isPending}
          label={title}
          landscape={landscape}
          ranked={ranked}
          loadingMore={isFetchingNextPage}
          onLoadMore={!ranked && hasNextPage && !isFetchNextPageError ? loadMore : undefined}
        />
      )}
      {isFetchNextPageError && <StatusMessage message={t("catalog.loadMoreError")} onRetry={loadMore} />}
    </section>
  );
};

const PopularPeople = () => {
  const { t } = useTranslation();
  const { ref, inView } = useInView<HTMLElement>();
  const { data } = usePopularPeople(inView);
  const people = data?.filter((person) => person.profile_path);
  if (data && !people?.length) return null;

  return (
    <section ref={ref} className="home-movie-section home-people" aria-labelledby="home-people">
      <div className="container section-heading"><h2 id="home-people">{t("home.people")}</h2></div>
      {people && (
        <HorizontalRail count={people.length} label={t("home.people")}>
          <div className="movie-rail-cards">{people.map((person) => <PersonCard key={person.id} person={person} />)}</div>
        </HorizontalRail>
      )}
    </section>
  );
};

const GenreTiles = () => {
  const { t } = useTranslation();
  const { surprise, pending } = useSurprise();
  return (
    <section className="container home-movie-section" aria-labelledby="home-genres">
      <div className="section-heading"><h2 id="home-genres">{t("home.genres")}</h2></div>
      <div className="genre-tiles">
        <button type="button" className="genre-tile genre-tile--surprise" disabled={pending} onClick={() => void surprise()}>
          <FaDice className={pending ? "is-rolling" : ""} aria-hidden="true" /> {t("home.surprise")}
        </button>
        {genreTiles.map((genre) => (
          <Link key={genre} className="genre-tile" to={`/movie?with_genres=${genre}`}>{t(`genres.${genre}`)}</Link>
        ))}
      </div>
    </section>
  );
};

/** Suggestions based on the title the visitor last watched or saved. */
const BecauseYouPicked = () => {
  const { t } = useTranslation();
  const [pick] = useState(useSelector((state: RootState) => state.watchProgress.saved[0] ?? state.bookmarks.saved.at(-1)));
  const type = pick?.media_type ?? "movie";
  const feed = useMemo<Feed>(() => ({ path: `/${type}/${pick?.id}/recommendations`, type }), [pick?.id, type]);
  if (!pick) return null;
  return <HomeRow id="home-because" title={t("home.because", { title: pick.title })} feed={feed} />;
};

export const Home = memo(() => {
  const { t } = useTranslation();
  const { data, isPending, isError } = useFeed(feeds.featured);
  const featured = data?.pages[0]?.results.filter((movie) => movie.backdrop_path && movie.overview).slice(0, 8) ?? [];

  return (
    <>
      <h1 className="sr-only">MovieTime</h1>
      <Hero movies={featured} loading={isPending && !isError} />
      {isWinter() && <Suspense fallback={<div className="winter-scene-space" />}><NewYearScene /></Suspense>}
      <div className="home-movie-rows">
        <ContinueWatching />
        <HomeRow id="home-top10" title={t("home.top10")} feed={feeds.top10} ranked />
        {isWinter() && <HomeRow id="home-christmas" title={t("home.christmas")} feed={feeds.christmas} />}
        <HomeRow id="home-popular" title={t("catalog.popularMovies")} feed={feeds.popular} link="/movie" />
        <BecauseYouPicked />
        <HomeRow id="home-tv" title={t("header.nav.series")} feed={feeds.series} link="/tv" />
        <GenreTiles />
        <HomeRow id="home-now" title={t("catalog.nowPlaying")} feed={feeds.nowPlaying} landscape />
        <HomeRow id="home-top-movies" title={t("catalog.topRated")} feed={feeds.topMovies} link="/movie?sort_by=vote_count.desc" />
        <HomeRow id="home-on-air" title={t("home.onAir")} feed={feeds.onAir} landscape />
        <HomeRow id="home-top-tv" title={t("home.topRatedTv")} feed={feeds.topSeries} link="/tv?sort_by=vote_count.desc" />
        <PopularPeople />
        <HomeRow id="home-upcoming" title={t("catalog.upcoming")} feed={feeds.upcoming} landscape />
        <HomeRow id="home-classics" title={t("home.classics")} feed={feeds.classics} link="/movie?year_range=1980-1999&sort_by=vote_count.desc" />
        <HomeRow id="home-korean" title={t("home.korean")} feed={feeds.korean} />
        <HomeRow id="home-anime" title={t("home.anime")} feed={feeds.anime} link="/tv?with_genres=16" />
        {genreRows.map(({ genre, feed }) => (
          <HomeRow key={genre} id={`home-genre-${genre}`} title={t(`genres.${genre}`)} feed={feed} link={`/movie?with_genres=${genre}`} />
        ))}
      </div>
    </>
  );
});

import { memo, useState, type ReactNode } from "react";
import { createImageSrcSet, createImageUrl, getReleaseYear } from "@/shared/utils";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { IMovieDetail, IMovieInfo, IWatchProviders, MediaType } from "../../model/types";
import { getAgeCertification, getImdbId, getRegion } from "../../model/parentalGuide";
import { TitleScores } from "./TitleScores";

interface Person {
  id: number;
  name: string;
}

interface Props {
  movie: IMovieDetail;
  type: MediaType;
  logos?: IMovieInfo["images"]["logos"];
  makers: Person[];
  stars: Person[];
  actions: ReactNode;
}

const PeopleLinks = ({ people }: { people: Person[] }) => people.map((person, index) => (
  <span key={person.id}>{index > 0 && ", "}<Link to={`/crew/${person.id}`}>{person.name}</Link></span>
));

export const MovieInfo = memo(({ movie, type, logos, makers, stars, actions }: Props) => {
  const { t, i18n } = useTranslation();
  const [failedLogo, setFailedLogo] = useState<string>();
  const language = i18n.resolvedLanguage?.split("-")[0];
  const titleLogos = logos?.filter((image) => image.width / image.height >= 1.25) ?? [];
  const logo = titleLogos.find((image) => image.iso_639_1 === language)
    ?? titleLogos.find((image) => image.iso_639_1 === "en")
    ?? titleLogos.find((image) => !image.iso_639_1);
  const showLogo = logo && failedLogo !== logo.file_path;
  const backdrop = movie.backdrop_path || movie.poster_path;
  const year = getReleaseYear(movie.release_date);
  const certification = getAgeCertification(movie, i18n.resolvedLanguage);

  return (
    <section className="detail-hero on-dark" aria-labelledby="detail-title">
      {backdrop && (
        <img
          className="detail-backdrop"
          src={createImageUrl(backdrop, "w1280")}
          srcSet={createImageSrcSet(backdrop, [780, 1280])}
          sizes="100vw"
          alt=""
          fetchPriority="high"
        />
      )}
      <div className="container detail-summary">
        <img className="detail-poster" src={createImageUrl(movie.poster_path, "w342")} srcSet={createImageSrcSet(movie.poster_path, [342, 500])} sizes="280px" alt="" />
        <div className="detail-hero-copy">
          <h1 id="detail-title" aria-label={showLogo ? movie.title : undefined}>
            {showLogo ? (
              <img
                className="detail-title-logo"
                src={createImageUrl(logo.file_path, "w500")}
                width={logo.width}
                height={logo.height}
                alt=""
                onError={() => setFailedLogo(logo.file_path)}
              />
            ) : movie.title}
          </h1>
          <div className="hero-meta">
            <span>{t(type === "tv" ? "media.series" : "media.movie")}</span>
            {year && <span>{year}</span>}
            {movie.runtime ? <span>{t("media.runtime", { minutes: movie.runtime })}</span> : null}
            {movie.number_of_seasons ? <span>{t("media.seasonCount", { count: movie.number_of_seasons })}</span> : null}
            {movie.number_of_episodes ? <span>{t("media.episodeCount", { count: movie.number_of_episodes })}</span> : null}
            {certification && <span className="detail-chip" title={t("media.ageRating")}>{certification.rating}</span>}
          </div>
          <TitleScores movie={movie} type={type} />
          <div className="hero-actions">{actions}</div>
          <p className="detail-overview">{movie.overview || t("media.noOverview")}</p>
          <dl className="detail-credits">
            {makers.length > 0 && <div><dt>{t(type === "tv" ? "detail.createdBy" : "detail.directedBy")}</dt><dd><PeopleLinks people={makers} /></dd></div>}
            {stars.length > 0 && <div><dt>{t("detail.starring")}</dt><dd><PeopleLinks people={stars} /></dd></div>}
          </dl>
          {movie.genres.length > 0 && (
            <div className="detail-genres">
              {movie.genres.map((genre) => (
                <Link key={genre.id} to={`/${type}?with_genres=${genre.id}`}>{t(`genres.${genre.id}`, { defaultValue: genre.name })}</Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
});

const providerGroups = [
  ["flatrate", "stream"], ["free", "free"], ["ads", "free"], ["rent", "rent"], ["buy", "buy"],
] as const satisfies readonly (readonly [keyof IWatchProviders, string])[];

export const MovieFacts = memo(({ movie, type }: { movie: IMovieDetail; type: MediaType }) => {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage;
  const imdbId = getImdbId(movie);
  const imdbUrl = imdbId ? `https://www.imdb.com/title/${imdbId}/` : undefined;
  const certification = getAgeCertification(movie, locale);
  const money = new Intl.NumberFormat(locale, { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  const released = Date.parse(movie.release_date ?? "");
  const languageName = movie.original_language
    ? new Intl.DisplayNames([locale ?? "en"], { type: "language" }).of(movie.original_language) : undefined;

  const providers = movie["watch/providers"]?.results ?? {};
  const region = providers[getRegion(locale)] ? getRegion(locale) : providers.US ? "US" : getRegion(locale);
  const country = new Intl.DisplayNames([locale ?? "en"], { type: "region" }).of(region) ?? region;
  const offers = providers[region];

  const facts: [string, ReactNode][] = [
    [t(type === "tv" ? "detail.firstAired" : "detail.release"),
      Number.isFinite(released) && new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(released)],
    [t("media.status"), movie.status],
    [t("media.language"), languageName],
    [t("media.ageRating"), certification && `${certification.rating} (${certification.country})`],
    [t("media.budget"), !!movie.budget && money.format(movie.budget)],
    [t("detail.revenue"), !!movie.revenue && money.format(movie.revenue)],
  ];

  return (
    <div className="container detail-about">
      <div>
        <h2>{t(type === "tv" ? "detail.aboutSeries" : "detail.aboutMovie")}</h2>
        {movie.tagline && <p className="detail-tagline">{movie.tagline}</p>}
        <dl className="detail-facts">
          {facts.map(([label, value]) => value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        <div className="detail-links">
          {imdbUrl && <a href={imdbUrl} className="section-link" target="_blank" rel="noreferrer">IMDb</a>}
          {imdbUrl && <a href={`${imdbUrl}parentalguide/`} className="section-link" target="_blank" rel="noreferrer">{t("media.parentsGuide")}</a>}
          {/^(https?):\/\//.test(movie.homepage ?? "") && <a href={movie.homepage!} className="section-link" target="_blank" rel="noreferrer">{t("media.website")}</a>}
        </div>
      </div>
      <div>
        <h2>{t("detail.whereToWatch")}</h2>
        {offers ? <>
          {providerGroups.map(([key, label]) => !!offers[key]?.length && (
            <div className="provider-group" key={key}>
              <h3 className="muted">{t(`detail.${label}`)}</h3>
              <ul>
                {offers[key].slice(0, 8).map((provider) => (
                  <li key={provider.provider_id}>
                    {provider.logo_path && <img src={createImageUrl(provider.logo_path, "w92")} alt="" loading="lazy" />}
                    {provider.provider_name}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <a className="section-link" href={offers.link} target="_blank" rel="noreferrer">{t("detail.links")}</a>
          <p className="muted mt-2 text-sm">{t("detail.justwatch", { country })}</p>
        </> : <p className="muted">{t("detail.noProviders", { country })}</p>}
      </div>
    </div>
  );
});

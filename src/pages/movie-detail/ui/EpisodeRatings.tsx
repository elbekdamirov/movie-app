import { useQueries } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { seasonQueryOptions, useEpisodeRatings, type ISeason } from "@/entities/movie";
import type { EpisodeSelection } from "@/entities/movie/model/watchProgressSlice";
import { useInView } from "@/shared/hooks/useInView";
import { StatusMessage } from "@/shared/ui";

const seasonBatch = 8;
const rowBatch = 30;

const scoreBand = (score?: number) => {
  if (score === undefined) return "unrated";
  if (score >= 8) return "high";
  if (score >= 7) return "good";
  if (score >= 6) return "fair";
  return "low";
};

export const EpisodeRatings = ({ id, seasons, onPlay }: {
  id: number;
  seasons: ISeason[];
  onPlay: (episode: EpisodeSelection) => void;
}) => {
  const { t, i18n } = useTranslation();
  const labelId = useId();
  const [limit, setLimit] = useState(seasonBatch);
  const [allRows, setAllRows] = useState(false);
  const { ref, inView } = useInView<HTMLElement>();
  const { data: imdbScores, isPending: imdbPending } = useEpisodeRatings(id);
  const visibleSeasons = seasons.slice(0, limit);
  const results = useQueries({
    queries: visibleSeasons.map(({ season_number }) => ({ ...seasonQueryOptions(id, season_number), enabled: inView })),
  });
  const columns = visibleSeasons.map((season, index) => ({
    season,
    episodes: new Map(results[index].data?.episodes.map((episode) => [episode.episode_number, episode])),
  }));
  const rows = [...new Set(columns.flatMap(({ episodes }) => [...episodes.keys()]))].sort((a, b) => a - b);
  const loading = imdbPending || results.some((result) => result.isPending);
  // One source for the whole grid, so its scores can be compared. IMDb sometimes splits a series into
  // seasons differently from TMDB, and then too few episodes line up to use its scores.
  const listed = columns.flatMap(({ season, episodes }) => [...episodes.values()].map((episode) => ({ season, episode })));
  const rated = listed.filter(({ episode }) => episode.vote_count > 0);
  const matched = rated.filter(({ season, episode }) => imdbScores?.[season.season_number]?.[episode.episode_number]);
  const useImdb = matched.length > 0 && matched.length >= rated.length / 2;
  const visibleRows = allRows ? rows : rows.slice(0, rowBatch);
  const failed = results.filter((result) => result.isError);
  const format = new Intl.NumberFormat(i18n.resolvedLanguage, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  return (
    <section ref={ref} className="container episode-ratings" aria-labelledby={labelId}>
      <h2 id={labelId}>{t("media.episodeRatings")}</h2>
      {rows.length > 0 && !imdbPending && <p className="muted">{t(useImdb ? "media.episodeRatingsImdb" : "media.episodeRatingsSource")}</p>}
      {rows.length > 0 && !imdbPending && (
        <div className="episode-ratings-grid" style={{ width: `min(100%, ${(columns.length + 1) * 57 + 10}px)` }}>
          <table className="episode-ratings-table">
            <thead>
              <tr>
                <th scope="col"><span className="sr-only">{t("media.episode")}</span></th>
                {columns.map(({ season }) => (
                  <th scope="col" key={season.season_number} title={season.name}>
                    {t("media.seasonShort", { number: season.season_number })}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((number) => (
                <tr key={number}>
                  <th scope="row">{t("media.episodeShort", { number })}</th>
                  {columns.map(({ season, episodes }) => {
                    const item = episodes.get(number);
                    const selection = { season: season.season_number, episode: number };
                    const score = useImdb
                      ? imdbScores?.[season.season_number]?.[number]
                      : item && item.vote_count > 0 && Number.isFinite(item.vote_average) ? item.vote_average : undefined;
                    const rating = score === undefined ? undefined : format.format(score);
                    const label = item && t("media.playEpisode", {
                      episode: t("media.resumeEpisode", selection),
                      title: item.name,
                    });
                    return (
                      <td key={season.season_number}>
                        {item ? (
                          <button
                            type="button"
                            className="episode-rating"
                            data-score={scoreBand(score)}
                            aria-label={`${label}, ${rating === undefined ? t("media.unratedEpisode") : t("media.episodeScore", { rating })}`}
                            title={label}
                            onClick={() => onPlay(selection)}
                          >
                            {rating ?? "–"}
                          </button>
                        ) : <span className="episode-rating-missing">–</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {loading && <p className="muted mt-3 text-sm" role="status">{t("catalog.loading")}</p>}
      {failed.length > 0 && (
        <StatusMessage
          message={t("media.episodeRatingsError")}
          onRetry={() => void Promise.all(failed.map((season) => season.refetch()))}
        />
      )}
      {!rows.length && !loading && !failed.length && <StatusMessage message={t("media.noEpisodes")} />}
      {!imdbPending && visibleRows.length < rows.length && (
        <button type="button" className="action action-secondary mt-4 mr-2" onClick={() => setAllRows(true)}>
          {t("media.allEpisodes", { number: rows.length })}
        </button>
      )}
      {visibleSeasons.length < seasons.length && (
        <button type="button" className="action action-secondary mt-4" onClick={() => setLimit((count) => count + seasonBatch)}>
          {t("media.moreSeasons")}
        </button>
      )}
    </section>
  );
};

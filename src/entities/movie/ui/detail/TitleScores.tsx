import type { IconType } from "react-icons";
import { LuPopcorn } from "react-icons/lu";
import { SiLetterboxd, SiMetacritic, SiRottentomatoes, SiThemoviedatabase, SiTrakt } from "react-icons/si";
import { useTranslation } from "react-i18next";
import type { IMovieDetail, MediaType } from "../../model/types";
import { getImdbId } from "../../model/parentalGuide";
import { useImdbRating, useTitleRatings } from "../../model/useMovie";

/** In the order shown, on every title. */
const sources: { name: string; icon?: IconType; color?: string }[] = [
  { name: "IMDb" },
  { name: "TMDB", icon: SiThemoviedatabase, color: "#01b4e4" },
  { name: "Rotten Tomatoes", icon: SiRottentomatoes, color: "#fa320a" },
  { name: "Popcornmeter", icon: LuPopcorn, color: "#ffb43a" },
  { name: "Metacritic", icon: SiMetacritic, color: "#ffcc33" },
  { name: "Letterboxd", icon: SiLetterboxd, color: "#00e054" },
  { name: "Trakt", icon: SiTrakt, color: "#c58cff" },
];

/** Every score in one row. A source without a score for this title is left out. */
export const TitleScores = ({ movie, type }: { movie: IMovieDetail; type: MediaType }) => {
  const { t, i18n } = useTranslation();
  const { data: imdb } = useImdbRating(movie.id, type);
  const { data: others } = useTitleRatings(movie.id, type);
  const imdbId = getImdbId(movie);
  const scores = new Map(others?.map(({ name, score, url }) => [name, { score, url }]));
  if (imdb) scores.set("IMDb", { score: imdb.toFixed(1), url: imdbId && `https://www.imdb.com/title/${imdbId}/` });
  if (movie.vote_count > 0) {
    scores.set("TMDB", { score: movie.vote_average.toFixed(1), url: `https://www.themoviedb.org/${type}/${movie.id}` });
  }
  const votes = new Intl.NumberFormat(i18n.resolvedLanguage).format(movie.vote_count);

  if (!scores.size) return null;
  return (
    <ul className="detail-scores">
      {sources.map(({ name, icon: Icon, color }) => {
        const rating = scores.get(name);
        if (!rating) return null;
        const content = (
          <>
            {Icon
              ? <><Icon className="detail-score-icon" aria-hidden="true" color={color} /><span className="sr-only">{name}</span></>
              : <span className="imdb-mark">{name}</span>}
            <strong>{rating.score}</strong>
          </>
        );
        const title = name === "TMDB" ? `TMDB, ${t("media.voteCount", { count: movie.vote_count, votes })}` : name;
        return (
          <li key={name}>
            {rating.url
              ? <a href={rating.url} title={title} target="_blank" rel="noreferrer">{content}</a>
              : <span title={title}>{content}</span>}
          </li>
        );
      })}
    </ul>
  );
};

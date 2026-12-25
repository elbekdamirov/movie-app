import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { HiArrowUpRight } from "react-icons/hi2";
import {
  getAwardCategoryKey, getAwardPersonPath, getAwardTitlePath, isLeadAward,
  useAwardPicture, useEmmyHistory, useOscarHistory,
  type AwardCeremony, type AwardCeremonyType, type AwardWinner,
} from "@/entities/award";
import { AppSelect, FilterTabs, LogoMark, StatusMessage } from "@/shared/ui";
import { useInView } from "@/shared/hooks/useInView";
import { createImageSrcSet, createImageUrl } from "@/shared/utils";

type CeremonyFilter = "all" | AwardCeremonyType;
const getYears = (ceremonies: AwardCeremony[]) =>
  [...new Set(ceremonies.map(({ year }) => year))].sort((a, b) => b - a);

const AwardCategory = ({ winner }: { winner: AwardWinner }) => {
  const { t } = useTranslation();
  const category = t(`awards.categories.${getAwardCategoryKey(winner)}`, { defaultValue: winner.category });
  return (
    <p className="award-category">
      {winner.source
        ? <a className="award-category-link" href={winner.source} target="_blank" rel="noreferrer">{category}</a>
        : category}
    </p>
  );
};

const AwardPeople = ({ winner, className }: { winner: AwardWinner; className: string }) => !!winner.people?.length && (
  <div className={`award-people ${className}`}>
    {winner.people.map((person, place, people) => (
      <span key={`${person.name}/${place}`}>
        <Link className="award-category-link" to={getAwardPersonPath(person)}>{person.name}</Link>
        {place < people.length - 1 ? "," : ""}
      </span>
    ))}
  </div>
);

/** Shows the person when one person won, and the poster when the title or a team did, or the other when that is missing. */
const AwardCard = ({ winner, year }: { winner: AwardWinner; year: number }) => {
  const { ref, inView } = useInView<HTMLLIElement>("300px");
  const { title, people = [] } = winner;
  const titleFirst = !!title && people.length !== 1;
  const person = people[0] && { ...people[0], type: "person" as const, year };
  const film = title && { ...title, year };
  const main = useAwardPicture(titleFirst ? film : person, inView);
  const noPicture = main.isError || (main.isSuccess && !main.data.picture);
  const spare = useAwardPicture(titleFirst ? person : film, inView && noPicture);
  const image = main.data?.picture ?? spare.data?.picture;
  const path = titleFirst ? getAwardTitlePath(title) : people[0] && getAwardPersonPath(people[0]);
  const picture = image
    ? <img src={createImageUrl(image, "w185")} alt="" loading="lazy" decoding="async" />
    : <LogoMark />;

  return (
    <li ref={ref} className="award-card">
      {/* The name beside it is the same link, so keyboards and screen readers skip this one. */}
      {path ? <Link to={path} className="award-picture" tabIndex={-1} aria-hidden="true">{picture}</Link> : <div className="award-picture">{picture}</div>}
      <div className="award-copy">
        <AwardCategory winner={winner} />
        {titleFirst && <Link className="award-winner" to={getAwardTitlePath(title)}>{title.name}</Link>}
        <AwardPeople winner={winner} className={titleFirst ? "muted text-sm" : "font-semibold"} />
        {title && !titleFirst && <Link className="award-title muted" to={getAwardTitlePath(title)}>{title.name}</Link>}
      </div>
    </li>
  );
};

const LeadAward = ({ winner, year }: { winner: AwardWinner; year: number }) => {
  const title = winner.title!;
  const { data } = useAwardPicture({ ...title, year });
  return (
    <div className="award-lead on-dark">
      {data?.backdrop && <img src={createImageUrl(data.backdrop, "w1280")} srcSet={createImageSrcSet(data.backdrop, [780, 1280])} sizes="(max-width: 1320px) 100vw, 1232px" alt="" />}
      <div>
        <AwardCategory winner={winner} />
        <Link className="award-winner" to={getAwardTitlePath(title)}>{title.name}</Link>
        <AwardPeople winner={winner} className="mt-2" />
      </div>
    </div>
  );
};

const CeremonyWinners = ({ ceremony: { year, winners } }: { ceremony: AwardCeremony }) => {
  const lead = winners.find(isLeadAward);
  return <>
    {lead && <LeadAward key={`${lead.category}/${year}`} winner={lead} year={year} />}
    <ul className="award-grid">
      {winners.map((winner, index) => winner !== lead && (
        <AwardCard key={`${year}/${winner.category}/${index}`} winner={winner} year={year} />
      ))}
    </ul>
  </>;
};

export const Awards = () => {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const choice = params.get("ceremony");
  const filter = choice === "oscars" || choice === "emmys" ? choice : "all";
  const oscars = useOscarHistory();
  const emmys = useEmmyHistory();
  const ceremonies = [...(oscars.data ?? []), ...(emmys.data ?? [])];
  const inFilter = (ceremony: AwardCeremony, current: CeremonyFilter) =>
    current === "all" || ceremony.id === current;
  const matches = ceremonies.filter((ceremony) => inFilter(ceremony, filter));
  const years = getYears(matches);
  const requestedYear = Number(params.get("year"));
  const year = years.includes(requestedYear) ? requestedYear : years[0];
  const selected = matches.filter((ceremony) => ceremony.year === year);
  const isPending = (filter !== "emmys" && oscars.isPending) || (filter !== "oscars" && emmys.isPending);
  const isError = (filter !== "emmys" && oscars.isError) || (filter !== "oscars" && emmys.isError);

  const update = (nextFilter: CeremonyFilter, nextYear?: number) => {
    const next = new URLSearchParams(params);
    if (nextFilter === "all") next.delete("ceremony");
    else next.set("ceremony", nextFilter);
    if (nextYear) next.set("year", String(nextYear));
    else next.delete("year");
    setParams(next);
  };

  const changeFilter = (nextFilter: CeremonyFilter) => {
    const available = getYears(ceremonies.filter((ceremony) => inFilter(ceremony, nextFilter)));
    update(nextFilter, year && available.includes(year) ? year : available[0]);
  };

  return (
    <div className="container page-section">
      <div>
        <h1 className="page-title">{t("awards.title")}</h1>
        <p className="muted mt-2">{t("awards.description")}</p>
        <div className="awards-controls">
          <FilterTabs<CeremonyFilter>
            label={t("awards.filterLabel")}
            value={filter}
            options={[
              { value: "all", label: t("All") },
              { value: "oscars", label: t("awards.oscars") },
              { value: "emmys", label: t("awards.emmys") },
            ]}
            onChange={changeFilter}
          />
          <div className="flex items-center gap-2">
            <label htmlFor="award-year" className="muted">{t("awards.year")}</label>
            <AppSelect<number>
              id="award-year"
              aria-label={t("awards.year")}
              className="awards-year"
              value={year}
              options={years.map((value) => ({ value, label: String(value) }))}
              onChange={(value) => update(filter, value)}
              disabled={!years.length}
            />
          </div>
        </div>
      </div>

      {isPending && <StatusMessage message={t("catalog.loading")} loading />}
      {isError && <StatusMessage message={t("awards.loadError")} onRetry={() => {
        if (oscars.isError) void oscars.refetch();
        if (emmys.isError) void emmys.refetch();
      }} />}

      {selected.map((ceremony) => (
        <section key={ceremony.id} className="awards-section" aria-labelledby={`award-${ceremony.id}`}>
          <div className="section-heading flex-wrap">
            <h2 id={`award-${ceremony.id}`}>{ceremony.year} {t(`awards.${ceremony.id}`)}</h2>
            <a className="section-link" href={ceremony.source} target="_blank" rel="noreferrer">
              {t("awards.officialResults")} <HiArrowUpRight aria-hidden="true" />
            </a>
          </div>

          <CeremonyWinners ceremony={ceremony} />
        </section>
      ))}
    </div>
  );
};

import { FilterTabs } from "@/shared/ui";
import { memo } from "react";
import { useSearchParams } from "react-router-dom";
import { useMovie, type MediaType } from "@/entities/movie";
import { useTranslation } from "react-i18next";

export const MovieFilter = memo(({ type = "movie" }: { type?: MediaType }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { getGenres } = useMovie();
  const { data } = getGenres(type);
  const { t } = useTranslation();

  const handleChange = (value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set("with_genres", value);
    else next.delete("with_genres");
    next.delete("page");
    setSearchParams(next);
  };

  return (
    <div className="genre-tabs">
      <FilterTabs
        label={t("FilterGenre")}
        value={searchParams.get("with_genres") ?? ""}
        onChange={handleChange}
        options={[
          { value: "", label: t("All") },
          ...(data?.genres ?? []).map((genre) => ({
            value: String(genre.id),
            label: t(`genres.${genre.id}`, { defaultValue: genre.name }),
          })),
        ]}
      />
    </div>
  );
});

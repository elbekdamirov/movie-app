import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { createImageSrcSet, createUserImageUrl } from "@/shared/utils";
import type { IPersonSummary } from "../model/types";

export const PersonCard = ({ person }: { person: IPersonSummary }) => {
  const { t } = useTranslation();
  const knownFor = [...new Set(person.known_for?.map((item) => item.title || item.name).filter(Boolean))].slice(0, 3).join(", ");
  const department = person.known_for_department;
  return (
    <article className="media-card">
      <Link to={`/crew/${person.id}`}>
        <div className="media-card-art">
          <img
            data-placeholder={!person.profile_path || undefined}
            src={createUserImageUrl(person.profile_path)}
            srcSet={person.profile_path ? `${createImageSrcSet(person.profile_path, [185])}, ${createUserImageUrl(person.profile_path, "h632")} 421w` : undefined}
            sizes="(max-width: 580px) 31vw, 180px"
            alt=""
            decoding="async"
            loading="lazy"
          />
        </div>
        <div className="media-card-stub">
        <h3 className="media-card-title">{person.name}</h3>
        {department && (
          <p className="muted text-sm">{t(`people.department.${department}`, { defaultValue: department })}</p>
        )}
        {knownFor && <p className="muted line-clamp-2 text-sm" title={knownFor}>{knownFor}</p>}
        </div>
      </Link>
    </article>
  );
};

import { memo } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LogoMark } from "@/shared/ui";

export const Footer = memo(() => {
  const { t } = useTranslation();

  return (
    <footer className="site-footer">
      <div className="container flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <Link to="/" className="brand"><LogoMark /><span>MovieTime</span></Link>
        <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label={t("header.nav.navigation")}>
          <Link to="/movie">{t("header.nav.movies")}</Link>
          <Link to="/tv">{t("header.nav.series")}</Link>
          <Link to="/awards">{t("header.nav.awards")}</Link>
          <Link to="/my-list">{t("header.nav.myList")}</Link>
          <Link to="/about">{t("about.title")}</Link>
        </nav>
        <p className="w-full text-sm">{t("catalog.tmdbAttribution")}</p>
      </div>
    </footer>
  );
});

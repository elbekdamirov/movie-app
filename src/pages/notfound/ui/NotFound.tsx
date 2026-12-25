import { memo } from "react";
import { useTranslation } from "react-i18next";
import { LogoMark } from "@/shared/ui";
import { Link } from "react-router-dom";

export const NotFound = memo(() => {
  const { t } = useTranslation();

  return (
    <section className="container login-page">
      <div className="login-card">
        <LogoMark />
        <h1>{t("notFound.title")}</h1>
        <p className="muted mt-3">{t("notFound.text")}</p>
        <Link to="/" className="action action-primary mt-5">{t("notFound.home")}</Link>
      </div>
    </section>
  );
});

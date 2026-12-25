import { memo } from "react";
import { Link, NavLink } from "react-router-dom";
import { MdDarkMode, MdLightMode } from "react-icons/md";
import {
  HiOutlineBookmark, HiOutlineFilm, HiOutlineHome,
  HiOutlineTrophy, HiOutlineTv, HiOutlineUserCircle,
} from "react-icons/hi2";
import { useDispatch, useSelector } from "react-redux";
import type { RootState } from "@/app/store";
import { AppSelect, LogoMark } from "@/shared/ui";
import { useSurprise } from "@/entities/movie/model/useSurprise";
import { FaDice } from "react-icons/fa";
import { logout } from "@/features/auth/model/authSlice";
import { HeaderSearch } from "@/features/search-movie/ui/HeaderSearch";
import { useTranslation } from "react-i18next";

const catalogLinks = [
  { to: "/", label: "main", icon: HiOutlineHome },
  { to: "/movie", label: "movies", icon: HiOutlineFilm },
  { to: "/tv", label: "series", icon: HiOutlineTv },
  { to: "/awards", label: "awards", icon: HiOutlineTrophy },
  { to: "/my-list", label: "myList", icon: HiOutlineBookmark },
];

export const Header = memo(({ isDark, isLoading, onToggleTheme }: { isDark: boolean; isLoading: boolean; onToggleTheme: () => void }) => {
  const { t, i18n } = useTranslation();
  const user = useSelector((state: RootState) => state.auth.user);
  const dispatch = useDispatch();

  const { surprise, pending } = useSurprise();
  const themeLabel = t(isDark ? "header.nav.light" : "header.nav.dark");
  const renderNav = (className: string) => catalogLinks.map(({ to, label, icon: Icon }) => (
    <NavLink key={to} to={to} end={to === "/"} className={className}>
      <Icon aria-hidden="true" />
      <span>{t(`header.nav.${label}`)}</span>
    </NavLink>
  ));

  return (
    <>
    <header className="site-header">
      <div className="container header-inner">
        <Link to="/" aria-label="MovieTime" className="brand">
          <LogoMark beating={isLoading} /><span>MovieTime</span>
        </Link>

        <nav className="main-navigation hidden lg:flex" aria-label={t("header.nav.navigation")}>
          {renderNav("header-link")}
        </nav>

        <div className="header-tools">
          <HeaderSearch />
          <button type="button" className="header-icon header-surprise" aria-label={t("home.surprise")} title={t("home.surprise")} disabled={pending} onClick={() => void surprise()}>
            <FaDice className={pending ? "is-rolling" : ""} aria-hidden="true" />
          </button>
          <button type="button" className="header-icon header-theme" aria-label={themeLabel} title={themeLabel} onClick={onToggleTheme}>
            {isDark ? <MdLightMode key="light" aria-hidden="true" /> : <MdDarkMode key="dark" aria-hidden="true" />}
          </button>
          <AppSelect<string>
            className="header-language"
            aria-label={t("header.nav.language")}
            value={i18n.resolvedLanguage || "en"}
            onChange={(language) => void i18n.changeLanguage(language)}
            options={[
              { value: "en", label: "EN" },
              { value: "ru", label: "RU" },
              { value: "uz", label: "UZ" },
            ]}
          />
          {user ? (
            <>
              <button type="button" className="header-icon overflow-hidden" popoverTarget="account-menu" aria-label={t("header.nav.account")}>
                {user.picture
                  ? <img className="size-full rounded-full object-cover" src={user.picture} alt="" referrerPolicy="no-referrer" />
                  : <HiOutlineUserCircle aria-hidden="true" />}
              </button>
              <div id="account-menu" className="account-menu" popover="auto">
                <p className="muted">{user.name || user.email}</p>
                <button type="button" onClick={() => dispatch(logout())}>{t("header.nav.logout")}</button>
              </div>
            </>
          ) : (
            <Link to="/login" className="action action-primary header-login">{t("header.nav.login")}</Link>
          )}
        </div>
      </div>
    </header>
    <nav className="mobile-bottom-navigation lg:hidden" aria-label={t("header.nav.navigation")}>
      {renderNav("mobile-bottom-link")}
    </nav>
    </>
  );
});

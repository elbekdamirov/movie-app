import { Footer } from "@/widgets/footer";
import { Header } from "@/widgets/header";
import { isWinter } from "@/shared/utils/season";
import { WinterDecor, WinterForest } from "@/widgets/winter";
import { memo, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { BackToTop, MovieLoading } from "@/shared/ui";
import { useDragScroll } from "@/shared/hooks/useDragScroll";
import { useIsFetching } from "@tanstack/react-query";
import { Outlet, useLocation, useNavigationType } from "react-router-dom";

const pageTitles: Record<string, string> = {
  "/movie": "header.nav.movies",
  "/tv": "header.nav.series",
  "/awards": "header.nav.awards",
  "/my-list": "header.nav.myList",
  "/search": "header.nav.search",
  "/login": "header.nav.login",
  "/about": "about.title",
};

const readDarkMode = () => {
  try {
    return localStorage.getItem("theme") !== "light";
  } catch {
    return true;
  }
};

const MainLayout = () => {
  const { pathname, key } = useLocation();
  const navigationType = useNavigationType();
  const positions = useRef(new Map<string, number>());
  const { t, i18n } = useTranslation();
  const fetching = useIsFetching() > 0;
  const pagePath = pathname.split("/").slice(0, 3).join("/");
  const [isDark, setIsDark] = useState(readDarkMode);
  const winter = isWinter();
  useDragScroll();

  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    document.documentElement.classList.toggle("winter", winter);
    const [dark, light] = winter ? ["#0a1424", "#eff5fb"] : ["#101013", "#f7f6f5"];
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", isDark ? dark : light);
    try {
      localStorage.setItem("theme", isDark ? "dark" : "light");
    } catch {
      // The current theme still applies when storage is unavailable.
    }
  }, [isDark, winter]);

  // Back and Forward return to where the visitor was on that page; every other page opens at the top.
  const shownPage = useRef<string>(undefined);
  useLayoutEffect(() => {
    if (shownPage.current !== pagePath) {
      shownPage.current = pagePath;
      const saved = navigationType === "POP" ? positions.current.get(key) : undefined;
      window.scrollTo({ top: saved ?? 0, behavior: "instant" });
    }
    const remember = () => { positions.current.set(key, window.scrollY); };
    window.addEventListener("scroll", remember, { passive: true });
    return () => window.removeEventListener("scroll", remember);
  }, [pagePath, key, navigationType]);

  useEffect(() => {
    document.documentElement.lang = i18n.resolvedLanguage ?? "en";
    // Title and person pages set their own once their data arrives.
    if (/^\/(movie|tv|crew)\/./.test(pagePath)) return;
    const title = pageTitles[pagePath];
    document.title = title ? `${t(title)} | MovieTime` : "MovieTime";
  }, [pagePath, t, i18n.resolvedLanguage]);

  return (
    <>
      <div className={`load-bar${fetching ? " load-bar--active" : ""}`} aria-hidden="true" />
      <Header isLoading={fetching} isDark={isDark} onToggleTheme={() => setIsDark((dark) => !dark)} />
      {winter && <Suspense fallback={null}><WinterDecor isDark={isDark} /></Suspense>}
      <main className="site-main">
        <Suspense fallback={<MovieLoading />}>
          <div key={pagePath} className="page-enter"><Outlet /></div>
        </Suspense>
      </main>
      {winter && <Suspense fallback={null}><WinterForest isDark={isDark} /></Suspense>}
      <Footer />
      <BackToTop />
    </>
  );
};

export default memo(MainLayout);

import { useEffect } from "react";
import { paintFrost } from "../model/paint";
import { Icicles } from "./Icicles";
import { Snowfall } from "./Snowfall";

const WinterDecor = ({ isDark }: { isDark: boolean }) => {
  useEffect(() => {
    // Painted once the page has had time to load; the styles use it on buttons and posters.
    const timer = window.setTimeout(() => document.documentElement.style.setProperty("--frost-ferns", `url(${paintFrost()})`), 1200);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <>
      <div className="header-ice" aria-hidden="true"><Icicles isDark={isDark} longest={40} seed={3} /></div>
      <Snowfall isDark={isDark} />
    </>
  );
};

export default WinterDecor;

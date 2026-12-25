import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { launchFireworks, toggleSnow, useSnow } from "../model/snow";
import { Icicles } from "./Icicles";
import { Landscape } from "./Landscape";
import { NewYearTree } from "./NewYearTree";

const second = 1000;
const day = 24 * 60 * 60 * second;

const readTime = () => {
  const now = new Date();
  const waiting = now.getMonth() === 11;
  const year = now.getFullYear() + (waiting ? 1 : 0);
  // Rounded up, so the last second shows 1 and the New Year starts at 0.
  const left = waiting ? Math.ceil((new Date(year, 0, 1).getTime() - now.getTime()) / second) * second : 0;
  return { year, left, waiting, celebrating: now.getMonth() === 0 && now.getDate() <= 14 };
};

/** Night in the forest: the countdown hangs in baubles, and the tree sets off fireworks. */
const NewYearScene = () => {
  const { t } = useTranslation();
  const snowing = useSnow();
  const [{ year, left, waiting, celebrating }, setTime] = useState(readTime);
  const tree = useRef<HTMLButtonElement>(null);

  const celebrate = () => {
    const box = tree.current?.getBoundingClientRect();
    if (box) launchFireworks(box.left + box.width / 2, box.top);
    tree.current?.animate([{ filter: "brightness(1)" }, { filter: "brightness(1.7)", offset: .08 }, { filter: "brightness(1)" }], { duration: 3400, easing: "ease-out" });
  };

  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => {
      const time = readTime();
      setTime(time);
      if (!time.waiting) celebrate();
    }, second);
    return () => window.clearInterval(timer);
  }, [waiting]);

  const days = Math.floor(left / day);
  const baubles = waiting
    ? [
        { value: days, unit: t("winter.days", { count: days }) },
        { value: Math.floor(left / (60 * 60 * second)) % 24, unit: t("winter.hours") },
        { value: Math.floor(left / (60 * second)) % 60, unit: t("winter.minutes") },
        { value: Math.floor(left / second) % 60, unit: t("winter.seconds") },
      ]
    : [...String(year)].map((value) => ({ value, unit: "" }));

  return (
    <section className="winter-scene on-dark" aria-labelledby="winter-title">
      <div className="winter-sky" aria-hidden="true">
        <Landscape look="scene" />
        <Icicles isDark longest={52} seed={8} snowy />
      </div>
      <div className="container winter-scene-inner">
        <div className="winter-copy">
          <h2 id="winter-title">{t(waiting ? "winter.waiting" : celebrating ? "winter.happy" : "winter.cozy", { year })}</h2>
          <p>{t("winter.hint")}</p>
          <button type="button" className="action action-on-image" onClick={toggleSnow}>
            {t(snowing ? "winter.stopSnow" : "winter.startSnow")}
          </button>
        </div>
        <div className="winter-baubles" aria-hidden="true">
          {baubles.map(({ value, unit }, index) => (
            <div key={index} className="winter-bauble">
              <div><strong>{waiting ? String(value).padStart(2, "0") : value}</strong>{unit && <span>{unit}</span>}</div>
            </div>
          ))}
        </div>
        <button ref={tree} type="button" className="winter-tree" aria-label={t("winter.fireworks")} title={t("winter.fireworks")} onClick={celebrate}>
          <NewYearTree />
        </button>
      </div>
    </section>
  );
};

export default NewYearScene;

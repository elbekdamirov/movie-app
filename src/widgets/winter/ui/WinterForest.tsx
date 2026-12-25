import { Landscape } from "./Landscape";

/** The edge of the forest that every page ends in. */
const WinterForest = ({ isDark }: { isDark: boolean }) => (
  <div className="winter-edge"><Landscape look={isDark ? "dark" : "light"} /></div>
);

export default WinterForest;

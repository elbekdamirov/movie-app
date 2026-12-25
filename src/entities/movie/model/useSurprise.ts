import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getMediaPath } from "./types";

/** Opens a random well-liked movie or show. */
export const useSurprise = () => {
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);

  const surprise = async () => {
    if (pending) return;
    setPending(true);
    try {
      const { fetchFeed } = await import("../api/fetchApi");
      const type = Math.random() < .7 ? "movie" : "tv";
      const page = 1 + Math.floor(Math.random() * 25);
      const { results } = await fetchFeed({
        path: `/discover/${type}`, type, params: { "vote_count.gte": 800, "vote_average.gte": 7 },
      }, page);
      const pick = results[Math.floor(Math.random() * results.length)];
      if (pick) navigate(getMediaPath(pick));
    } catch {
      // The button becomes available again, so the visitor can try once more.
    } finally {
      setPending(false);
    }
  };

  return { surprise, pending };
};

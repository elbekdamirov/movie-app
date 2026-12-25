import defaultImage from "@/shared/assets/default-image.jpg";
import defaultUser from "@/shared/assets/defaultUser.png";

export const createImageUrl = (path?: string | null, size = "original") =>
  path ? `https://image.tmdb.org/t/p/${size}${path}` : defaultImage;

/** Lets the browser pick the smallest TMDB width that fills the slot. */
export const createImageSrcSet = (path: string | null | undefined, widths: number[]) =>
  path ? widths.map((width) => `${createImageUrl(path, `w${width}`)} ${width}w`).join(", ") : undefined;

export const createUserImageUrl = (path?: string | null, size = "w185") => {
  if (path?.startsWith("/https://")) return path.slice(1);
  if (path?.startsWith("https://")) return path;
  return path ? createImageUrl(path, size) : defaultUser;
};

export const formatTime = (total: number) => {
  const seconds = String(Math.floor(total % 60)).padStart(2, "0");
  const minutes = Math.floor(total / 60);
  if (minutes < 60) return `${minutes}:${seconds}`;
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:${seconds}`;
};

export const getReleaseYear = (date?: string) => date?.match(/^\d{4}/)?.[0];

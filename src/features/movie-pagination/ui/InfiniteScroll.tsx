import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { StatusMessage } from "@/shared/ui";

interface Props {
  hasNextPage: boolean;
  isFetching: boolean;
  isError: boolean;
  /** The list goes on, but TMDB serves no more of it. */
  limited: boolean;
  onLoadMore: () => void;
}

/** Sits below a list and asks for the next page shortly before the visitor reaches it. */
export const InfiniteScroll = ({ hasNextPage, isFetching, isError, limited, onLoadMore }: Props) => {
  const { t } = useTranslation();
  const end = useRef<HTMLDivElement>(null);
  const waiting = hasNextPage && !isFetching && !isError;

  useEffect(() => {
    const element = end.current;
    if (!element || !waiting) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) onLoadMore();
    }, { rootMargin: "900px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, [waiting, onLoadMore]);

  return (
    <div ref={end}>
      <p className="sr-only" role="status">{isFetching ? t("catalog.loading") : ""}</p>
      {isError && !isFetching && <StatusMessage message={t("catalog.loadMoreError")} onRetry={() => onLoadMore()} />}
      {!hasNextPage && limited && <p className="container catalog-limit muted">{t("pagination.limit")}</p>}
    </div>
  );
};

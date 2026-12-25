import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { HiArrowLeft } from "react-icons/hi2";
import { useDispatch, useStore } from "react-redux";
import type { AppDispatch, RootState } from "@/app/store";
import { getMediaPath, useSeason, type ISeason } from "@/entities/movie";
import {
  finishWatching, isEpisodeSelection, saveWatchProgress,
  type EpisodeSelection, type PlaybackPosition, type WatchMedia,
} from "@/entities/movie/model/watchProgressSlice";
import { MovieLoading, StatusMessage } from "@/shared/ui";
import { createImageUrl } from "@/shared/utils";
import { createPlaybackTracker, getEmbedUrl, playerOrigin } from "../model/playbackProgress";

type FrameStatus = "loading" | "ready" | "error";

interface PlayerMessage {
  type?: string;
  currentTime?: unknown;
  duration?: unknown;
  source?: unknown;
  internalNavigation?: unknown;
}

interface FrameProps {
  media: WatchMedia;
  playback: PlaybackPosition;
  status: FrameStatus;
  onStatus: (status: FrameStatus) => void;
  onClose: () => void;
  onEpisodeChange?: (selection: EpisodeSelection, internal: boolean) => void;
}

const PlayerFrame = ({
  media, playback, status, onStatus, onClose, onEpisodeChange,
}: FrameProps) => {
  const { t } = useTranslation();
  const dispatch = useDispatch<AppDispatch>();
  const frame = useRef<HTMLIFrameElement>(null);
  const [attempt, setAttempt] = useState(() => ({ src: getEmbedUrl(media.id, playback), number: 0 }));
  const [tracker] = useState(() => createPlaybackTracker(
    playback,
    (sample) => dispatch(saveWatchProgress({ ...media, ...sample })),
    (episode) => dispatch(finishWatching({ id: media.id, media_type: media.media_type, episode })),
  ));

  useEffect(() => {
    const handleMessage = (event: MessageEvent<unknown>) => {
      const source = frame.current?.contentWindow;
      if (!source || event.origin !== playerOrigin || event.source !== source) return;
      if (!event.data || typeof event.data !== "object") return;
      const message = event.data as PlayerMessage;

      switch (message.type) {
        case "cinesrc:ready":
        case "cinesrc:loadedmetadata":
          onStatus("ready");
          break;
        case "cinesrc:play":
          tracker.play();
          onStatus("ready");
          break;
        case "cinesrc:pause":
          tracker.flush();
          break;
        case "cinesrc:timeupdate":
        case "cinesrc:seeked":
          tracker.update(message.currentTime, message.duration, message.type === "cinesrc:seeked");
          break;
        case "cinesrc:nextepisode":
          if (onEpisodeChange && isEpisodeSelection(message)) {
            const { season, episode, source: trigger, internalNavigation } = message;
            tracker.switchEpisode({ season, episode }, trigger === "auto" || trigger === "up-next");
            onEpisodeChange({ season, episode }, internalNavigation === true);
          }
          break;
        case "cinesrc:ended":
          tracker.end();
          break;
        case "cinesrc:close":
          onClose();
          break;
        case "cinesrc:error":
          onStatus("error");
          break;
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onClose, onEpisodeChange, onStatus, tracker]);

  useEffect(() => {
    const saveIfHidden = () => {
      if (document.visibilityState === "hidden") tracker.flush();
    };
    window.addEventListener("pagehide", tracker.flush);
    document.addEventListener("visibilitychange", saveIfHidden);
    return () => {
      window.removeEventListener("pagehide", tracker.flush);
      document.removeEventListener("visibilitychange", saveIfHidden);
      tracker.flush();
    };
  }, [tracker]);

  useEffect(() => {
    if (status !== "loading") return;
    const timer = window.setTimeout(() => onStatus("error"), 25000);
    return () => window.clearTimeout(timer);
  }, [attempt, onStatus, status]);

  if (status === "error") {
    return (
      <StatusMessage
        message={t("media.playbackError")}
        onRetry={() => {
          setAttempt((current) => ({ src: getEmbedUrl(media.id, tracker.cursor()), number: current.number + 1 }));
          onStatus("loading");
        }}
      />
    );
  }

  return (
    <iframe
      ref={frame}
      key={attempt.number}
      className="cinesrc-player"
      title={media.title}
      src={attempt.src}
      allow="autoplay; fullscreen; picture-in-picture"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      sandbox="allow-scripts allow-same-origin allow-presentation"
    />
  );
};

interface ScreenProps {
  media: WatchMedia;
  playback?: PlaybackPosition;
  frameKey?: number;
  subtitle?: string;
  /** Shown in place of the video when there is nothing to play. */
  problem?: ReactNode;
  onEpisodeChange?: (selection: EpisodeSelection, internal: boolean) => void;
  onClose: () => void;
}

const PlayerScreen = ({
  media, playback, frameKey = 0, subtitle, problem, onEpisodeChange, onClose,
}: ScreenProps) => {
  const { t } = useTranslation();
  const screen = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<FrameStatus>("loading");
  const [shownFrame, setShownFrame] = useState(frameKey);

  if (shownFrame !== frameKey) {
    setShownFrame(frameKey);
    setStatus("loading");
  }

  useEffect(() => {
    const page = document.getElementById("root");
    const opener = document.activeElement;
    const overflow = document.body.style.overflow;
    if (page) page.inert = true;
    document.body.style.overflow = "hidden";
    screen.current?.focus({ preventScroll: true });
    return () => {
      if (page) page.inert = false;
      document.body.style.overflow = overflow;
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);

  const handleKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    onClose();
  };

  const backdrop = media.backdrop_path || media.poster_path;
  const waiting = !problem && status === "loading";

  return createPortal(
    <div
      ref={screen}
      className="player-screen"
      role="dialog"
      aria-modal="true"
      aria-label={[media.title, subtitle].filter(Boolean).join(", ")}
      tabIndex={-1}
      onKeyDown={handleKeys}
    >
      {problem ?? (playback && (
        <PlayerFrame
          key={frameKey}
          media={media}
          playback={playback}
          status={status}
          onStatus={setStatus}
          onClose={onClose}
          onEpisodeChange={onEpisodeChange}
        />
      ))}
      {waiting && (
        <div className="player-loading">
          {backdrop && <img src={createImageUrl(backdrop, "w780")} alt="" />}
          <div>
            <MovieLoading inline label={t("media.loadingPlayer")} />
            <p className="player-loading-title">{media.title}</p>
            {subtitle && <p>{subtitle}</p>}
          </div>
        </div>
      )}

      {/* CineSrc draws its own back arrow in this spot once it has loaded. */}
      {(waiting || problem || status === "error") && (
        <button type="button" className="player-back" aria-label={t("media.closePlayer")} title={t("media.closePlayer")} onClick={onClose}>
          <HiArrowLeft aria-hidden="true" />
        </button>
      )}
    </div>,
    document.body,
  );
};

const EpisodePlayer = ({ media, seasons, initialPlayback, onClose }: {
  media: WatchMedia;
  seasons: ISeason[];
  initialPlayback?: PlaybackPosition;
  onClose: () => void;
}) => {
  const { t } = useTranslation();
  const [selection, setSelection] = useState(() => {
    if (initialPlayback?.episode && seasons.some((season) => season.season_number === initialPlayback.episode?.season)) {
      return { ...initialPlayback.episode, position: initialPlayback.position, revision: 0 };
    }
    const season = seasons.find((item) => item.season_number > 0) ?? seasons[0];
    return { season: season.season_number, episode: 0, position: 0, revision: 0 };
  });
  const [playing, setPlaying] = useState<PlaybackPosition>();
  const { data, isPending, isError, refetch } = useSeason(media.id, selection.season);
  const episodes = data?.episodes ?? [];
  const selectedEpisode = episodes.find((episode) => episode.episode_number === selection.episode)
    ?? episodes[0];
  const playback = playing ?? (selectedEpisode && {
    episode: { season: selection.season, episode: selectedEpisode.episode_number },
    position: selectedEpisode.episode_number === selection.episode ? selection.position : 0,
  });

  const selectEpisode = (episode: EpisodeSelection) => {
    setPlaying(undefined);
    setSelection((current) => ({ ...episode, position: 0, revision: current.revision + 1 }));
  };

  const current = { season: selection.season, episode: selectedEpisode?.episode_number ?? selection.episode };

  return (
    <PlayerScreen
      media={media}
      playback={playback}
      frameKey={selection.revision}
      subtitle={selectedEpisode && `${t("media.resumeEpisode", current)} ${selectedEpisode.name}`}
      problem={!playback && !isPending
        ? <StatusMessage message={t(isError ? "media.episodeError" : "media.noEpisodes")} onRetry={isError ? () => void refetch() : undefined} />
        : undefined}
      onEpisodeChange={(episode, internal) => {
        if (!internal) return selectEpisode(episode);
        setPlaying(playback);
        setSelection((latest) => ({ ...latest, ...episode, position: 0 }));
      }}
      onClose={onClose}
    />
  );
};

export const MediaPlayer = ({ media, seasons, resume, initialEpisode, onClose }: {
  media: WatchMedia;
  seasons: ISeason[];
  resume: boolean;
  initialEpisode?: EpisodeSelection;
  onClose: () => void;
}) => {
  const store = useStore<RootState>();
  // Take the startup position once so recording progress cannot reload the active player.
  const [saved] = useState(() => resume
    ? store.getState().watchProgress.saved.find((item) =>
        getMediaPath(item) === getMediaPath(media)
        && (!initialEpisode || (item.episode?.season === initialEpisode.season && item.episode.episode === initialEpisode.episode)))
    : undefined);

  return media.media_type === "tv"
    ? <EpisodePlayer media={media} seasons={seasons} initialPlayback={saved ?? (initialEpisode && { episode: initialEpisode, position: 0 })} onClose={onClose} />
    : <PlayerScreen media={media} playback={saved ?? { position: 0 }} onClose={onClose} />;
};

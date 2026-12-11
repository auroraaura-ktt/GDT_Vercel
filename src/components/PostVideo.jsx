import { useEffect, useRef, useState } from "react";
import { resolveApiUrl } from "../lib/api";
import "./PostVideo.css";

export default function PostVideo({ videoUrl, token, style }) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const [isInView, setIsInView] = useState(false);
  const [playbackUrl, setPlaybackUrl] = useState(null);
  const [videoReady, setVideoReady] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    if (typeof IntersectionObserver === "undefined") {
      setIsInView(true);
      return undefined;
    }

    const observer = new IntersectionObserver(([entry]) => {
      setIsInView(entry.isIntersecting && entry.intersectionRatio >= 0.5);
    }, { threshold: 0.5 });

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isInView || playbackUrl || loadError) return undefined;

    const controller = new AbortController();
    let cancelled = false;

    async function loadVideo() {
      try {
        const fileName = videoUrl.split("/").pop();
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const response = await fetch(
          resolveApiUrl(`/social/videos/${encodeURIComponent(fileName)}/playback`),
          { headers, signal: controller.signal }
        );
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(result.message || "This video is unavailable or you no longer have access to it.");
        }
        if (typeof result.url !== "string") {
          throw new Error("The video playback URL could not be created.");
        }
        if (cancelled) return;
        setVideoReady(false);
        setPlaybackUrl(resolveApiUrl(result.url));
      } catch (error) {
        if (!cancelled && error.name !== "AbortError") {
          setLoadError(error.message || "Unable to load this video.");
        }
      }
    }

    loadVideo();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [isInView, loadError, playbackUrl, retryCount, token, videoUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (!isInView) {
      video.pause();
      return;
    }

    video.muted = true;
    video.play()?.catch((error) => {
      if (error.name !== "NotAllowedError" && error.name !== "AbortError") {
        console.warn("Could not autoplay feed video:", error);
      }
    });
  }, [isInView, playbackUrl]);

  return (
    <div ref={containerRef} className="post-video-shell" style={style}>
      {playbackUrl && (
        <video
          ref={videoRef}
          src={playbackUrl}
          controls
          muted
          autoPlay={isInView}
          playsInline
          preload={isInView ? "auto" : "none"}
          aria-label="Post video"
          className="post-video-player"
          style={{ display: videoReady ? "block" : "none" }}
          onLoadedData={() => setVideoReady(true)}
          onError={() => {
            setPlaybackUrl(null);
            setVideoReady(false);
            setLoadError("Unable to start video playback.");
          }}
        />
      )}
      {(!playbackUrl || !videoReady) && (
        <div
          className={`post-video-loading${loadError ? " post-video-error" : ""}${isInView && !loadError ? " is-active" : ""}`}
          role={loadError ? "alert" : "status"}
          aria-live="polite"
        >
          <svg className="post-video-loading-icon" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="5" width="18" height="14" rx="3" />
            <path d="m10 9 5 3-5 3z" />
          </svg>
          <div className="post-video-loading-copy">
            <strong>{loadError ? "Video unavailable" : isInView ? "Loading video…" : "Video preview"}</strong>
            <span>
              {loadError
                ? "We couldn't load this video. Please try again."
                : isInView
                  ? "Preparing playback"
                  : "It will load and play when visible."}
            </span>
          </div>
          {isInView && !loadError && <span className="loading-spinner" aria-hidden="true" />}
          {loadError && (
            <button
              type="button"
              onClick={() => {
                setLoadError(null);
                setPlaybackUrl(null);
                setVideoReady(false);
                setRetryCount((current) => current + 1);
              }}
            >
              Try again
            </button>
          )}
        </div>
      )}
    </div>
  );
}

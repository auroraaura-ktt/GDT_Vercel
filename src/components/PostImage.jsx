import { useEffect, useMemo, useState } from "react";
import { resolveApiUrl } from "../lib/api";
import "./PostImage.css";

function getImageSources(values) {
  const sources = [];

  for (const value of values) {
    const raw = typeof value === "string" ? value.trim() : "";
    if (!raw) continue;

    if (/^(https?:|data:|blob:)/i.test(raw)) {
      sources.push(raw);
      continue;
    }

    let apiPath = raw.replace(/^\/api(?=\/)/, "");
    if (apiPath.startsWith("/uploads/")) {
      apiPath = `/social${apiPath}`;
    } else if (!apiPath.startsWith("/")) {
      apiPath = `/social/uploads/${encodeURIComponent(apiPath)}`;
    }

    sources.push(resolveApiUrl(apiPath), raw);
  }

  return [...new Set(sources)];
}

export default function PostImage({
  src,
  fallbackSrc,
  alt = "Post photo",
  onClick,
  className = "",
  imageClassName = "",
  style,
  imageStyle,
}) {
  const sources = useMemo(() => getImageSources([src, fallbackSrc]), [src, fallbackSrc]);
  const [sourceIndex, setSourceIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const hasSource = sourceIndex < sources.length;

  useEffect(() => {
    setSourceIndex(0);
    setLoaded(false);
  }, [src, fallbackSrc]);

  const retryImage = () => {
    setSourceIndex(0);
    setLoaded(false);
  };

  return (
    <div
      className={`post-image-shell${className ? ` ${className}` : ""}`}
      style={style}
    >
      {hasSource ? (
        <>
          {!loaded && (
            <div className="post-image-loading" role="status">
              <span className="post-image-loading-message">
                <span className="loading-spinner" aria-hidden="true" />
                Loading photo
              </span>
            </div>
          )}
          <img
            key={sources[sourceIndex]}
            src={sources[sourceIndex]}
            alt={alt}
            className={imageClassName}
            style={{ ...imageStyle, opacity: loaded ? 1 : 0 }}
            onLoad={() => setLoaded(true)}
            onError={() => setSourceIndex((current) => Math.min(current + 1, sources.length))}
            onClick={loaded ? onClick : undefined}
          />
        </>
      ) : (
        <div className="post-image-error" role="img" aria-label={`${alt} unavailable`}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <circle cx="8.5" cy="9" r="1.5" />
            <path d="m4 17 5-5 3 3 2-2 6 5" />
          </svg>
          <span>Photo unavailable</span>
          <button type="button" onClick={retryImage}>Try again</button>
        </div>
      )}
    </div>
  );
}

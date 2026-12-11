export function getVideoDuration(file) {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const objectUrl = URL.createObjectURL(file);
    const cleanUp = () => {
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute("src");
    };

    video.preload = "metadata";
    video.onloadedmetadata = () => {
      const duration = video.duration;
      cleanUp();
      if (Number.isFinite(duration)) {
        resolve(duration);
      } else {
        reject(new Error("This video has no valid duration."));
      }
    };
    video.onerror = () => {
      cleanUp();
      reject(new Error("This video could not be read."));
    };
    video.src = objectUrl;
  });
}

export function getVideoFileType(file) {
  const extension = String(file?.name || "").match(/\.(mp4|webm)$/i)?.[1]?.toLowerCase();
  const extensionType = extension ? `video/${extension}` : null;
  const fileType = String(file?.type || "").split(";")[0].toLowerCase();

  if (fileType === extensionType) return fileType;
  if ((!fileType || fileType === "application/octet-stream") && extensionType) return extensionType;
  return null;
}

export function isVideoFile(file) {
  return String(file?.type || "").startsWith("video/") || /\.(mp4|webm|mov)$/i.test(file?.name || "");
}

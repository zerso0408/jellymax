import type { BackgroundDownloaderModuleType } from "./BackgroundDownloader.types";

// The web build has no background downloads and no file system to keep them
// in. Starting one is refused; everything that only reads or cancels answers
// "nothing there", so the download provider loads with an empty list.
const unavailable = () =>
  Promise.reject(new Error("Downloads are not available on web."));

const BackgroundDownloaderModule: BackgroundDownloaderModuleType = {
  startDownload: unavailable,
  enqueueDownload: unavailable,
  cancelDownload: () => {},
  cancelQueuedDownload: () => {},
  cancelAllDownloads: () => {},
  pauseDownload: async () => "failed",
  resumeDownload: unavailable,
  cancelPausedDownload: async () => {},
  restorePausedDownload: () => {},
  getActiveDownloads: async () => [],
  addListener: () => ({ remove: () => {} }),
};

export default BackgroundDownloaderModule;

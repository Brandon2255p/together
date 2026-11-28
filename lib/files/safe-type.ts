// What type a decrypted file's Blob may carry. A blob: URL has the app's origin, so a Blob typed text/html or
// image/svg+xml would run its script as the app (and read the session) when it's opened in a tab. The type comes from
// the file's row, which any member can set, so it's never trusted: only types that can't run script are kept.

/** the type for anything else: a browser downloads it rather than showing it */
export const DOWNLOAD_ONLY = "application/octet-stream";

const VIEWABLE = new Set([
  "application/pdf",
  "text/plain",
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/avif",
  "image/bmp",
  "image/heic",
  "image/heif",
]);

/** audio and video can't run script, whatever the subtype */
const MEDIA = /^(audio|video)\/[a-z0-9][a-z0-9.+-]*$/;

/** "Text/Plain; charset=utf-8" → "text/plain" */
function essence(mimeType: string): string {
  return (mimeType.split(";")[0] ?? "").trim().toLowerCase();
}

/** the file's type when it's safe to show on the app's origin, else application/octet-stream */
export function safeBlobType(mimeType: string): string {
  const type = essence(mimeType);
  return VIEWABLE.has(type) || MEDIA.test(type) ? type : DOWNLOAD_ONLY;
}

/** whether "Open" may show the file in a tab (anything else is downloaded) */
export function canOpenInTab(mimeType: string): boolean {
  return safeBlobType(mimeType) !== DOWNLOAD_ONLY;
}

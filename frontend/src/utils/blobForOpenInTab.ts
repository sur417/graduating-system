/** If the server sent octet-stream, set a MIME from the filename so a new tab can preview or offer open-in-browser. */
export function blobForOpenInTab(blob: Blob, filename: string): Blob {
  if (blob.type && blob.type !== "application/octet-stream") return blob;
  const lower = filename.toLowerCase();
  const ext = lower.match(/\.[^.]+$/)?.[0];
  const types: Record<string, string> = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".txt": "text/plain",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xls": "application/vnd.ms-excel",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".ppt": "application/vnd.ms-powerpoint",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".zip": "application/zip",
  };
  const t = ext && types[ext];
  return t ? new Blob([blob], { type: t }) : blob;
}

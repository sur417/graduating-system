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

const REVOKE_MS = 120_000;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Open file in a new browser tab after async download.
 * Opens `about:blank` synchronously (user gesture) so the popup is not blocked.
 * After the blob is ready, loads it via an iframe inside the new window — assigning
 * `window.location` to a blob URL often fails or sticks on "Loading" after `document.write`.
 */
export async function openBlobInNewTab(loadBlob: () => Promise<Blob>, filename: string): Promise<void> {
  const w = window.open("about:blank", "_blank");
  if (w) {
    try {
      w.opener = null;
    } catch {
      // ignore if not assignable
    }
    try {
      const doc = w.document;
      doc.open();
      doc.write(
        "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>…</title></head>" +
          "<body style=\"font-family:system-ui,sans-serif;padding:1rem;margin:0\"><p>Loading…</p></body></html>"
      );
      doc.close();
    } catch {
      // ignore
    }
  }

  let objectUrl: string | null = null;
  try {
    const raw = await loadBlob();
    const blob = blobForOpenInTab(raw, filename);
    objectUrl = URL.createObjectURL(blob);

    if (w && !w.closed) {
      const safeTitle = escapeHtml(filename);
      const doc = w.document;
      doc.open();
      doc.write(
        "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>" +
          safeTitle +
          "</title>" +
          "<style>html,body{margin:0;height:100%;overflow:hidden}" +
          "iframe{border:0;width:100%;height:100vh;display:block}</style></head><body>" +
          '<iframe src="' +
          objectUrl.replace(/"/g, "") +
          '" title="' +
          safeTitle +
          '"></iframe></body></html>'
      );
      doc.close();
    } else {
      const a = document.createElement("a");
      a.href = objectUrl;
      a.target = "_blank";
      a.rel = "noreferrer";
      a.click();
    }

    window.setTimeout(() => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }, REVOKE_MS);
  } catch (e) {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (w && !w.closed) {
      try {
        w.document.body.innerHTML =
          "<p style=\"font-family:system-ui,sans-serif;padding:1rem;color:#c44\">Could not open file.</p>";
      } catch {
        // ignore
      }
    }
    throw e;
  }
}

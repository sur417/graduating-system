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

function errorMessage(e: unknown): string {
  if (e instanceof Error && e.message) return e.message;
  return "Could not open file.";
}

function showErrorPage(w: Window, message: string) {
  const safe = escapeHtml(message);
  try {
    const d = w.document;
    d.open();
    d.write(
      "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>Error</title></head>" +
        "<body style=\"font-family:system-ui,sans-serif;padding:1rem;margin:0\">" +
        "<p style=\"color:#c44;max-width:42rem;word-break:break-word\">" +
        safe +
        "</p></body></html>"
    );
    d.close();
  } catch {
    try {
      w.document.body.innerHTML =
        "<p style=\"font-family:system-ui,sans-serif;padding:1rem;color:#c44\">" + safe + "</p>";
    } catch {
      // ignore
    }
  }
}

/**
 * Open file in a new browser tab after async download.
 * Opens `about:blank` synchronously (user gesture) so the popup is not blocked.
 * Prefers an iframe for PDF/images; falls back to navigating the tab to the blob URL.
 */
export async function openBlobInNewTab(loadBlob: () => Promise<Blob>, filename: string): Promise<void> {
  const w = window.open("about:blank", "_blank");
  if (w) {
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
      const src = objectUrl.replace(/"/g, "");

      let usedIframe = false;
      try {
        const doc = w.document;
        doc.open();
        doc.write(
          "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>" +
            safeTitle +
            "</title>" +
            "<style>html,body{margin:0;height:100%;overflow:hidden}" +
            "iframe{border:0;width:100%;height:100vh;display:block}</style></head><body>" +
            '<iframe src="' +
            src +
            '" title="' +
            safeTitle +
            '"></iframe></body></html>'
        );
        doc.close();
        usedIframe = true;
      } catch {
        usedIframe = false;
      }

      if (!usedIframe) {
        try {
          w.location.replace(objectUrl);
        } catch {
          URL.revokeObjectURL(objectUrl);
          objectUrl = null;
          throw new Error("Could not display the file in this browser tab.");
        }
      }

      try {
        w.opener = null;
      } catch {
        // ignore
      }
    } else {
      const a = document.createElement("a");
      a.href = objectUrl;
      a.target = "_blank";
      a.rel = "noreferrer";
      a.click();
    }

    if (objectUrl) {
      const urlToRevoke = objectUrl;
      window.setTimeout(() => URL.revokeObjectURL(urlToRevoke), REVOKE_MS);
    }
  } catch (e) {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    const msg = errorMessage(e);
    if (w && !w.closed) {
      showErrorPage(w, msg);
    }
    throw e;
  }
}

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

/** Long enough for large PDFs to load before revoking the blob URL. */
const REVOKE_MS = 300_000;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}

function errorMessage(e: unknown): string {
  if (e instanceof Error && e.message) return e.message;
  return "Could not open file.";
}

/** Browsers rarely preview these inline; a bare blob tab looks empty — show a short page with a download link. */
function isDownloadOnlyExtension(filename: string): boolean {
  return /\.(docx?|xls|xlsx|ppt|pptx|zip|rar|7z)$/i.test(filename);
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
 * Does not write a "Loading" document first — that breaks navigating the tab to a blob URL in Chrome.
 * Navigates the whole tab to the blob URL (built-in PDF viewer, images, etc.); iframe only as fallback.
 */
export async function openBlobInNewTab(loadBlob: () => Promise<Blob>, filename: string): Promise<void> {
  const w = window.open("about:blank", "_blank");

  let objectUrl: string | null = null;
  try {
    const raw = await loadBlob();
    if (raw.size === 0) {
      throw new Error("The file is empty (0 bytes).");
    }
    const blob = blobForOpenInTab(raw, filename);
    objectUrl = URL.createObjectURL(blob);

    if (w && !w.closed) {
      const safeTitle = escapeHtml(filename);
      const srcAttr = objectUrl.replace(/"/g, "");
      const downloadAttr = escapeAttr(filename);

      if (isDownloadOnlyExtension(filename)) {
        const doc = w.document;
        doc.open();
        doc.write(
          "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>" +
            safeTitle +
            "</title></head><body style=\"font-family:system-ui,sans-serif;padding:1.25rem;line-height:1.5;max-width:40rem\">" +
            "<p>This file type cannot be previewed in the browser. Use <strong>Download</strong> on the submissions page, or save from the link below.</p>" +
            "<p><a href=\"" +
            srcAttr +
            "\" download=\"" +
            downloadAttr +
            "\" style=\"color:#06c\">Save file</a></p></body></html>"
        );
        doc.close();
      } else {
        let ok = false;
        try {
          w.location.replace(objectUrl);
          ok = true;
        } catch {
          ok = false;
        }

        if (!ok) {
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
                srcAttr +
                '" title="' +
                safeTitle +
                '"></iframe></body></html>'
            );
            doc.close();
          } catch {
            URL.revokeObjectURL(objectUrl);
            objectUrl = null;
            throw new Error("Could not display the file in this browser tab.");
          }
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

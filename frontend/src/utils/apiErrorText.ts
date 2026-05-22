import type { TFunction } from "i18next";

/** Map errors from `api.ts` (e.g. FETCH_NETWORK) to localized UI text. */
export function apiErrorText(err: unknown, t: TFunction): string {
  const m = err instanceof Error ? err.message : String(err);
  if (m === "FETCH_NETWORK") return t("login.fetchNetwork");
  return m || "Error";
}

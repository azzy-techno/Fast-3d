import { lang } from "./state";

const COMPANY = "https://fast-arabia.com/";
const BASE = import.meta.env.BASE_URL;
/** The website this tour is published inside: ".../Fast-3d/3d/" belongs to ".../Fast-3d/". Null when the tour stands alone. */
const SITE = BASE.endsWith("/3d/") ? BASE.slice(0, -"3d/".length) : null;

type LinkProps = { href: string; target?: string; rel?: string };

/**
 * Link attributes for a page of the company website, in the visitor's language. Inside the website it opens in the
 * same tab, so Back returns to the same floor. The group companies' own pages only exist on the company domain.
 */
export function site(url: string): LinkProps {
  const path = url.startsWith(COMPANY) ? url.slice(COMPANY.length) : null;
  const away = { target: "_blank", rel: "noopener" };
  if (!SITE || path === null || /^fast-(trading|link)\//.test(path)) return { href: url, ...away };
  if (path.startsWith("assets/")) return { href: SITE + path, ...away };
  return { href: SITE + (lang.value === "ar" ? "ar/" : "") + path };
}

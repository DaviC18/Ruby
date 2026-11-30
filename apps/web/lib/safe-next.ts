// Only same-origin paths, so ?next= cannot redirect off-site. Defense in depth:
// 1. The raw value must be one "/" followed by a char other than "/" or "\",
//    with no ASCII control char (the URL parser strips tab/newline) and no
//    backslash anywhere (browsers read "\" as "/").
// 2. It must resolve on a fixed base's origin (catches "https:", "javascript:").
// 3. The normalized pathname must not start with "//" or "/\": dot-segment
//    removal turns "/..//host" into "//host", which is protocol-relative.
// A fixed base keeps this pure and render-safe; only path, query and hash are used.
const NEXT_BASE = "http://ruby.invalid";
// biome-ignore lint/suspicious/noControlCharactersInRegex: rejecting control chars is the point.
const UNSAFE_CHARS = /[\u0000-\u001F\u007F\\]/;

export function safeNext(next: string | string[] | null | undefined) {
  if (typeof next !== "string") return null;
  if (!/^\/[^/\\]/.test(next) || UNSAFE_CHARS.test(next)) return null;
  try {
    const url = new URL(next, NEXT_BASE);
    if (url.origin !== NEXT_BASE) return null;
    if (/^\/[/\\]/.test(url.pathname)) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

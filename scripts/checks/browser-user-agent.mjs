/**
 * The one browser User-Agent every networked check sends.
 *
 * Three scripts each carried their own copy (Chrome 126, 131 and 143). On
 * 2026-12-18 the Chrome 126 one in check-external-links.mjs stopped working:
 * 2enews.com reset the HTTP/2 stream and 2esymposium.com and bridges.edu
 * failed the same way, so the checker reported three live sites as dead. The
 * same request with a current Chrome version answered 200. Sites behind a
 * WAF refuse browser versions that no real visitor runs any more, so a
 * stale copy breaks quietly, one host at a time.
 *
 * Keep this at a current stable Chrome. external-links-contract fails on any
 * script under scripts/ that writes its own Chrome User-Agent instead of
 * importing this one.
 */
export const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

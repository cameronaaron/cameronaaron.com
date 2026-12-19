import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { policyProblems } from '../generate/generate-content-security-policy.mjs';

const root = process.cwd();
const outDir = resolve(root, 'out');

const requiredOutputFiles = [
  'index.html',
  'capstone.html',
  'credentials.html',
  'internet.html',
  'bridging-transitions.html',
  'sw.js',
];

// Asset sizes are informational by owner decision (September 2026).
// This script retains its command path for hook/CI compatibility. Only build
// integrity failures block release; design choices have no fixed byte ceiling.

const imageExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.ico', '.avif']);

// Next's own next/dist/build/polyfills/polyfill-module.js ships unconditionally
// to every browser regardless of the browserslist target (vercel/next.js#86785)
// — worked around via `pnpm patch` (patches/next@*.patch), which empties that
// file at the source, so the bundler has nothing to inline. This fingerprint
// is the exact literal source of the `String.trimStart` shim from that file;
// it doesn't appear in application code or in real third-party polyfill
// libraries (e.g. core-js implements trimStart differently), so a match here
// means the patch silently stopped applying — most likely because a `next`
// version bump left `patchedDependencies` pointing at a version that's no
// longer installed. Scoped to non-`noModule` scripts only; the `noModule`
// chunk is patched to zero bytes and guarded separately below (a pre-ES-module
// browser can't parse this site's ES2017+ chunks anyway, so its polyfills
// defended a runtime that could never start — see ENGINEERING-STANDARDS §9.2).
const LEGACY_POLYFILL_FINGERPRINT = '"trimStart"in String.prototype||(String.prototype.trimStart=String.prototype.trimLeft)';

function findModernScriptChunks(htmlFiles) {
  const chunks = new Set();
  const scriptTagPattern = /<script\b[^>]*>/gi;
  const srcPattern = /\bsrc="([^"]+)"/;

  for (const htmlFile of htmlFiles) {
    const html = readFileSync(htmlFile, 'utf8');
    for (const tag of html.matchAll(scriptTagPattern)) {
      const [tagText] = tag;
      if (/\bnoModule\b/i.test(tagText)) continue;
      const srcMatch = srcPattern.exec(tagText);
      if (srcMatch && srcMatch[1].startsWith('/_next/static/chunks/')) {
        chunks.add(srcMatch[1]);
      }
    }
  }

  return chunks;
}

function walkFiles(dirPath) {
  const entries = readdirSync(dirPath, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(fullPath));
      continue;
    }
    files.push(fullPath);
  }

  return files;
}

function summarizeTextAssets(files) {
  let totalBytes = 0;
  let totalGzipBytes = 0;
  let maxBytes = 0;
  let maxGzipBytes = 0;
  let maxFile = '';
  let maxGzipFile = '';

  for (const file of files) {
    const buffer = readFileSync(file);
    const size = buffer.length;
    const gzipSize = gzipSync(buffer, { level: 9 }).length;

    totalBytes += size;
    totalGzipBytes += gzipSize;

    if (size > maxBytes) {
      maxBytes = size;
      maxFile = file;
    }

    if (gzipSize > maxGzipBytes) {
      maxGzipBytes = gzipSize;
      maxGzipFile = file;
    }
  }

  return {
    totalBytes,
    totalGzipBytes,
    maxBytes,
    maxGzipBytes,
    maxFile,
    maxGzipFile,
  };
}

function summarizeBinaryAssets(files) {
  let totalBytes = 0;
  let maxBytes = 0;
  let maxFile = '';

  for (const file of files) {
    const size = statSync(file).size;
    totalBytes += size;

    if (size > maxBytes) {
      maxBytes = size;
      maxFile = file;
    }
  }

  return {
    totalBytes,
    maxBytes,
    maxFile,
  };
}

function formatBytes(bytes) {
  return `${bytes.toLocaleString()} bytes`;
}

if (!existsSync(outDir)) {
  console.error('Build integrity checks failed:');
  console.error('- Build output directory "out" not found. Run "npm run build" first.');
  process.exit(1);
}

const errors = [];

for (const relativePath of requiredOutputFiles) {
  const absolutePath = resolve(outDir, relativePath);
  if (!existsSync(absolutePath)) {
    errors.push(`Required output file is missing: out/${relativePath}`);
  }
}

const allOutFiles = walkFiles(outDir);

const htmlFiles = allOutFiles.filter((file) => file.endsWith('.html'));
const jsFiles = allOutFiles.filter((file) => file.endsWith('.js'));
const cssFiles = allOutFiles.filter((file) => file.endsWith('.css'));
const imageFiles = allOutFiles.filter((file) => imageExtensions.has(extname(file).toLowerCase()));

const htmlMetrics = summarizeTextAssets(htmlFiles);
const jsMetrics = summarizeTextAssets(jsFiles);
const cssMetrics = summarizeTextAssets(cssFiles);
const imageMetrics = summarizeBinaryAssets(imageFiles);

const homeHtmlPath = resolve(outDir, 'index.html');
const modernScriptChunks = findModernScriptChunks(htmlFiles);
for (const chunkSrc of modernScriptChunks) {
  const chunkPath = resolve(outDir, chunkSrc.replace(/^\//, ''));
  if (!existsSync(chunkPath)) continue;
  const chunkContent = readFileSync(chunkPath, 'utf8');
  if (chunkContent.includes(LEGACY_POLYFILL_FINGERPRINT)) {
    errors.push(
      `Legacy polyfill shipped to modern browsers: ${chunkSrc} contains Next's unconditional ` +
        `polyfill-module.js (vercel/next.js#86785). The pnpm patch (patches/next@*.patch) that ` +
        `strips it has stopped applying — check "next"'s resolved version against ` +
        `pnpm-workspace.yaml's patchedDependencies key and re-run "pnpm patch next@<version>".`,
    );
  }
}

// Every page must carry the Content-Security-Policy the build stamps into it,
// and that policy must still describe the page. Read from /out because that
// is where the two can part ways: a build that ran `next build` without the
// stamping step ships no policy at all (the site still works, so nothing else
// notices), and anything that edits an inline script after its hash was taken
// ships a page whose own policy blocks it.
for (const htmlFile of htmlFiles) {
  for (const problem of policyProblems(readFileSync(htmlFile, 'utf8'))) {
    errors.push(
      `Content-Security-Policy: out/${relative(outDir, htmlFile)} — ${problem}. ` +
        'next.config.mjs must name scripts/generate/generate-content-security-policy.mjs as `adapterPath` so ' +
        '`next build` stamps each page, and nothing may rewrite the HTML afterwards.',
    );
  }
}

// An image preload is fetched by every viewport that reads the page. One
// without a `media` scope beside a <picture> that serves phones a different
// file makes a phone download both. next/image's `priority` prop emits exactly
// that, and the home page shipped it until 2026-12 (the same defect §9.2
// records for `Link:` headers, arriving by a different door).
for (const htmlFile of htmlFiles) {
  const html = readFileSync(htmlFile, 'utf8');
  for (const [link] of html.matchAll(/<link\b[^>]*\brel="preload"[^>]*>/gi)) {
    if (/\bas="image"/i.test(link) && !/\bmedia="/i.test(link)) {
      errors.push(
        `Unscoped image preload: out/${relative(outDir, htmlFile)} has ${link} — every viewport downloads it, ` +
          'including ones whose <picture> source is a different file. Drop the preload (an <img> in the server ' +
          'HTML needs only fetchPriority="high") or scope it with media=.',
      );
    }
  }
}

// Content waiting for its entrance must be hidden, not nearly hidden. An
// opacity of 0.00x counts as painted, and accessibility tooling then reads the
// element as visible text at no contrast: framer-motion 15 did exactly this to
// 183 elements and Lighthouse accessibility fell to 0.97 (2026-12-05). That
// library is gone; the check stays because any script or library can do it.
for (const htmlFile of htmlFiles) {
  const nearlyHidden = readFileSync(htmlFile, 'utf8').match(/style="[^"]*opacity:\s*0\.00\d*[^"]*"/g) ?? [];
  if (nearlyHidden.length > 0) {
    errors.push(
      `Nearly-hidden content: out/${relative(outDir, htmlFile)} has ${nearlyHidden.length} element(s) rendered at ` +
        `${/opacity:\s*0\.00\d*/.exec(nearlyHidden[0])[0]} — accessibility tooling treats them as visible text with no ` +
        'contrast. Start hidden content at exactly opacity 0, or better, leave it visible and let a CSS ' +
        'entrance (`.reveal`) animate it.',
    );
  }
}

// The home page's element count, against the ceiling Lighthouse asserts in
// CI (`dom-size` in lighthouserc.json, read here so there is one number).
// Lighthouse ran only in CI, so a section that grew the page past it was
// first caught after the push had deployed (2026-12-19: 3,926 elements, the
// Merged Upstream redesign). The built HTML counts a little higher than
// Lighthouse does after hydration (4,001 vs 3,926 on that build), so this
// errs strict: it fails before CI would, never after.
// The ceiling is this repository's, read from beside the script, whichever
// build directory it is pointed at.
const lighthouseConfigPath = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'lighthouserc.json');
const domCeiling = JSON.parse(readFileSync(lighthouseConfigPath, 'utf8')).ci.assert.assertions['dom-size'][1]
  .maxNumericValue;
const homeHtml = readFileSync(homeHtmlPath, 'utf8').replace(/<noscript[^>]*>[\s\S]*?<\/noscript>/g, '<noscript></noscript>');
const homeElements = (homeHtml.match(/<[a-zA-Z][a-zA-Z0-9-]*[\s>/]/g) ?? []).length;
if (homeElements > domCeiling) {
  errors.push(
    `DOM size: out/index.html has ${homeElements} elements, over the ${domCeiling} Lighthouse asserts in CI ` +
      '(lighthouserc.json `dom-size`). Cut elements (one SVG path beats five shapes; drop wrapper elements) ' +
      'rather than raising the ceiling.',
  );
}

// A scroll-driven animation measures the nearest scroll container, and
// `overflow: hidden`, `auto` and `scroll` all make one. Put a `.reveal` (or a
// skill-bar fill) inside one and its timeline is that box, not the page: every
// skill bar stopped at 11% for exactly this reason (2026-12-05), and nothing
// but a browser shows it. `overflow: clip` clips without the side effect.
// The classes that make a scroll container are read from the built CSS, so a
// Tailwind utility and a hand-written rule are caught alike.
const SCROLL_DRIVEN_CLASSES = ['reveal', 'skill-bar-fill', 'experience-timeline-fill'];
const scrollContainerClasses = new Set();
for (const cssFile of cssFiles) {
  const css = readFileSync(cssFile, 'utf8');
  // Split, not a regex over the whole file: a selector pattern that has to
  // backtrack is quadratic on a large stylesheet.
  for (const rule of css.split('}')) {
    const parts = rule.split('{');
    if (parts.length < 2) continue;
    const body = parts[parts.length - 1];
    const selectors = parts[parts.length - 2];
    if (!/(?:^|;)\s*overflow(?:-[xy])?\s*:\s*(?:hidden|auto|scroll)\b/.test(body)) continue;
    for (const selector of selectors.split(',')) {
      const single = /^\s*\.((?:\\.|[\w-])+)\s*$/.exec(selector);
      if (single) scrollContainerClasses.add(single[1].replace(/\\(.)/g, '$1'));
    }
  }
}
const VOID_ELEMENTS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
for (const htmlFile of htmlFiles) {
  const html = readFileSync(htmlFile, 'utf8').replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, '');
  const stack = [];
  const trapped = new Set();
  for (const [, closing, name, attributes] of html.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*)>/g)) {
    const tag = name.toLowerCase();
    if (closing) {
      const at = stack.findLastIndex((entry) => entry.tag === tag);
      if (at !== -1) stack.length = at;
      continue;
    }
    const classes = (/\bclass="([^"]*)"/.exec(attributes)?.[1] ?? '').split(/\s+/).filter(Boolean);
    const animated = classes.find((cls) => SCROLL_DRIVEN_CLASSES.includes(cls));
    if (animated) {
      const clipper = stack.findLast((entry) => entry.scrolls);
      if (clipper) trapped.add(`.${animated} inside <${clipper.tag} class="…${clipper.scrolls}…">`);
    }
    if (VOID_ELEMENTS.has(tag) || attributes.trimEnd().endsWith('/')) continue;
    stack.push({ tag, scrolls: classes.find((cls) => scrollContainerClasses.has(cls)) });
  }
  for (const description of trapped) {
    errors.push(
      `Scroll animation in a scroll container: out/${relative(outDir, htmlFile)} has ${description} — its ` +
        'view timeline measures that box instead of the page, so it never finishes. Clip the ancestor with ' +
        '`overflow: clip` (Tailwind `overflow-clip`), or move the animated element outside it.',
    );
  }
}

// A page must ship its content, not a placeholder and a promise. A Suspense
// boundary (an app/loading.tsx is one around every page) makes React stream
// the real content into a `<div hidden id="S:0">` and swap it in later with an
// inline script, which it also throttles to 300ms after the first paint. A
// static export has nothing to wait for, so the boundary only costs: until
// 2026-12-05 every page painted a "Loading..." spinner first, the largest
// paint came 314ms later on a throttled phone (1992 → 1678ms without it), and
// a page transition captured the half-built page.
for (const htmlFile of htmlFiles) {
  const deferred = readFileSync(htmlFile, 'utf8').match(/<div hidden id="S:\d+">/g) ?? [];
  if (deferred.length > 0) {
    errors.push(
      `Streamed content: out/${relative(outDir, htmlFile)} ships ${deferred.length} hidden segment(s) for React to swap in ` +
        'after the first paint — a Suspense boundary (app/**/loading.tsx, or <Suspense> around server content) ' +
        'is showing its fallback first. Remove the boundary; a static page has nothing to wait for.',
    );
  }
}

// A view-transition-name must be unique on its page. Two elements with the
// same name and the browser skips the whole transition between pages: no
// error, no warning, only an instant swap where a morph should be. The names
// are set by classes, so a component rendered twice (a card in a list) would
// carry its name twice. The classes are read from the built CSS.
const transitionNameClasses = new Set();
for (const cssFile of cssFiles) {
  for (const rule of readFileSync(cssFile, 'utf8').split('}')) {
    const parts = rule.split('{');
    if (parts.length < 2) continue;
    if (!/(?:^|;)\s*view-transition-name\s*:\s*(?!none\b|auto\b|match-element\b)[\w-]+/.test(parts[parts.length - 1])) continue;
    for (const selector of parts[parts.length - 2].split(',')) {
      const single = /^\s*\.((?:\\.|[\w-])+)\s*$/.exec(selector);
      if (single) transitionNameClasses.add(single[1].replace(/\\(.)/g, '$1'));
    }
  }
}
for (const htmlFile of htmlFiles) {
  const html = readFileSync(htmlFile, 'utf8').replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, '');
  const counts = new Map();
  for (const [, classList] of html.matchAll(/<[a-zA-Z][\w-]*\b[^>]*?\bclass="([^"]*)"/g)) {
    for (const cls of classList.split(/\s+/)) {
      if (transitionNameClasses.has(cls)) counts.set(cls, (counts.get(cls) ?? 0) + 1);
    }
  }
  for (const [cls, count] of counts) {
    if (count > 1) {
      errors.push(
        `Duplicate view-transition-name: out/${relative(outDir, htmlFile)} has ${count} elements with .${cls} — ` +
          'the browser skips the whole page transition when a name repeats. Give the name to one element per page.',
      );
    }
  }
}

// §9.1 shipped-artifact checks: these assert what the build EMITTED, not what
// the source intended. Each exists because intent and emission disagreed once:
// next/image's `priority` prop emits no fetchpriority under `unoptimized`
// static export, and a `next` bump can silently drop the patch that empties
// the 112KB noModule legacy bundle.
if (existsSync(homeHtmlPath)) {
  const homeHtml = readFileSync(homeHtmlPath, 'utf8');

  if (!/<img[^>]*fetchPriority="high"[^>]*profile-hero|<img[^>]*profile-hero[^>]*fetchPriority="high"/i.test(homeHtml)) {
    errors.push(
      'LCP priority lost: out/index.html has no fetchpriority="high" on the hero profile image — ' +
        'the LCP image is queueing at default priority behind the async-script wave. ' +
        'ProfileImage.tsx must pass fetchPriority explicitly (next/image `priority` alone does not emit it here).',
    );
  }

  if (!/<script type="speculationrules">[^<]*"prefetch"/.test(homeHtml) || !/<script type="speculationrules">[^<]*"prerender"/.test(homeHtml)) {
    errors.push(
      'Speculation Rules missing from out/index.html — instant subpage navigation is off. ' +
        'The root layout must render SPECULATION_RULES (src/data/metadata.ts) as a type="speculationrules" script.',
    );
  }

  for (const tag of homeHtml.matchAll(/<script\b[^>]*>/gi)) {
    if (!/\bnoModule\b/i.test(tag[0])) continue;
    const srcMatch = /\bsrc="([^"]+)"/.exec(tag[0]);
    if (!srcMatch) continue;
    const noModulePath = resolve(outDir, srcMatch[1].replace(/^\//, ''));
    if (existsSync(noModulePath) && statSync(noModulePath).size > 0) {
      errors.push(
        `noModule legacy bundle came back: ${srcMatch[1]} is ${statSync(noModulePath).size} bytes (expected 0). ` +
          `The pnpm patch emptying polyfill-nomodule.js stopped applying — re-cut it for the installed next version.`,
      );
    }
  }
}

// Font preloads are high-priority requests in the first wave, so each one must
// be a file the page's CSS can use, and only routes that paint the font in
// their first viewport may ask for it. All six routes once preloaded two
// accent fonts (64KB) through the root layout while only the home page painted
// them above the fold (measured 2026-10-03). Accent fonts are now hinted per
// route by src/app/font-preloads.ts, whose hard-coded content-hashed names go
// stale on a font or next/font update; the first check below catches that.
const ROUTES_PAINTING_ACCENT_FONTS = {
  'index.html': ['Newsreader'],
  'nursing.html': ['Newsreader'],
  'capstone.html': ['Newsreader'],
  'credentials.html': ['Newsreader'],
  'internet.html': ['Newsreader'],
};
const BODY_FONT_FAMILY = 'Atkinson Hyperlegible Next';
const fontFamilyByFile = new Map();
for (const cssFile of cssFiles) {
  for (const [, block] of readFileSync(cssFile, 'utf8').matchAll(/@font-face\{([^}]*)\}/g)) {
    const family = /font-family:\s*([^;]+)/.exec(block)?.[1].replace(/["']/g, '').trim();
    for (const [, url] of block.matchAll(/url\(([^)]+)\)/g)) {
      fontFamilyByFile.set(url.replace(/["']/g, '').split('/').pop(), family);
    }
  }
}
for (const htmlFile of htmlFiles) {
  const relativePath = relative(outDir, htmlFile);
  const allowed = new Set([BODY_FONT_FAMILY, ...(ROUTES_PAINTING_ACCENT_FONTS[relativePath] ?? [])]);
  for (const tag of readFileSync(htmlFile, 'utf8').matchAll(/<link rel="preload"[^>]*as="font"[^>]*>/g)) {
    const href = /href="([^"]+)"/.exec(tag[0])?.[1] ?? '';
    const fileName = href.split('/').pop();
    const family = fontFamilyByFile.get(fileName);
    if (!existsSync(resolve(outDir, href.replace(/^\//, ''))) || family === undefined) {
      const emitted = [...fontFamilyByFile].map(([file, fam]) => `${fam} → /_next/static/media/${file}`).join('; ');
      errors.push(
        `out/${relativePath} preloads ${href}, which no built @font-face uses — the browser fetches it and ` +
          `throws it away. If a font or next/font update renamed it, update src/app/font-preloads.ts. Emitted: ${emitted}`,
      );
    } else if (!allowed.has(family)) {
      errors.push(
        `out/${relativePath} preloads ${family}, which it does not paint in its first viewport. ` +
          'Keep accent-font preloads route-scoped (src/app/font-preloads.ts), or add the route to ' +
          'ROUTES_PAINTING_ACCENT_FONTS after measuring that it paints the font above the fold.',
      );
    }
  }
}

// Every emitted page must describe itself in its own <head>. The 404 once
// inherited the root layout's homepage <title> and `index, follow` robots tags
// alongside the `noindex` Next injects for not-found — two contradictory crawl
// directives in one document, and a tab titled as the homepage. Swept across
// every HTML file so the next special page that inherits root metadata is
// caught too, not just the 404.
const homeTitle = existsSync(homeHtmlPath)
  ? /<title>([^<]*)<\/title>/.exec(readFileSync(homeHtmlPath, 'utf8'))?.[1]
  : undefined;
for (const htmlFile of htmlFiles) {
  if (htmlFile === homeHtmlPath) continue;
  const html = readFileSync(htmlFile, 'utf8');
  const relativePath = relative(outDir, htmlFile);
  const title = /<title>([^<]*)<\/title>/.exec(html)?.[1];
  if (homeTitle !== undefined && title === homeTitle) {
    errors.push(
      `out/${relativePath} reuses the homepage <title> "${homeTitle}" — the page inherited root ` +
        'metadata instead of exporting its own `metadata.title`.',
    );
  }
  for (const name of ['robots', 'googlebot']) {
    const directives = [...html.matchAll(new RegExp(`<meta name="${name}" content="([^"]*)"`, 'gi'))].map((m) => m[1]);
    const saysNoindex = directives.some((content) => /\bnoindex\b/i.test(content));
    const saysIndex = directives.some((content) => /(^|[\s,])index\b/i.test(content));
    if (saysNoindex && saysIndex) {
      errors.push(
        `out/${relativePath} carries contradictory <meta name="${name}"> directives ` +
          `(${directives.map((d) => `"${d}"`).join(' vs ')}) — the page must export its own \`metadata.robots\`.`,
      );
    }
  }
}

if (errors.length > 0) {
  console.error('Build integrity checks failed:');
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exit(1);
}

console.log('Build integrity checks passed.');
console.log('Asset sizes (informational; no byte limits):');
console.log(`- HTML total: ${formatBytes(htmlMetrics.totalBytes)} (gzip ${formatBytes(htmlMetrics.totalGzipBytes)})`);
console.log(`- JS total: ${formatBytes(jsMetrics.totalBytes)} (gzip ${formatBytes(jsMetrics.totalGzipBytes)})`);
console.log(`- CSS total: ${formatBytes(cssMetrics.totalBytes)} (gzip ${formatBytes(cssMetrics.totalGzipBytes)})`);
console.log(`- Images total: ${formatBytes(imageMetrics.totalBytes)}`);

for (const [label, metrics] of [['HTML', htmlMetrics], ['JS', jsMetrics], ['CSS', cssMetrics]]) {
  console.log(`- Largest ${label}: ${formatBytes(metrics.maxBytes)} (${relative(root, metrics.maxFile)}); largest gzip ${formatBytes(metrics.maxGzipBytes)} (${relative(root, metrics.maxGzipFile)})`);
}
console.log(`- Largest image: ${formatBytes(imageMetrics.maxBytes)} (${relative(root, imageMetrics.maxFile)})`);
console.log(`- Home HTML: ${formatBytes(statSync(homeHtmlPath).size)} (gzip ${formatBytes(gzipSync(readFileSync(homeHtmlPath), { level: 9 }).length)})`);
console.log(`- Service worker: ${formatBytes(statSync(resolve(outDir, 'sw.js')).size)}`);
const publicDir = resolve(root, 'public');
if (existsSync(publicDir)) {
  const publicMetrics = summarizeBinaryAssets(walkFiles(publicDir));
  console.log(`- Public files total: ${formatBytes(publicMetrics.totalBytes)}; largest ${formatBytes(publicMetrics.maxBytes)} (${relative(root, publicMetrics.maxFile)})`);
}

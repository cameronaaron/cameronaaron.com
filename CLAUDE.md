# CLAUDE.md — Cameron Aaron's Portfolio Site

> **Read `ENGINEERING-STANDARDS.md` before any performance, algorithm,
> data-structure, or mobile work.** It is the authoritative rulebook. It opens
> with **§0, the first-principles doctrine** — reason from ground truth
> (measurement, physics, bytes on the wire) not convention; treat "impossible"
> as an unmeasured claim; apply the SpaceX loop *in order* (question the
> requirement → delete → simplify → accelerate → automate); pursue the
> theoretical-best algorithm/structure, and ship a novel approach **only** when
> a measurement shows it beats the incumbent — deleting and *recording* the ones
> that don't. **§0.5 is not optional reading before touching any perf number:**
> validate the ruler before trusting it. A stray `next dev` on port 3000 made
> local Lighthouse audit the DEV build twice, producing false data that got a
> genuinely-good optimization reverted; `serve-out-warmed.mjs` now *refuses* to
> measure an occupied port or a non-production response, and a contract pins
> both guards. If a local number disagrees sharply with PageSpeed Insights,
> audit the instrument before theorizing about the site. §1–§9 are the
> conclusions that method produced: the complexity
> doctrine (per-event/per-render work is O(1); linear work runs exactly once),
> the full algorithm/data-structure law, the React render-path law, the
> mobile-first law, the regression ratchet, and the shipped-artifact law
> (§9 — verify every claim against `/out` and the wire, never against the
> source that was supposed to produce it; §9.4's watched-levers registry is
> where every measured rejection or upstream block records its reopen
> condition and watcher, so parked optimizations resurface instead of
> fossilizing into lore). Every rule there is enforced by
> a contract test — when one fails, fix the source, not the test.

## Commands

```bash
npm run dev          # dev server → http://localhost:3000
npm run build        # production static export to /out
npm test             # Vitest (all tests must pass before committing)
npm run type-check   # tsc --noEmit
npm run lint         # ESLint (--max-warnings=0) + markdownlint — warnings are failures
npm run test:mutation  # Stryker mutation testing, full repo — manual sweep tool (see ENGINEERING-STANDARDS.md §6.13)
```

Mutation testing itself is **no longer manual-only**: `pnpm run test:mutation:changed`
(scoped to whichever changed files match the logic-module convention —
`*-logic.ts`/`*-engine.ts`/`*-builders.ts` — the qualified, directory-prefixed
form §8.1 requires repo-wide since 2026-07 — not every changed `.ts(x)`
file — see ENGINEERING-STANDARDS.md §6 item 13 for why) runs inside the
pre-commit/pre-push gate below. `pnpm run test:mutation` (the unscoped,
full-repo command above, which does cover component files too) stays a
manual tool for periodic whole-codebase sweeps.

## Commits

Small, single-topic commits — one logical change each, readable from
`git log --oneline` without opening diffs. Subject: imperative, ≤72 chars,
says *what*; body says *why*. An optimization + its contract test + its docs
are **one** commit (the ratchet rule); unrelated changes are separate commits.
Every commit passes `npm test`, `npm run type-check`, and `npm run lint`.
See ENGINEERING-STANDARDS.md §6, ratchet item 12.

No AI-tool attribution in commit messages, ever. A `commit-msg` hook
(`scripts/verify/verify-commit-message.mjs`) strips `Co-authored-by:` and
similar trailers naming a coding tool, `Generated with …` lines and the 🤖
marker from every commit, and `commit-attribution-contract` fails the gate if
any commit in history still has one. History was rewritten on 2026-10-03 to
remove 192 such trailers (191 Claude, 1 Cursor), re-signing the 55 commits that
had SSH signatures; another clone made before then must be re-cloned or
`git reset --hard origin/master`, never merged or pulled with rebase, or it
brings the old history back.

Hook gate (simple-git-hooks): **pre-commit runs the full gate, and pre-push
runs that same gate as a strict prefix plus more** — lockfile sync, a
gitleaks staged-diff scan, type-check, zero-warning lint, the entire test
suite under the 100% coverage gate (every contract, including networked
freshness checks), and mutation
testing scoped to whichever changed files are logic modules (fails the
commit if a changed logic module's mutation score drops below the threshold
in `stryker.config.mjs`). A red gate blocks the commit itself. Pre-push runs
the same gate **plus a full-history gitleaks scan, the V8 coverage
cross-check, a production build, `scripts/checks/performance-budgets.mjs`,
Pages parity and the SEO check** — every step CI runs, so CI is never the
first place a failure surfaces (`complexity-doctrine-contract` sweeps
`.github/workflows` and fails on a CI-only step; added 2026-10-03 after the
coverage gate, then CI-only, sat red on every push for a month while each
commit passed locally) (the build+budgets step was added
2026-07-23 after the RSC migration's HTML growth sat unflagged for five days
— pushes auto-deploy, so the artifact-integrity checks must gate the push, not
just the manual `deploy:prod` path; the gitleaks steps were added 2026-08
after real PII — academic transcripts with student ID numbers, a personal
phone number — was found in git history predating this gate, requiring a
`git filter-repo` rewrite plus a GitHub Support ticket to purge cached PR
diffs before the repo could go public. `scripts/checks/gitleaks-scan.mjs`
wraps the `gitleaks` CLI — `security:leaks:staged` for the fast pre-commit
pass, `security:leaks:history` for the full-history pre-push pass — pinned by
`standards-enforcement-contract.test.ts`). CI runs a third, independent
gitleaks pass via `gitleaks/gitleaks-action` on every push and PR — the same
defense-in-depth rationale as the local/CI split everywhere else in this
gate. GitHub-hosted CI is **enabled** (re-enabled 2026-08 when
the repo went public — Actions minutes are free for public repos, so the
2026-07 cost concern that disabled it no longer applies; `.github/workflows/ci.yml`
runs on every push to `master` and every pull request, in addition to the
local hooks). Push after every commit (or at least before ending a session)
anyway so work is backed up and CI gets a chance to run as a second,
independent check. **Then read the result** (`gh run list --limit 5`). CI's
Lighthouse jobs audit only the home page, and twice on 2026-12-05 they were
the first place an accessibility failure showed (accessibility 0.97: the
framer-motion 15 upgrade, then 18px testimonial links). Pre-push now runs
axe itself (`pnpm run test:a11y:built`, `scripts/checks/axe-built-pages.mjs`)
against every built page at 360, 390, 412, 768 and 1350px. Width matters: the
testimonial links failed only at 412px, where their text wraps. Against the
build before its fixes it reported that failure, two mislabelled cards on the
home page, and low-contrast text on five pages Lighthouse never opens.
`pnpm run test:complexity` is a fast, offline, manually-run subset for quick
iteration — it is not the commit gate.

## Session-end ritual (ENGINEERING-STANDARDS.md §6 item 21)

Before ending a session that touched code or made a real decision, two
checks — same commit discipline as the ratchet rule, not a follow-up:

1. **Every new component or feature ships with its test in the same
   commit.** No "add tests later." (§6 item 10's checklist; already
   backstopped by `dead-logic-export-contract` and
   `module-testability-contract`, which fail on an untested logic module
   regardless of anyone remembering to check.)
2. **Non-obvious wisdom gets written down, not just enacted.** A measurement
   that contradicted the initial guess, a rejected approach and why it lost,
   a framework behavior that silently diverged from its docs, a decision
   with a reopen condition — if a future session hitting the same wall would
   want to have read it first, it belongs in `ENGINEERING-STANDARDS.md` (a
   reusable pattern/law) or here in `CLAUDE.md` (a project fact). A parked
   optimization or measured rejection specifically goes in §9.4's
   watched-levers registry, with its reopen condition and watcher, not loose
   prose. Routine work doesn't need a new paragraph — restating an
   already-covered rule is itself a §0 violation (a claim with no new ground
   truth behind it).
3. **A manually-found defect becomes a repo-wide sweep for its class, same
   commit** (§6 item 22) — fix + pin for the instance is not enough; the
   commit gate, not a future human audit, must find the next instance.
   Prove the new sweep can fail (inject a violation, watch it fire, revert)
   before trusting it.

## Stack

- **Next.js 16** App Router, `output: 'export'` (static), deployed on **Cloudflare Pages**
- **React 19**, **TypeScript 6**, **Tailwind CSS v4**; no animation library (motion is CSS, see the design system)
- **Lenis** smooth scroll (desktop only — disabled on touch devices)
- **Vitest 4** + **Testing Library** — 900+ tests, all must pass

## Architecture

### Performance tier system

Every animation decision is gated on `usePerformanceProfile()`. (The
particles, cursor trail and ambient orbs the tiers were first built to ration
were removed in the 2026-11 redesign, and the entrances moved to CSS in
2026-12; the tiers now ration Lenis and the games' frame loops.)

| Tier | Trigger | What works |
| ------ | --------- | ------------ |
| `full` | Desktop fine-pointer, high-spec | Lenis smooth scroll, hover lifts, staggered section entrances |
| `balanced` | Touch / coarse pointer (mobile) | Basic scroll entrances, NO Lenis, no hover motion |
| `lite` | Low hardware (≤4 cores / ≤4 GB) or save-data | Minimal motion only |
| `reduced` | `prefers-reduced-motion` | Near-static |

**Key properties returned by `usePerformanceProfile`:**

- `shouldRenderParticles` — `true` only on `'full'`
- `shouldRenderAmbientEffects` — `true` on `'full'` and `'balanced'`
- `shouldRenderHeavyEffects` / `shouldRenderCursorTrail` — `true` only on `'full'`

### Modularization contract

Every non-trivial component ships with a companion `<component>-logic.ts` containing all pure functions — sorting, math, animation config, etc. This is **enforced by contract tests** in `src/modularization-contract.test.ts`. Never inline logic that belongs in the extracted module.

Pattern: `Component.tsx` imports from `./hero-logic` (or `./card-logic`, `./featured-logic`, etc.) — the qualified, directory-prefixed name, never a bare `./logic`/`./engine`/`./builders` (ENGINEERING-STANDARDS.md §8.1: a bare name is ambiguous the instant it's seen outside its own folder — a search result, an open editor tab, a stack trace).

### Component layout

```text
src/
  app/          # Next.js App Router pages + layout
  components/
    ui/          # Reusable primitives (Button, SpotlightCard, SmoothScroll…)
    hero/        # Hero section + sub-components
    experience/  # ExperienceCard + card-logic + experience-logic
    projects/    # ProjectCard, FeaturedProject + projects-logic/card-logic/featured-logic
    contact/     # SocialLink, SocialPlatformIcon + contact-logic
    …            # One directory per section, qualified *-logic.ts extracted alongside
  data/          # Static data files (experience.ts, profile.ts, projects.ts…)
  hooks/         # usePerformanceProfile, useInteractionMode, useScrollPosition…
```

## Test structure

```text
src/repo-hygiene-contract.test.ts      # root-file whitelist, path conventions
src/complexity-doctrine-contract.test.ts     # O(1) doctrine sweeps (incl. frame-alloc, effect-deps, nested-scan ASTs) + production-dependency ledger + gate wiring
src/modularization-contract.test.ts    # logic extraction enforced per component
src/performance-regression-contract.test.ts  # Lighthouse score thresholds
src/public-asset-weight-contract.test.ts     # modern image formats (avif required; byte sizes are informational)
src/dead-logic-export-contract.test.ts       # every exported logic fn has a production caller
src/dead-dependency-contract.test.ts         # every package.json dep has a real import/require somewhere
src/config-integrity-contract.test.ts        # pins the gates' own config (strict, 100%, export, Node major)
src/docs-quality-contract.test.ts            # zero markdownlint violations, lint wiring
src/docs-cross-reference-contract.test.ts    # every §N/§6-item/constraint #N ref resolves
src/naming-and-organization-contract.test.ts # filename casing per directory, no lazy exported names
src/lifecycle-hygiene-contract.test.ts       # timers/listeners/observers all cleaned up
src/test-quality-contract.test.tsx           # no always-true assertions; no wildcard text queries; test environment pinned
src/external-links-contract.test.ts          # every external URL in src/data is ledger-verified live, not dead
src/credential-links-contract.test.ts        # every 'record' credential link was seen showing its own credential ID
src/repo-visibility-contract.test.ts         # GitHub repo links follow the visibility ledger; ledger re-checked live against GitHub
src/poster-artifact-contract.test.ts         # served poster PDFs byte-pinned; their QR resolves to their own page
src/video-duration-contract.test.ts          # declared video runtimes match what YouTube actually reports
src/headers-integrity-contract.test.ts       # security+caching headers pinned, preload targets exist
src/content-security-policy-contract.test.ts # per-page script hashes match the spec vector; no unsafe-inline/eval; build stamps the policy
src/security-txt-contract.test.ts            # /.well-known/security.txt names the published contact and fails 30 days before it expires
src/post-quantum-tls-contract.test.ts        # check:pq tells a hybrid ML-KEM handshake from a classical one (real transcripts)
src/components/animation-regression-contract.test.ts  # animation anti-patterns
src/components/mobile-regression-contract.test.tsx    # mobile tap targets, safe areas
src/app/section-reveal-bfcache.test.ts  # bfcache blank-screen regression
src/app/rsc-boundary-contract.test.ts   # page.tsx + converted sections stay Server Components
src/app/bridging-transitions/page.test.tsx            # poster landing page: sections, downloads, JSON-LD
src/app/bridging-transitions/PlaylistTheater.test.tsx # facade-before-iframe, rail selection, tap targets
src/hooks/use-performance-profile.test.tsx  # tier derivation, reactive updates
src/components/ui/ui-coverage-hardening.test.tsx  # SmoothScroll, command palette, shortcuts…
src/design-token-contract.test.ts       # semantic colour tokens only; palette pinned at WCAG AA contrast, incl. text over tints/hover/reduced opacity
src/axe-built-pages-contract.test.ts    # the pre-push axe gate's page discovery and file serving
src/components/hero-coverage.test.tsx  # hero is static server HTML; LCP candidates never start hidden
src/data/data-complete.test.ts         # data completeness + LACCD/CHEM 051/Dean's Honor assertions
src/components/education-ordering.test.tsx  # education card order + pulse indicator contract
src/components/section-ordering-contract.test.tsx  # experience/projects render newest-first
src/ssr-hydration-contract.test.ts     # no browser-API useState lazy initializers (React #418)
src/coverage-provider-contract.test.ts # istanbul strict gate + V8 second-opinion provider pinned
src/standards-enforcement-contract.test.ts  # docs cite real enforcers; contracts documented; §9.4 registry complete; artifact gate on pre-push
src/commit-attribution-contract.test.ts     # no AI-tool co-author/"Generated with" lines in any commit; commit-msg hook wired
```

Run a focused subset: `npx vitest run src/components/animation-regression-contract.test.ts`

## Critical constraints

### 1. (Retired 2026-11) IntroCurtain must be a static import

The intro curtain was removed in the "Daylight" redesign — a curtain is a
delay between the visitor and the page. The number is kept so later
constraints keep theirs. If a full-page intro is ever reintroduced, the old
rule still holds: import it statically, because `dynamic(..., { ssr: false })`
flashes the uncovered page first.

### 2. Never add root-level files without updating the hygiene contract

`src/repo-hygiene-contract.test.ts` has an explicit allow-list (`EXPECTED_ROOT_FILES`). Adding a root file without updating that list causes CI to fail.

### 3. ExperienceCard must not carry its own entrance

`Experience.tsx` gives each timeline entry its `.reveal`. A second entrance on
the card inside it starts hidden too, and the two race: with framer-motion the
card stayed blank in headless browsers, and two nested CSS entrances would
fade twice. Let the entry's wrapper own the entrance; the card's hover lift
(`.lift`) and active ring are fine.

### 4. (Retired 2026-11) AmbientBackground animated orbs: `'full'` tier only

The ambient orb field was removed in the "Daylight" redesign. The lesson it
recorded is general and still applies: a framer `repeat: Infinity` animation
on the mobile (`balanced`) path is a main-thread loop for every phone
visitor. `animation-regression-contract` sweeps for it repo-wide.

### 5. Lenis disabled on touch devices

iOS and Android have native momentum scrolling. Lenis with `touchMultiplier: 2` fights it and creates visible jank. `SmoothScroll.tsx` returns early when `window.matchMedia('(pointer: coarse)').matches` is `true`.

### 6. Hooks must not be called inside JSX

```tsx
// ❌ wrong — breaks Rules of Hooks
style={{ y: useTransform(scrollYProgress, [0, 1], [100, -50]) }}

// ✅ correct — extract to a named const in the function body
const backgroundY = useTransform(scrollYProgress, [0, 1], [100, -50]);
// ...
style={{ y: backgroundY }}
```

### 7. Education grid is 4-column (xl) / 2-column (sm) — not 3-column

`Education.tsx` uses `sm:grid-cols-2 xl:grid-cols-4` because there are now **4** education items (LACCD, Elmbridge M.Ed., Elmbridge Certificate, Connecticut College). If the count changes, update the grid class accordingly. Contract tests assert the sorted order: LACCD first (`Sep 2025 - Jun 2027`), then Elmbridge M.Ed. (`May 2023 - Jun 2026`).

The four cards share a row, so each is as tall as the tallest. A card shows
its first four detail lines and folds the rest behind a native
`<details>` ("Show 5 more"): `foldEducationDetails` in `education-logic.ts`.
Before the fold, the nine-line LACCD card stretched the other three to
1,293px around 293–541px of content (the row is 765px now). Put the lines a
reader came for first in `details`; the fold never hides just one line, and
`education-ordering.test.tsx` checks that every line is still in the page.

### 8. In-progress prerequisite courses show a pulsing cyan dot

`Education.tsx` calls `isNonFinalizedCourseStatus(course.status)` to conditionally render an `.animate-ping` span in the status cell of the desktop prereq table. Contract tests in `education-ordering.test.tsx` assert that in-progress rows have this dot and completed rows do not. The same `animate-ping` pattern is used in `Certifications.tsx` for in-progress certification cards.

### 9. Education `verificationLinks[0]` is the institution link — not a pill

`Education.tsx` renders `verificationLinks[0].url` as the clickable institution name and shows `verificationLinks.slice(1)` as pill links. This means:

- `verificationLinks[0]` **must always be the institution's main website** (e.g. `laccd.edu`, `conncoll.edu`)
- Credential/verification links go at index 1+
- Violating this causes the institution name to link to the wrong place and that same link to appear twice (once as the institution name, once as a pill)

### 10. `usePerformanceProfile` initial state must be `false` — not a lazy browser-API reader

```ts
// ✅ correct — initial state matches SSR (window/navigator undefined at build time)
const [isCoarsePointer, setIsCoarsePointer] = useState(false);
const [saveDataEnabled, setSaveDataEnabled] = useState(false);
const [lowHardware, setLowHardware] = useState(false);
// Real values set in useEffect after hydration completes

// ❌ wrong — causes React #418 hydration error on mobile
const [isCoarsePointer, setIsCoarsePointer] = useState(() => window.matchMedia('(pointer: coarse)').matches);
```

The site is a static export. HTML is built with `window === undefined`, so all tier flags default to `false` → `performanceTier = 'full'`. On mobile, a lazy `useState` initializer reads `matchMedia` immediately during the first client render — before hydration — returning `true`, making `performanceTier = 'balanced'`. The HTML has e.g. 7 ambient orbs; the client wants to render 4. React throws #418 and re-renders the entire root from scratch.

Fix: `useState(false)` always. `useEffect` syncs the real values after hydration. There's a brief flash from 'full' to 'balanced' on mobile but no hydration error.

### 11. Hero mobile layout: image must come before text

The image column uses `order-1 md:order-2` and the text column uses `order-2 md:order-1` so that on mobile the profile photo appears above the name/title, above the fold.

### 12. backdrop-filter is disabled globally on touch devices

`globals.css` zeroes `backdrop-filter` inside `@media (hover: none), (pointer: coarse)` — it's the biggest scroll-jank source on mobile GPUs. Use `backdrop-blur-*` utilities freely; the global rule handles mobile. Never remove that block; a mobile exception must be deliberate and scoped.

### 13. List items driven by a parent "active" selection must be memoized

`ExperienceCard` is `export default memo(ExperienceCard)` and receives a `useCallback`-stable `onActivate` (it passes its own `index` back). An inline `onActivate={() => ...}` closure defeats the memo and makes every hover/tap re-render all cards. Apply the same pattern to any new selectable list. Per-item state (hover, image error) stays inside the item component.

### 14. Collection builds in client components are always memoized

Every `buildXxx`/`sortXxx` call in a `'use client'` component body is wrapped in `useMemo` (Testimonials, Experience, Projects, Education, Certifications, Contact, ExperienceCard). New components follow suit from day one; the contract test greps for bare calls. Server components are exempt (they run once at build).

### 15. No transformed descendants inside `bg-clip-text` elements

A motion element whose transform updates continuously (e.g. the section-title velocity skew) never settles at exact identity, so Chrome promotes it to its own compositing layer — and `bg-clip-text` on an ancestor cannot paint the gradient into that layer. The text is `text-transparent`, so it renders **invisible**. This shipped once as fully transparent section titles (fixed 2026-07). Rule: apply persistent transforms on an ancestor **wrapping** the gradient-clipped element, never on a descendant inside it. Transient transforms that clean up to `none` are fine.

### 16. Hydration-only hero content must reserve its layout slot

`LocalTimeStatus` (the live "· 2:34 PM in LA" clock in the hero availability
pill) renders only on the client — the server can't bake in a wall-clock time.
It used to return `null` during SSR and the first client paint, then inject the
time text after hydration. That injection wrapped the pill to a second line and
pushed the name, tagline, and CTA row (the mobile **LCP** element) down — a
measured **~0.09 CLS**, the whole mobile CLS budget. Fix (2026-07): always
render the slot, showing a fixed-width `12:30 PM in LA` placeholder at
`visibility:hidden` until the real clock mounts, so the pill wraps identically
in SSR and after hydration (measured CLS ~0.001). Rule: any hero/above-the-fold
element whose content only exists after hydration must reserve its final
dimensions in the SSR output — never grow into place. Pinned by
`command-and-status.test.tsx` (SSR-markup reserves the slot) and the ratcheted
`cumulative-layout-shift ≤ 0.05` LHCI assertion.

### 17. Below-the-fold sections use `content-visibility` (`.cv-section`), not code-splitting

`SectionReveal` adds `.cv-section` (`content-visibility: auto` +
`contain-intrinsic-size: auto 1200px`, in globals.css) to every section except
the hero (index 0). This lets the browser skip layout/paint of the seven
off-screen sections during load — the initial styleLayout pass dropped from
~2.26s to ~1.66s (simulated 4x-CPU). It is **DOM-preserving** (SEO-safe) and
does **not** touch the request graph, which is why it works where code-splitting
does not: `dynamic()`-splitting sections was measured (2026-07) to *hurt*
Lighthouse, and a re-test confirmed **Next/Turbopack force-modulepreloads every
reachable chunk into the initial wave** — so no import-level deferral can pull
JS out of the *download* graph (LCP). Keep `.cv-section` off the hero (it holds
the LCP and must always paint).

The placeholder height has a cost: an in-page jump aimed at a section below
it lands short as the sections it passes resolve taller (a nav click to
`#contact` once stopped ~11,700px short, live). **Every in-page jump must call
`scrollToSection`** (`src/components/ui/scroll-to-section.ts`), never a raw
`scrollIntoView`/`lenis.scrollTo`; same-page `href="#…"` links are followed up
automatically by `SmoothScroll`. See ENGINEERING-STANDARDS §9.4c.

**framer-motion is gone (2026-12-05), and nothing replaced it.** Every effect
it drew is CSS now (the design system's "Motion is CSS" bullet), and its two
borrowed hooks are first-party: `useInView` (an IntersectionObserver,
`src/hooks/useInView.ts`) and the profile's own reduced-motion query. Measured
on mobile Lighthouse against the build before, median of five alternating
runs: script start-up 378 → 230ms, main-thread work 930 → 833ms, page weight
487 → 413KB, largest paint 3.47 → 3.25s, time to interactive 3.77 → 3.50s,
performance 91 → 93; the home page's compressed script fell from 186KB in 14
files to 153KB in 11. Earlier removals of *some* framer users measured as
no-ops (§9.4): the cost was the library's evaluation, and it only left with
the last import. Do not add an animation library back for an effect CSS can
draw; `dead-dependency-contract` and the dependency ledger in
`complexity-doctrine-contract` make any new one a decision on record.

### 18. `/bridging-transitions` must not carry the site-wide COEP header

`public/_headers` sets `Cross-Origin-Embedder-Policy: require-corp` on `/*`.
That header **silently blocks the YouTube embed** this route exists for: a
nested document has to assert COEP itself, and YouTube sends only
`cross-origin-embedder-policy-report-only`, so Chrome never commits the frame.
It renders as an empty black box with no console error. `credentialless` fails
the same way. YouTube's `cross-origin-resource-policy: cross-origin` is a red
herring — CORP covers subresources, not nested documents.

So `_headers` detaches exactly that one header on `/bridging-transitions` and
`/bridging-transitions.html` (`! Cross-Origin-Embedder-Policy`), keeping COOP,
HSTS, XFO, nosniff and Permissions-Policy. Nothing on this site uses
`SharedArrayBuffer`, so cross-origin isolation was never a capability in use.

**This is invisible in local dev** — `next dev` serves none of `public/_headers`
— so the page looks perfect right up until it ships. Verify against
`wrangler pages dev out`, never against `next dev`. `pnpm run check:coep-embed`
re-runs the three-way browser measurement; `headers-integrity-contract` pins
both the global header and the surgical detach. See ENGINEERING-STANDARDS §9.4.

### 19. The `/bridging-transitions` route name is printed on paper

A QR code on the physical SNS26 poster resolves to
`https://cameronaaron.com/bridging-transitions`. Renaming the route or changing
its canonical 404s every printed copy, with no way to fix them. Treat the path
as immutable; `metadata.test.ts` says so with an assertion.

### 20. Replacing a poster PDF means re-running `pnpm run check:poster`

`public/poster/` serves copies of the SNS26 poster built in
`cameronaaron/bridging-transitions-poster`. Those copies drift: the served
poster once became one whose printed QR code pointed at the **site root**, so
downloading the poster from its own landing page led back to the homepage.
Nothing caught it — the bytes are opaque and the page rendered fine.

`poster-artifact-contract` byte-pins each PDF against
`scripts/checks/poster-artifact-ledger.json` and asserts the QR target
recorded there is `getPageUrl('/bridging-transitions')`. Replacing a PDF
changes its sha and fails the commit until `pnpm run check:poster` re-decodes
the QR (needs `pdftoppm` + `zbarimg`; do not hand-edit the ledger). Text
extraction cannot substitute — Typst subsets its fonts, so the URL is not
present as plain text in the PDF.

These PDFs are also **not** `immutable`, and `public/_headers` must not say
they are. Their filenames carry no content hash and they are rewritten in
place. They shipped as `max-age=31536000, immutable` for a few hours and it
bit immediately: the rebuilt poster deployed, the edge kept serving the
year-cached old file, and recovering it took a Cloudflare zone purge —
which cannot reach the browser caches of anyone who had already downloaded
it. `headers-integrity-contract` now sweeps every `immutable` rule and fails
on any whose URLs are not content-addressed.

Two things measured on the wire while fixing it, neither guessable from the
source: the zone's **Browser Cache TTL is 14400 and overrides the origin
`max-age`**, so `_headers` cannot set that number (`immutable` and
`must-revalidate` do survive); and a purge is an operational step, not a
formality — **after replacing a poster PDF, purge that URL at the edge**,
because deploying new bytes under the same filename leaves the cached object
in place.

### 20a. Editing a video duration means re-running `pnpm run check:video-durations`

Every `duration` in `src/data/capstone.ts` was once the video's **planned**
length, typed while the series was being scripted and never reconciled with
what got published. All five were wrong, by up to two minutes each, and a
hand-typed rail heading — "Five videos, about twelve minutes" — summed the plan
rather than the series, understating a 19:08 total by seven minutes.
`/bridging-transitions` is the target of a QR code printed on a conference
poster, so the first thing a stranger did with the page was press play and find
the number under the title wrong.

Two joins failed and neither was watched. **Total vs parts** is now closed by
construction: `seriesSummary` derives the heading from the durations, so there
is no second number to drift. **Parts vs reality** is `video-duration-contract`,
which pins each declared duration to
`scripts/checks/video-duration-ledger.json`. Editing a duration by hand fails
the commit until `pnpm run check:video-durations` re-asks YouTube. Same
network-split posture as items 20 and the external-links ledger: the script
needs the wire, the contract does not.

The general form, which is the reusable part: **a number written down beside
the thing it describes has no relationship to that thing.** Derive it, or pin
it to a ledger something re-derives.

### 21. The playlist player is a facade, deliberately

`PlaylistTheater` renders a designed play card and mounts the real
`youtube-nocookie` iframe only after the visitor presses play — measured on the
live site: **zero requests to YouTube** before that click (the one third-party
request that does fire pre-play is `static.cloudflareinsights.com/beacon.min.js`,
which Cloudflare Pages injects at the edge on every page of this site and which
this page neither adds nor can remove from here). A printed QR code hands this page to
strangers who never opted into third-party tracking by walking past a poster,
and conference wifi is the worst case for loading a ~500KB player nobody asked
for. Don't "simplify" it into a bare iframe.

### 22. Every inline script is allowed by hash, so nothing may add one after the build

The site has a Content-Security-Policy with no `'unsafe-inline'` and no
`'unsafe-eval'` for scripts. A static export cannot mint a nonce per request,
so `next build` itself finishes by running
`scripts/generate/generate-content-security-policy.mjs` (a Next.js build
adapter, named as `adapterPath` in `next.config.mjs`): it hashes each page's
inline scripts (78 on the home page — React's flight payload) and writes the
list into that page as `<meta http-equiv="Content-Security-Policy">`. The hashes cannot go in
`public/_headers`, which caps a line at 2,000 characters. `_headers` carries
the other half (`frame-ancestors`, which a meta policy may not set). The
browser enforces both.

What follows from that:

- **No inline event handlers** (`onclick="…"`) and no `javascript:` URLs,
  in components or in `public/*.html`. The stamping step refuses to build a
  page that has one.
- **A new third-party host needs an entry** in `FETCH_DIRECTIVES` in that
  script, with the reason beside it. Today there are two: Cloudflare Web
  Analytics and the `youtube-nocookie` frame on `/bridging-transitions`.
- **Nothing may rewrite the HTML in `/out` after the stamp.** A changed inline
  script no longer matches its hash and the page blocks its own hydration.
  `performance-budgets.mjs` re-reads every built page on pre-push and fails on
  a missing policy or an uncovered script.
- **The header half must never name `default-src` or `script-src`.** Two
  policies intersect, and a header one has no hashes.
- **`next dev` shows none of this**: it sends no `_headers` and stamps
  nothing. Check policy changes against `pnpm run build` then
  `wrangler pages dev out`, in a real browser, with the console open.
- **The stamp must stay inside `next build`, never chained after it.**
  Cloudflare Pages builds each push with its own command, `next build`, not
  the `build` script. The stamp was first written as
  `next build && node <stamp>`; that second step never ran on Pages and the
  live site had no page policy for a day while every local gate, which runs
  the `build` script, was green. After a deploy that touches the build or the
  policy, run `pnpm run check:csp`: it reads the pages the live site is
  serving. See ENGINEERING-STANDARDS §9.6.

One thing is outside the repository. The zone has Bot Fight Mode on, and
Cloudflare appends an inline bootstrap (`window.__CF$cv$params=…`) to every
page at the edge. Its text changes per request, so it cannot be hashed, and
the browser refuses it: one console error per page on the live domain, and
nothing else, because the site does not depend on that script. It stops when
Bot Fight Mode is turned off for the zone. `Cache-Control: no-transform`
would also stop it and must not be used: on Pages it switches off
compression (ENGINEERING-STANDARDS §9.4, measured).

### 23. No `loading.tsx`, and no `<Suspense>` around server content

A static page has nothing to wait for, but React honours a Suspense boundary
anyway: the built HTML carries the fallback where the page should be, the
page itself in a `<div hidden id="S:0">`, and a script that swaps them at
least 300ms after the first paint. `app/loading.tsx` did that to every page
until 2026-12-05. On a throttled phone visitors saw a spinner first, and the
largest paint came 314ms late (1992 → 1678ms once it was deleted). Lighthouse's default
simulation and an unthrottled browser both measured no difference; only
applied network throttling shows it (ENGINEERING-STANDARDS §9.8).
`performance-budgets.mjs` fails the push on any built page with a hidden
streamed segment.

## Design system — "Daylight" (2026-11 redesign)

The site is **light**. The owner's brief was that the previous dark theme
"looks very heavy and space like"; everything below follows from that, and
ENGINEERING-STANDARDS §7 carries the amendment and the list of effects that
were deleted on purpose. Do not bring them back unasked.

- **Palette comes from the portrait**, defined once in the `@theme` block of
  `globals.css`: navy tie → `foreground` (#0f1b33), shirt blue → `primary`
  (#2147d9), studio backdrop → `background` (#f4f5f7) with white `surface`
  cards. The one loud colour is `accent` (#d8f24b), EMS high-visibility
  yellow-green, used like a highlighter: the active nav link, selected
  filters, the block behind the portrait, link hovers. Status inks are
  `success` / `warning` / `danger`, plus `merged` (GitHub's purple), drawn
  only on a merged pull request's badge in Merged Upstream.
- **Tokens only.** There is no `text-white`, `bg-black`, `border-white/10`,
  `text-cyan-300` or `bg-emerald-500` anywhere in the source: use
  `text-foreground`, `bg-surface`, `border-foreground/10`, `text-primary`,
  `bg-success/10`. On a filled `bg-primary` use `text-primary-foreground`.
  `design-token-contract` sweeps for raw palette names and pins every text
  token at WCAG AA (4.5:1) against the surfaces it sits on.
- **Two typefaces.** Newsreader (`.font-display`) for the name, section titles
  and card titles, at regular/medium weight — never bold; Atkinson
  Hyperlegible Next for everything else. Numbers, dates and credential IDs
  take `.font-data` (tabular figures), not a monospace: there is no third font
  file to download. Labels are sentence case — no tracked-out uppercase.
- **The house interaction is `mark-link`**: a hover/focus swipe of the accent
  under a text link, in CSS. It needs no handler and no hydration, and
  `section-engagement-contract` both counts it and proves the CSS rule exists.
- **Nothing above the fold starts hidden.** The hero is a Server Component; its
  name, lede and portrait have no entrance animation because an element that
  fades in from `opacity: 0` is not an LCP candidate until it finishes. The one
  load moment (the accent block sliding out from behind the portrait, the
  rules drawing) is transform-only CSS. Pinned by `hero-coverage.test.tsx`.
- **Sections are a rule, a title, and content** (`SectionHeader`, a Server
  Component, `.section-header` in `globals.css`). No numbered eyebrows, no
  gradient text, no glow blobs behind sections, no glass.
- **Motion is CSS.** Scroll entrances are `.reveal` (a view-timeline rise and
  fade, `globals.css`), hover lifts and presses are `.lift`, content swapped in
  place is `.swap-in`. No hook, no observer, no hydration. The scroll-driven
  rules live inside one `prefers-reduced-motion: no-preference` +
  `@supports (animation-timeline: view())` guard, so a browser without view
  timelines, a printer, or a visitor who asked for less motion gets the
  content as-is; `animation-regression-contract` fails any such rule outside
  that guard. **Never put a scroll-driven element inside `overflow: hidden`,
  `auto` or `scroll`**: that ancestor becomes its scroll container and the
  animation measures it instead of the page (every skill bar once stopped at
  11%). Clip with `overflow-clip`; `performance-budgets.mjs` sweeps every
  built page for the case.
- **Pages move into each other.** Every page opts in to cross-document view
  transitions (`@view-transition`, inside the motion-preference guard), so
  following a link cross-fades, and the capstone card on the home page opens
  into the header of `/capstone` (both carry `.vt-capstone`). It needs three
  things, each enforced: links between pages are plain `<a href>`, never
  `next/link`, whose client-side navigation gets no transition
  (`animation-regression-contract`; the ESLint rule that asks for `next/link`
  is off on purpose); a transition name appears once per page, or the
  browser skips the whole transition (`performance-budgets.mjs` counts them
  in `/out`); and the page's content is in the HTML at its first frame, not
  streamed in behind a fallback (constraint #23: the morph had nothing to
  land on until `loading.tsx` went). Speculation rules prerender the
  destination, so a full navigation costs no more than a client-side one.
- **Nothing floats over the page unless it is on a list.** A
  `position: fixed` control covers whatever scrolls under it. Two pills
  ("Shortcuts", "Search") sat fixed in the bottom-left corner on top of the
  page's text until 2026-12; the search trigger is now in the navigation bar
  and the shortcuts one in the footer. `mobile-regression-contract` sweeps
  every component for `fixed` and allows only full-screen overlays
  (`inset-0`), the navigation bar with its progress line, and the back-to-top
  button. A dialog whose trigger lives inside the bar or the footer must
  render through `OverlayPortal`: the scrolled bar's `backdrop-filter` makes
  it the containing block for fixed descendants, so a dialog declared inside
  it would be laid out in a 65px strip.

## Data

Site content lives in `src/data/`:

| File | Content |
| ------ | --------- |
| `profile.ts` | Name, title, tagline, stats, social links |
| `experience.ts` | Work history (sorted newest-first per company) |
| `projects.ts` | Portfolio projects |
| `certifications.ts` | Certs with verification URLs |
| `education.ts` | Degrees + prerequisite coursework (4 items; LACCD sorts first as most recent); `honorsAndAffiliations` is `HonorItem[]` (`{ label: string; url?: string }`) not `string[]` |
| `testimonials.ts` | LinkedIn recommendations |
| `bridgingTransitions.ts` | Poster-session companion copy for `/bridging-transitions` — session/venue, the "Monday" actions, reviewer quotes, poster PDF links. Every string is copied **verbatim** from `content/poster.yaml` in `cameronaaron/bridging-transitions-poster`, which is language-linted and citation-checked there; reword here and the page stops matching the poster the reader is standing in front of |
| `repoVisibility.ts` | `repositoryFields('owner/name')` — derives a project's `link`/`cta` from `scripts/checks/repo-visibility-ledger.json`. Never hard-code a GitHub link: a private repo would link to a 404 and a newly-public one would stay unlinked. When `repo-visibility-contract` reports a change, run `pnpm run check:repos` and commit the ledger; the card flips on the next build. The checker reads GitHub's `private` field on a 200 because an owner token gets 200 for private repos too |
| `site.ts` | `SITE_URL` + `getPageUrl(path)` — the **only** place `https://cameronaaron.com` may be hardcoded; every other file imports from here (enforced by a repo-wide sweep in `modularization-contract.test.ts`) |
| `metadata.ts` | Root `<head>` metadata — `buildRootMetadata()` / `buildRootViewport()`, plus the `SEO_KEYWORDS` catalog, consumed by `src/app/layout.tsx`. Sub-pages (`capstone`, `credentials`, `internet`) each have their own co-located `./metadata.ts` with a `build*Metadata(pageUrl)` function |

Every external URL referenced from `src/data` is tracked in a generated ledger — `scripts/checks/external-links-ledger.json` (do not hand-edit; refresh with `pnpm run check:links` after adding or changing any external URL). `src/external-links-contract.test.ts` fails the commit if the ledger shows a dead link, is missing an entry, has an orphaned entry, or has drifted stale (45+ days unverified).
An HTTP 200 is not proof of life: LinkedIn serves a re-slugged article's old URL as 200 + "We can't find the page", and three essays sat dead behind a `live` ledger entry until 2026-10. The checker reads the body for hosts listed in `scripts/checks/soft-not-found.mjs`; add a host there only after seeing its real not-found page (a generic phrase list misfired on Parchment's JS bundle).

Live is not right. The ACLS and PALS links each opened the other's American
Heart Association eCard until 2026-12-05: both answered 200, so the ledger above
called them live. Every credential link now states what it opens
(`verification` in `certifications.ts`): `record` (this credential's own
record), `lookup` (the issuer's public search) or `issuer` (the issuer's site,
when no public record exists: PHRP, KultureCity, Elmbridge). The link text says
which. A `record` link must be seen showing its credential ID:
`pnpm run check:credentials` opens each one in system Chrome (PDFs through
`pdftotext`) and writes `scripts/checks/credential-links-ledger.json`, and
`credential-links-contract` fails the commit when a record link was edited
since it was checked, showed no ID, or shares a link with a different
credential. Never invent an ID to fill the field; leave `credentialId` out.

## Quick reference patterns

**Motion:** a class, not a component. A Server Component can animate:

```tsx
export default function Section() {
  return (
    <div className="reveal-cascade grid gap-6 md:grid-cols-3">
      {items.map((item) => (
        <article key={item.id} className="reveal lift">…</article>
      ))}
    </div>
  );
}
```

`.reveal` rises in as it scrolls into view and runs once per pass with no
`once` flag to forget; `.reveal-cascade` staggers a row's children; `.lift`
is the hover lift and press; `.swap-in` is for content React replaces by key.
Never inside an `overflow-hidden` box (use `overflow-clip`).

**Image handling:** `.avif` only for render-path images (measured 16–55% smaller than webp at equal quality; enforced by the asset-weight contract), referenced with a leading slash (`/images/profile-hero.avif`), via Next's `<Image>` with explicit `width`/`height`. The hero image gets `fetchPriority="high"` and `loading="eager"`, and **not** `priority`: that prop emits an unscoped `<link rel="preload" as="image">`, which made phones download the desktop portrait as well as their own (`performance-budgets.mjs` fails the push on any image preload without `media=`). Everything else lazy-loads by default.

**Path alias:** `@/*` maps to `src/*` for all internal imports.

**Adding a new section:** create `src/data/newsection.ts` → create
`src/components/NewSection.tsx` → import in `src/app/page.tsx` → add a nav
entry in `Navigation.tsx`'s `navItems` if it needs one. **Default to a Server
Component (no `'use client'`)** unless the section genuinely needs hooks/event
handlers — `page.tsx` is itself a Server Component (ENGINEERING-STANDARDS §5,
RSC islands, 2026-07), so a server section costs nothing to add and never
hydrates; a `'use client'` section is the exception, made deliberately, not the
default. If it needs one small interactive slice (a filter, a selection), keep
the surrounding display content server and extract only that slice as its own
client island, following `Education.tsx`'s conversion as the template.

## SEO architecture

`src/components/StructuredData.tsx` auto-generates Schema.org JSON-LD from data files — editing a data file updates structured data with no manual schema edits:

| Schema type | Data source | Impact |
| --- | --- | --- |
| Person, ProfilePage | `profile.ts` | Google Knowledge Panel |
| FAQPage | `faqs.ts` | Expandable FAQ snippets in search |
| Review (×4) | `testimonials.ts` | 5-star rating display |
| ItemList (Projects) | `projects.ts` | Software app carousel |
| ItemList (WorkExperience) | `experience.ts` | Job history cards |

Root `<head>` metadata (OpenGraph `type: "profile"`, the `SEO_KEYWORDS` catalog, Twitter `summary_large_image` cards) lives in `src/data/metadata.ts`, not `layout.tsx` — moved there per the module-level-data-catalog sweep (ENGINEERING-STANDARDS.md §6 item 7). `src/app/sitemap.ts` and `src/app/robots.ts` both need `export const dynamic = 'force-static'` for the static export.

## Accessibility & security headers

WCAG 2.1 AA: keyboard navigation, screen-reader compatibility, skip-to-content link, proper heading hierarchy, visible focus states, `prefers-reduced-motion` support — enforced by `wcag-contract.test.tsx` and `a11y-regressions.test.tsx`.

All security/caching headers live in `public/_headers` (there is no `middleware.ts` — this is a static export with no server runtime), pinned by `src/headers-integrity-contract.test.ts`: HSTS with preload, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, COOP/COEP, a restrictive `Permissions-Policy`, `X-XSS-Protection: 0` (the legacy auditor stays off; `1; mode=block` was itself exploitable) and the header half of the Content-Security-Policy. The other half is stamped into every page at build time; see constraint #22. `public/.well-known/security.txt` (RFC 9116) says where to report a problem; its mandatory `Expires` date is at most a year out, and `security-txt-contract` fails the gate 30 days before it lapses so it gets renewed, not forgotten. Content-hashed files under `/_next/static/` cache for a year `immutable`. Images, icons and PDFs do not: they are served with the zone's four-hour `must-revalidate`, which is right for filenames that carry no hash. HTML is always revalidated (Pages' own default; a `Cache-Control` on `/*` would replace it). Write rules only in syntax Pages matches (literal paths, `*`, `:name`): a Netlify-style `/:all*(js|css|…)` rule sat in the file for months claiming a year of caching for every image and matched nothing.

**Post-quantum encryption, stated exactly.** TLS ends at Cloudflare, so
nothing in this repository turns it on or off. Cloudflare's edge selects
`X25519MLKEM768` (X25519 + ML-KEM-768) whenever the visitor's browser offers
it, which current Chrome, Firefox and Safari do: that is post-quantum *key
agreement*, the part that defeats record-now-decrypt-later.
`pnpm run check:pq` (`scripts/checks/verify-post-quantum-tls.mjs`, needs
OpenSSL 3.5+) offers the group to the live site and fails unless it is the
one negotiated. The certificate is still ECDSA: no browser trusts a
post-quantum certificate for any site yet, so do not describe the site as
"fully post-quantum".

## Common pitfalls

- A `.reveal` inside `overflow-hidden`/`overflow-auto`: the animation measures that box instead of the page and stops partway. Clip with `overflow-clip`.
- Lenis moves the page after a scripted jump, so a harness that calls `scrollIntoView` and measures at once reads the wrong place (ENGINEERING-STANDARDS §9.4b). Poll until the element is on screen.
- Image path without a leading slash — must be `/images/x.avif`, not `x.avif`.
- Gradient text missing `text-transparent` — the gradient won't show without it (and never nest a persistently-transformed element inside a `bg-clip-text` ancestor — constraint #15).
- Static export can't use Next.js features needing a Node.js runtime (API routes, ISR, etc.).
- Missing ARIA labels — every section needs `aria-label` or `aria-labelledby`.
- Browser-checking `/out` with `data-testid` selectors — `reactRemoveProperties` strips them from production builds, so a Playwright probe finds nothing and looks like a broken site. Select by role, `aria-label`, or element id instead.

## Algorithm and data-structure standards

These patterns are enforced by `src/components/algorithm-and-datastructure-contract.test.tsx`. Fix the **source**, not the test, when a check fails.

### Single-pass over map+filter

Never `.map(transform).filter(alive)` — it allocates a full intermediate array. Use a `for` loop with conditional `push()`; in per-frame code, go further and compact in place with zero allocation (ENGINEERING-STANDARDS §2.8):

```ts
// ✅ single-pass, zero-allocation (per-frame code)
let write = 0;
for (const burst of bursts) {
  // ...mutate burst in place
  if (alive(burst)) {
    bursts[write] = burst;
    write += 1;
  }
}
bursts.length = write; // truncate the dead tail
return bursts;

// ✅ single-pass — acceptable for run-once code
const result: T[] = [];
for (const item of items) {
  const next = transform(item);
  if (alive(next)) result.push(next);
}
return result;
```

### Early-exit over build-then-slice

When collecting up to `maxN` items, break as soon as the limit is hit rather than building the full collection and calling `.slice()`:

```ts
// ✅ labeled break (count tracks pooled slots in use)
outer: for (let i = 0; i < particles.length; i++) {
  for (let j = i + 1; j < particles.length; j++) {
    if (count >= maxConnections) break outer;
    // ...write into the pooled slot
  }
}
```

### Map over Array.find for label lookups

Build a `Map` once with `useMemo`; use `map.get(key)` (O(1)) instead of `array.find(…)` (O(n)) on every render:

```ts
// ✅ Navigation.tsx
const navLabelMap = useMemo(() => buildNavLabelMap(navItems), []);
const activeNavLabel = navLabelMap.get(activeHref) ?? 'Home';

// ❌ wrong — O(n) scan on every render
const activeNavLabel = getActiveNavLabel(navItems, activeHref);
```

### Dispatch tables over if-chains

Replace sequential `if/else if` branches with a module-level `Record<Key, Fn>` dispatch table. The key is looked up once (O(1)); the branch logic lives in the value function:

```ts
// ✅ testimonials/testimonials-logic.ts
const RELATIONSHIP_MATCHERS: Record<NonAllFilter, (rel: string) => boolean> = {
  manager: (rel) => rel.includes('manager'),
  mentor:  (rel) => rel.includes('mentor') || rel.includes('professor'),
  colleague: (rel) => rel.includes('colleague'),
};
export function filterTestimonialsByRelationship(items, filter) {
  if (filter === 'all') return items; // early-return avoids new-array allocation
  return items.filter((t) => RELATIONSHIP_MATCHERS[filter](t.relationship.toLowerCase()));
}
```

### Bypass React state for high-frequency pointer/scroll events

Don't drive a `useState` from `mousemove`-rate events when the value only feeds a visual — every state update re-renders the whole subtree. Write straight to the element from the handler instead, as a CSS custom property its own styles read:

```ts
// ✅ SpotlightCard.tsx (the glow that follows the pointer)
const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
  const { x, y } = calculateSpotlightPosition(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY);
  spotlightRef.current!.style.setProperty('--spotlight-x', `${x}px`);
  spotlightRef.current!.style.setProperty('--spotlight-y', `${y}px`);
};

// ❌ wrong — re-renders the card on every mousemove just to move a gradient
const [pos, setPos] = useState({ x: 0, y: 0 });
```

Set the property on the element that uses it, not on `:root`: an inherited property on the root invalidates the whole document every frame (ENGINEERING-STANDARDS §9.4, measured 6.3× worse).

When you genuinely need the value in React state (e.g. to conditionally render), use the functional updater form and return `prev` unchanged to skip a re-render:

```ts
// ✅ pattern for cases where state is actually required
setValue((prev) => (prev.x === next.x && prev.y === next.y ? prev : next));
```

### Named constants for physics and hardware thresholds

Never inline magic numbers in logic. Export named constants so they are self-documenting and testable:

```ts
// ✅ usePerformanceProfile.ts
export const LOW_HARDWARE_CORES_THRESHOLD = 4;
export const LOW_HARDWARE_MEMORY_GB_THRESHOLD = 4;
export const DEFAULT_HARDWARE_CONCURRENCY = 8;
export const DEFAULT_DEVICE_MEMORY_GB = 8;
```

## Deployment

**Pushing to `master` on GitHub auto-deploys the live site** — Cloudflare Pages
has its own native git integration watching this repo, separate from GitHub
Actions CI (disabled) and separate from the manual command below. No deploy
step is needed after a normal push; it goes live within Cloudflare's usual
build time (a minute or two). Confirmed 2026-07 by checking live response
headers: static assets return `cf-cache-status: HIT` with headers matching
`public/_headers` exactly, meaning Cloudflare Pages serves the site directly.
`wrangler.toml`'s `main = "src/index.js"` Worker is **not** in the live
request path for the main domain's pages/assets (it may back some other
route, e.g. the `workshop.cameronaaron.com` redirect, but changes to it are
not visible on cameronaaron.com without a separate `wrangler deploy`).

```bash
npm run deploy:prod   # manual path: builds → runs Lighthouse CI → wrangler pages deploy
```

Use `deploy:prod` only to force a manual deploy or test that specific path —
not as part of normal day-to-day pushes, which already auto-deploy.

Static site lives in `/out` after `npm run build`. Cloudflare Pages serves it directly. There is no server-side rendering after the build step.

Lighthouse thresholds: accessibility/best-practices/SEO stay at **1.0** on both form factors; the performance category is **0.85 desktop / 0.45 mobile**, with `numberOfRuns: 3` in both configs (enforced by `lighthouserc.json`, `lighthouserc.mobile.json`, and `src/performance-regression-contract.test.ts`). The asymmetric performance floor is root-caused, not guessed (2026-07): local Lighthouse desktop runs score `speed-index` at 700–950ms (~1.0), but CI's shared runners render the identical build's Speed Index at 2100–2400ms — a headless-Chrome rendering-speed limit, not an app regression. Desktop's scoring curve punishes that value far harder than mobile's (the same ~2130ms scores 0.56 on desktop vs 0.99 on mobile), which is why desktop needs the lower floor. Mobile's own floor was recalibrated 2026-08-09 from a stale 0.80 (see `performance-regression-contract.test.ts`'s inline history) after CI's month-long outage meant it was never validated against real runner capacity — three fresh CI runs measured 0.53–0.59, ruled out as an app regression via a local framer-motion v12-vs-v13 A/B test. `numberOfRuns: 3` has LHCI take the median run instead of a single sample. See `ENGINEERING-STANDARDS.md` §4.7 for prior history (including a measured-and-rejected code-splitting experiment) and for a known local-vs-CI Lighthouse false positive (`bf-cache`) — trust CI's numbers over a local `npm run test:performance:*` run.

**Mobile LCP is a Lantern simulation artifact, not a real regression (2026-07).**
Median mobile perf sits at ~0.89, gated almost entirely by a *simulated* LCP of
~3.76s (score ~0.55) while every other metric is ~1.0 (CLS 0.001, TBT <40ms, FCP
1.36s, SI 2.5s). Under **applied** throttling (`--throttling-method=devtools`,
real 4x-CPU + slow-4G) the same build's LCP is **1.9s (score 0.98) / perf 0.95**,
and the raw observed LCP is ~0.1–0.4s. The gap is structural to Lantern: its LCP
estimate blends an optimistic value (≈FCP, CSS-blocked only) with a pessimistic
one that sums the download+execute of **all async JS in the initial wave** — here
react-dom (~220KB) + framer-motion (~325KB across two chunks). Because
Next/Turbopack force-modulepreloads every chunk into that first wave (verified
via both an overlay-deferral test and the LazyMotion/`m` migration, both of
which left the pre-LCP *bytes* and the LCP score unchanged), **no import-level
deferral, code-split, or LazyMotion split can move the LCP number** — only
cutting total initial JS (i.e. removing framer-motion, a product decision)
would.

**Correction (2026-07):** the "~0.89 median mobile" premise above was a
measurement artifact — a stray `next dev` on port 3000 meant local Lighthouse
audited the DEV build, not `/out` (the §4.7 item 8 pitfall, recurred). Real PSI
on a Moto G Power scores **~52**, gated by TBT ~4.6s, not LCP — the load cost is
hydration (framer + react-dom bundle *evaluation* over a 3,266-element DOM), a
different problem than the LCP artifact this section describes. LazyMotion,
reverted here on LCP grounds, was later **re-shipped**: it doesn't move LCP
(bytes still preload) but defers framer feature *evaluation* off the critical
path, cutting scriptEvaluation ~20% — a TBT win. See the §8-adjacent perf notes
and MotionProvider. Do not
re-attempt JS deferral for mobile LCP; it has been measured to not work in this
setup. The curtain, fonts, and initial layout were each individually ruled out
as the gate.

**Update (2026-12-05):** the condition this section names, cutting the initial
JS, was met by removing framer-motion outright, and it moved the simulated
mobile LCP as predicted: 3.47 → 3.25s (numbers under constraint #17).
MotionProvider no longer exists.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:

- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).

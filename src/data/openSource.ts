/**
 * Pull requests merged into other people's projects, and what the people who
 * merged them said.
 *
 * Every row was read from GitHub's API (`gh api repos/<repo>/pulls/<n>`),
 * last on 2026-12-22: title, merge date, lines added and removed, and who merged it.
 * Counts on the page (pull requests, projects, lines) are derived from these
 * rows by open-source-logic.ts, never typed beside them. Left out on purpose:
 * pull requests merged into the owner's own organisation or by the owner,
 * and early fixes to friends' scripts.
 *
 * Quotes are verbatim and from people, not review bots, each linked to the
 * comment itself. A quote may stop at a sentence end; it is never reworded.
 * Praise later contradicted in the same thread (Outline, 2018: the agent
 * install raced apt's lock) is not quoted.
 */

export type UpstreamProjectId =
  | 'uutils'
  | 'grapheneos'
  | 'stitch'
  | 'adamixture'
  | 'code2prompt'
  | 'orphos'
  | 'sparsepainter'
  | 'rea'
  | 'rscode'
  | 'rust-parallel'
  | 'openpigeon'
  | 'corten-matrix'
  | 'bluebubbles'
  | 'hunkypunk'
  | 'mullvad'
  | 'outline';

export interface UpstreamProject {
  id: UpstreamProjectId;
  name: string;
  /** What the project is, in a line. */
  summary: string;
}

export interface MergedPullRequest {
  /** GitHub `owner/name`. */
  repository: string;
  number: number;
  title: string;
  /** Omitted for a private repository: a visitor would get GitHub's 404. */
  url?: string;
  /** ISO date (YYYY-MM-DD) the pull request was merged. */
  merged: string;
  additions: number;
  deletions: number;
  /** GitHub login of the person who merged it. */
  mergedBy: string;
  project: UpstreamProjectId;
  /** A timing the pull request itself measured, before and after the change. */
  benchmark?: Benchmark;
}

/** What a benchmark counted: time taken, or the size of the output. */
export type BenchmarkUnit = 'seconds' | 'tokens';

/**
 * One row of a pull request's own before/after table, copied as published.
 * The factor on the page is computed from these two numbers.
 */
export interface Benchmark {
  /** What was measured, in words a visitor can follow. */
  task: string;
  /** The input size of the row quoted, e.g. "80,000 sites". */
  size: string;
  unit: BenchmarkUnit;
  before: number;
  after: number;
}

export interface MaintainerNote {
  quote: string;
  /** GitHub login of the person who wrote it. */
  author: string;
  repository: string;
  number: number;
  /** What the pull request did, so the quote has its context. */
  context: string;
  /** The comment or review itself. */
  url: string;
}

export const upstreamProjects: UpstreamProject[] = [
  { id: 'uutils', name: 'uutils', summary: 'The GNU core utilities and awk, rewritten in Rust' },
  { id: 'grapheneos', name: 'GrapheneOS', summary: 'A security- and privacy-hardened Android operating system' },
  { id: 'stitch', name: 'STITCH', summary: 'Genotype imputation from low-coverage sequencing' },
  { id: 'adamixture', name: 'ADAMIXTURE', summary: 'Fast genetic ancestry clustering' },
  { id: 'code2prompt', name: 'code2prompt', summary: 'Turns a codebase into one prompt for a language model, with token counts' },
  { id: 'orphos', name: 'orphos', summary: 'Gene prediction in microbial genomes: Prodigal, rewritten in Rust' },
  { id: 'sparsepainter', name: 'SparsePainter', summary: 'Fine-scale chromosome painting for local ancestry' },
  { id: 'rea', name: 'rea', summary: 'Reverse engineering, from app behavior down to native binaries' },
  { id: 'rscode', name: 'rscode', summary: 'Visual Studio Code, rebuilt in Rust' },
  { id: 'rust-parallel', name: 'rust-parallel', summary: 'Runs commands in parallel, like GNU parallel or xargs' },
  { id: 'openpigeon', name: 'OpenPigeon', summary: 'An open-source reimplementation of the GamePigeon iMessage games' },
  { id: 'corten-matrix', name: 'Corten-Matrix', summary: 'iMessage in any Matrix client, straight to Apple’s servers' },
  { id: 'bluebubbles', name: 'BlueBubbles', summary: 'iMessage on Android, Windows, Linux and the web' },
  { id: 'hunkypunk', name: 'Son of HunkyPunk', summary: 'An interactive-fiction player for Android' },
  { id: 'mullvad', name: 'Mullvad VPN', summary: 'Mullvad’s VPN client for desktop and mobile' },
  { id: 'outline', name: 'Outline', summary: 'Jigsaw’s self-hosted proxy server for getting around censorship' },
];

export const mergedPullRequests: MergedPullRequest[] = [
  {
    repository: "mufeedvh/code2prompt",
    number: 364,
    title: "feat: add --compress to replace file bodies with signatures",
    url: "https://github.com/mufeedvh/code2prompt/pull/364",
    merged: "2026-12-22",
    additions: 853,
    deletions: 14,
    mergedBy: "ODAncona",
    project: "code2prompt",
    // Output size, not run time: nobody timed this one, so it is never "faster".
    benchmark: {
      task: 'A whole codebase as one prompt, signatures only,',
      size: 'About 1,900 TypeScript files',
      unit: 'tokens',
      before: 13_571_809,
      after: 2_316_463,
    },
  },
  {
    repository: "mufeedvh/code2prompt",
    number: 363,
    title: "fix(core): make --no-ignore also drop global and exclude ignores",
    url: "https://github.com/mufeedvh/code2prompt/pull/363",
    merged: "2026-12-22",
    additions: 34,
    deletions: 0,
    mergedBy: "ODAncona",
    project: "code2prompt",
  },
  {
    repository: "FullHuman/orphos",
    number: 19,
    title: "feat: write protein and nucleotide FASTA of the genes (-a, -d)",
    url: "https://github.com/FullHuman/orphos/pull/19",
    merged: "2026-12-22",
    additions: 522,
    deletions: 3,
    mergedBy: "Ffloriel",
    project: "orphos",
  },
  {
    repository: "uutils/awk",
    number: 240,
    title: "interpreter: implement for-in loops",
    url: "https://github.com/uutils/awk/pull/240",
    merged: "2026-12-18",
    additions: 196,
    deletions: 3,
    mergedBy: "sylvestre",
    project: "uutils",
  },
  {
    repository: "uutils/awk",
    number: 244,
    title: "awk: do not run the program with --pretty-print",
    url: "https://github.com/uutils/awk/pull/244",
    merged: "2026-12-17",
    additions: 18,
    deletions: 0,
    mergedBy: "Alonely0",
    project: "uutils",
  },
  {
    repository: "YaolingYang/SparsePainter",
    number: 14,
    title: "Fix Armadillo build with CMake 4",
    url: "https://github.com/YaolingYang/SparsePainter/pull/14",
    merged: "2026-12-17",
    additions: 1,
    deletions: 1,
    mergedBy: "YaolingYang",
    project: "sparsepainter",
  },
  {
    repository: "rokartur/rscode",
    number: 1010,
    title: "fix(editor): keep peek and model editors' cursors inside the text",
    url: "https://github.com/rokartur/rscode/pull/1010",
    merged: "2026-12-17",
    additions: 37,
    deletions: 2,
    mergedBy: "rokartur",
    project: "rscode",
  },
  {
    repository: "rwdavies/STITCH",
    number: 122,
    title: "Avoid quadratic push_back when reading reference haplotype VCF",
    url: "https://github.com/rwdavies/STITCH/pull/122",
    merged: "2026-12-17",
    additions: 53,
    deletions: 17,
    mergedBy: "Zilong-Li",
    project: "stitch",
    // The largest row of the PR description's table: Rcpp_get_hap_info_from_vcf
    // on a 200-sample phased reference VCF, median of 3 runs, Apple M-series.
    benchmark: {
      task: "Reading a reference haplotype panel",
      size: "80,000 sites",
      unit: 'seconds',
      before: 31.966,
      after: 0.347,
    },
  },
  {
    repository: "AI-sandbox/ADAMIXTURE",
    number: 16,
    title: "fix(projection): fit P in the genotype's allele orientation",
    url: "https://github.com/AI-sandbox/ADAMIXTURE/pull/16",
    merged: "2026-12-16",
    additions: 195,
    deletions: 19,
    mergedBy: "joansaurina",
    project: "adamixture",
  },
  {
    repository: "uutils/awk",
    number: 236,
    title: "interpreter: run range patterns from start through end",
    url: "https://github.com/uutils/awk/pull/236",
    merged: "2026-12-16",
    additions: 118,
    deletions: 3,
    mergedBy: "Alonely0",
    project: "uutils",
  },
  {
    repository: "uutils/coreutils",
    number: 17536,
    title: "df: drop the macOS-only Capacity column",
    url: "https://github.com/uutils/coreutils/pull/17536",
    merged: "2026-12-16",
    additions: 45,
    deletions: 100,
    mergedBy: "sylvestre",
    project: "uutils",
  },
  {
    repository: "uutils/awk",
    number: 234,
    title: "awk: apply -v assignments before BEGIN",
    url: "https://github.com/uutils/awk/pull/234",
    merged: "2026-12-16",
    additions: 391,
    deletions: 96,
    mergedBy: "sylvestre",
    project: "uutils",
  },
  {
    repository: "morluto/rea",
    number: 19531,
    title: "feat(yara): drive YARA-X yr when it is the available command",
    url: "https://github.com/morluto/rea/pull/19531",
    merged: "2026-12-16",
    additions: 2878,
    deletions: 138,
    mergedBy: "vincentkoc",
    project: "rea",
  },
  {
    repository: "uutils/awk",
    number: 239,
    title: "cli: keep the leading = of an attached -F value",
    url: "https://github.com/uutils/awk/pull/239",
    merged: "2026-12-15",
    additions: 238,
    deletions: 2,
    mergedBy: "sylvestre",
    project: "uutils",
  },
  {
    repository: "uutils/awk",
    number: 237,
    title: "lexer: keep the backslash of an escaped | or \\ in a regex literal",
    url: "https://github.com/uutils/awk/pull/237",
    merged: "2026-12-15",
    additions: 22,
    deletions: 1,
    mergedBy: "sylvestre",
    project: "uutils",
  },
  {
    repository: "aaronriekenberg/rust-parallel",
    number: 153,
    title: "Add {.} {/} {//} {/.} path replacement strings",
    url: "https://github.com/aaronriekenberg/rust-parallel/pull/153",
    merged: "2026-12-14",
    additions: 207,
    deletions: 0,
    mergedBy: "aaronriekenberg",
    project: "rust-parallel",
  },
  {
    repository: "GrapheneOS/platform_packages_apps_Dialer",
    number: 75,
    title: "fix call log crash when grouping a null number with a '#' number",
    url: "https://github.com/GrapheneOS/platform_packages_apps_Dialer/pull/75",
    merged: "2026-12-13",
    additions: 67,
    deletions: 3,
    mergedBy: "thestinger",
    project: "grapheneos",
  },
  {
    repository: "GrapheneOS/platform_packages_apps_ThemePicker",
    number: 28,
    title: "adjust more settings string for other English locales",
    url: "https://github.com/GrapheneOS/platform_packages_apps_ThemePicker/pull/28",
    merged: "2026-12-11",
    additions: 4,
    deletions: 4,
    mergedBy: "thestinger",
    project: "grapheneos",
  },
  {
    repository: "GrapheneOS/Messaging",
    number: 487,
    title: "Show a notice above the message field while the conversation's SIM is connected to a satellite network",
    url: "https://github.com/GrapheneOS/Messaging/pull/487",
    merged: "2026-11-09",
    additions: 1017,
    deletions: 3,
    mergedBy: "thestinger",
    project: "grapheneos",
  },
  {
    repository: "GrapheneOS/platform_frameworks_opt_telephony",
    number: 19,
    title: "publish satellite disabled when satellite service is unsupported",
    url: "https://github.com/GrapheneOS/platform_frameworks_opt_telephony/pull/19",
    merged: "2026-10-31",
    additions: 65,
    deletions: 2,
    mergedBy: "thestinger",
    project: "grapheneos",
  },
  {
    repository: "GrapheneOS/adevtool",
    number: 378,
    title: "restore android.hardware.telephony.satellite feature declaration",
    url: "https://github.com/GrapheneOS/adevtool/pull/378",
    merged: "2026-10-31",
    additions: 211,
    deletions: 31,
    mergedBy: "thestinger",
    project: "grapheneos",
  },
  {
    repository: "OpenBubbles/OpenPigeon",
    number: 50,
    title: "Ship Swappy's Java classes to stop in-memory DEX loading",
    url: "https://github.com/OpenBubbles/OpenPigeon/pull/50",
    merged: "2026-09-07",
    additions: 462,
    deletions: 0,
    mergedBy: "ty8447",
    project: "openpigeon",
  },
  {
    repository: "lrhodin/corten-matrix",
    number: 39,
    title: "Add FaceTime command flow and auto-approval improvements + More rustpush wiring",
    merged: "2026-04-15",
    additions: 3806,
    deletions: 89,
    mergedBy: "mackid1993",
    project: "corten-matrix",
  },
  {
    repository: "BlueBubblesApp/bluebubbles-app",
    number: 2928,
    title: "opt-in to MTE async mode",
    url: "https://github.com/BlueBubblesApp/bluebubbles-app/pull/2928",
    merged: "2025-12-06",
    additions: 1,
    deletions: 0,
    mergedBy: "zlshames",
    project: "bluebubbles",
  },
  {
    repository: "retrobits/son_of_hunkypunk",
    number: 55,
    title: "fix for scope storage",
    url: "https://github.com/retrobits/son_of_hunkypunk/pull/55",
    merged: "2025-07-13",
    additions: 113,
    deletions: 43,
    mergedBy: "retrobits",
    project: "hunkypunk",
  },
  {
    repository: "retrobits/son_of_hunkypunk",
    number: 54,
    title: "Fix for save and restore",
    url: "https://github.com/retrobits/son_of_hunkypunk/pull/54",
    merged: "2025-07-09",
    additions: 19,
    deletions: 16,
    mergedBy: "retrobits",
    project: "hunkypunk",
  },
  {
    repository: "retrobits/son_of_hunkypunk",
    number: 53,
    title: "Fixed adding games and modernized so we can move to api 36",
    url: "https://github.com/retrobits/son_of_hunkypunk/pull/53",
    merged: "2025-07-08",
    additions: 743,
    deletions: 239,
    mergedBy: "retrobits",
    project: "hunkypunk",
  },
  {
    repository: "retrobits/son_of_hunkypunk",
    number: 50,
    title: "Updated so that it will build and run on modern android",
    url: "https://github.com/retrobits/son_of_hunkypunk/pull/50",
    merged: "2025-06-30",
    additions: 315,
    deletions: 151,
    mergedBy: "retrobits",
    project: "hunkypunk",
  },
  {
    repository: "mullvad/mullvadvpn-app",
    number: 8338,
    title: "Enable opt-in to MTE async mode",
    url: "https://github.com/mullvad/mullvadvpn-app/pull/8338",
    merged: "2025-06-18",
    additions: 2,
    deletions: 0,
    mergedBy: "albin-mullvad",
    project: "mullvad",
  },
  {
    repository: "BlueBubblesApp/bluebubbles-app",
    number: 2842,
    title: "Remeber reply state",
    url: "https://github.com/BlueBubblesApp/bluebubbles-app/pull/2842",
    merged: "2024-11-09",
    additions: 39,
    deletions: 9,
    mergedBy: "zlshames",
    project: "bluebubbles",
  },
  {
    repository: "BlueBubblesApp/bluebubbles-server",
    number: 696,
    title: "fix notification issue in server",
    url: "https://github.com/BlueBubblesApp/bluebubbles-server/pull/696",
    merged: "2024-11-07",
    additions: 24,
    deletions: 30,
    mergedBy: "zlshames",
    project: "bluebubbles",
  },
  {
    repository: "OutlineFoundation/outline-server",
    number: 143,
    title: "DigitalOcean Agent for Monitoring",
    url: "https://github.com/OutlineFoundation/outline-server/pull/143",
    merged: "2018-07-16",
    additions: 8,
    deletions: 1,
    mergedBy: "trevj",
    project: "outline",
  },
];

/** The first note leads the section, set large (`splitLeadNote`). */
export const maintainerNotes: MaintainerNote[] = [
  {
    quote: "This is a complicated feature; I'm surprised we had the tools to implement this in so few lines.",
    author: 'Alonely0',
    repository: 'uutils/awk',
    number: 240,
    context: 'for-in loops in the awk interpreter',
    url: 'https://github.com/uutils/awk/pull/240#pullrequestreview-6387612929',
  },
  {
    quote: "that's exactly my kind of hacky.",
    author: 'Alonely0',
    repository: 'uutils/awk',
    number: 236,
    context: 'Range patterns in the awk interpreter, run from start through end',
    url: 'https://github.com/uutils/awk/pull/236#pullrequestreview-6350144196',
  },
  {
    quote: 'This is a nice PR with clear changes. We missed this default quadratic behaviour of Rcpp vectors.',
    author: 'Zilong-Li',
    repository: 'rwdavies/STITCH',
    number: 122,
    context: 'Reading a reference haplotype panel in linear time instead of quadratic',
    url: 'https://github.com/rwdavies/STITCH/pull/122#issuecomment-7799015914',
  },
  {
    quote: "Thanks again for your contribution, the thorough testing and the benchmarks. This is a feature I've been looking forward to !",
    author: 'ODAncona',
    repository: 'mufeedvh/code2prompt',
    number: 364,
    // 134,377 -> 29,723 tokens on the project's crates/ (#364); the maintainer repeats the figure in #366, which integrated it.
    context: 'A --compress mode that keeps signatures and drops bodies: about 78% fewer tokens on the project’s own code',
    url: 'https://github.com/mufeedvh/code2prompt/pull/364#issuecomment-7964585265',
  },
  {
    quote: 'Thanks for catching this and for the clean reproduction and single-pass fix!',
    author: 'joansaurina',
    repository: 'AI-sandbox/ADAMIXTURE',
    number: 16,
    context: 'Projection fitted allele frequencies in the wrong orientation',
    url: 'https://github.com/AI-sandbox/ADAMIXTURE/pull/16#issuecomment-7765309727',
  },
  {
    quote: "Looks good to me, thanks, I'm happy to see this merged in.",
    author: 'rwdavies',
    repository: 'rwdavies/STITCH',
    number: 122,
    context: 'The same STITCH fix, from the project’s author',
    url: 'https://github.com/rwdavies/STITCH/pull/122#issuecomment-7792602305',
  },
  {
    quote: 'thank you for your contribution! This improvement will likely be included in 2025.6.',
    author: 'albin-mullvad',
    repository: 'mullvad/mullvadvpn-app',
    number: 8338,
    context: 'Opting the Android app in to hardware memory tagging (MTE)',
    url: 'https://github.com/mullvad/mullvadvpn-app/pull/8338#issuecomment-2983044637',
  },
  {
    quote: 'I like what I see.',
    author: 'zlshames',
    repository: 'BlueBubblesApp/bluebubbles-server',
    number: 696,
    context: 'Fixing the server’s notifications',
    url: 'https://github.com/BlueBubblesApp/bluebubbles-server/pull/696#issuecomment-2375594909',
  },
];

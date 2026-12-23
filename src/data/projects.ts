import { repositoryFields } from './repoVisibility';
import { getPageUrl } from './site';

/** Names an interactive mini-game to render alongside a project's featured card. */
export type InteractiveDemo =
  | 'dna-snp-game'
  | 'reaction-time-game'
  | 'predator-prey-chase'
  | 'toxoplasma-maze'
  | 'tohoku-dialect-game'
  | 'collective-intelligence-game'
  | 'ephemeral-room-game'
  | 'twice-exceptional-game'
  | 'divergent-thinking-game'
  | 'uds-frame-decoder'
  | 'oram-access-game'
  | 'small-world-path'
  | 'room-memory-field'
  | 'homestead-outbox';

export interface Project {
  title: string;
  description: string;
  /**
   * Public URL for the work. Omitted when the work lives in a private
   * repository: a card must never send a visitor to a GitHub 404, and the
   * external-links ledger would (rightly) flag one as dead.
   */
  link?: string;
  /** GitHub `owner/name`, when the work is a repository (see repoVisibility.ts). */
  repository?: string;
  tags: string[];
  period: string;
  cta?: string;
  featured?: boolean;
  interactiveDemo?: InteractiveDemo;
}

export const projects: Project[] = [
  {
    title: "Tantalum: A Hardened Browser for macOS",
    description: "A macOS port of Trivalent, secureblue's hardened Chromium for Linux, which carries patches from GrapheneOS's Vanadium. Tantalum applies both patch series with exact context and adds 99 macOS patches of its own, then builds Chromium with stronger compiler protections, Apple's hardened runtime, per-process entitlements and, where the hardware has it, Enhanced Security. It sends no telemetry and runs no Google service without an account: component updates carry security data only, through Vanadium's proxies. Its build, packaging and settings tools are Rust that forbids unsafe code, and each release's checksum list is signed twice, with ML-DSA-87 and SLH-DSA, so the app installs an update only when both post-quantum signatures check out. An early test build for Apple-silicon Macs, not endorsed by either upstream project.",
    tags: ["Chromium", "Rust", "macOS", "Browser Security"],
    period: "Dec 2026",
    ...repositoryFields('cameronaaron/Tantalum'),
  },
  {
    title: "dog-breed: Breed Ancestry from a Dog's DNA",
    description: "One command takes whatever a dog's DNA comes as (an Embark download, a chip file, a VCF, or raw sequencing reads, on either dog genome build) and estimates its breed mix against a reference panel of 3,008 dogs from 250 breeds, plus wolves. The estimator is exact maximum likelihood (mixSQP), chosen after ADMIXTURE stalled at 248 breeds and ADAMIXTURE read its frequency file in the opposite allele orientation. On another lab's dogs that never touched the panel, 672 of 715 purebreds came back at least 90% their own breed (breeds the panel cannot tell apart pooled). From 0.5x saliva reads of one real dog it answered in 11 minutes: bichon frise 41%, toy and miniature poodle 43%, against Darwin's Ark's own call of poodle 42%, bichon frise 34%. The work sent fixes upstream to STITCH, ADAMIXTURE and SparsePainter.",
    tags: ["Python", "Population Genetics", "Bioinformatics", "Statistics"],
    period: "Dec 2026",
    ...repositoryFields('cameronaaron/dog-breed'),
  },
  {
    title: "Firewatch: Wildfire Evacuation Alerts",
    description: "Watches the places you care about for wildfire. It merges CAL FIRE incidents with NASA FIRMS satellite hotspots, measures how far each fire is and whether it is closing in, and rates every place from SAFE to EVACUATE, with fire-weather danger from the Fosberg index. It runs as a FastAPI service that trains a spread model on its own distance history and serves it only after the model passes a promotion gate, or as a Cloudflare edge app whose predictions say they are heuristics.",
    tags: ["Python", "FastAPI", "Cloudflare Workers", "Public Safety"],
    period: "Oct 2026 - Dec 2026",
    ...repositoryFields('cameronaaron/firewatch'),
  },
  {
    title: "admit: Nursing Applications as Code",
    description: "A Rust command-line tool that keeps an applicant's nursing-school applications consistent with a single profile they write in TOML. For NursingCAS and the other Liaison CAS portals, and for Slate, it reads the live application, shows exactly what would change, applies it, then plans again to prove nothing is left. Transcript parsers reconcile every result against the totals the transcript itself prints and are fuzzed on mutated pages; an audit lists every program's deadlines soonest first; and the profile is checked against the applicant's own website. Open source under AGPL-3.0, with personal data kept out of the repository. Newer work is still private and will be published later: submit commands that send only when re-run with a token computed from their exact preview, so a page that changed in between (a statement, a fee, a name) is refused before anything is written; the GPA arithmetic that prerequisite eligibility is judged by, proved correct with Verus in exact integers; transfer-credit checks against ASSIST, California's official articulation database; and ML-KEM-1024 post-quantum sealing for whatever it keeps on a server.",
    tags: ["Rust", "Automation", "Infrastructure as Code", "Nursing Admissions"],
    period: "Oct 2026 - Present",
    ...repositoryFields('cameronaaron/admit'),
  },
  {
    title: "Corten-Matrix: iMessage in Any Matrix Client (contributor)",
    description: "A Rust and Go bridge, built on rustpush and mautrix bridgev2, that connects straight to Apple's iMessage servers so messages can be sent and received from any Matrix client, with no Mac relay at runtime. Contributed 27 commits, among them the FaceTime command flow and incoming-call notices, Find My, iCloud Shared Albums and StatusKit (Focus status) commands, and the rustpush wiring behind them, merged as one large pull request.",
    tags: ["Rust", "Go", "Matrix Protocol", "Reverse Engineering"],
    period: "Mar 2026 - Apr 2026",
    ...repositoryFields('lrhodin/corten-matrix'),
  },
  {
    title: "Homestead: Operations Core for Sun Brewed Homestead",
    description: "One Rust service (Axum, Postgres) that runs a community farm's day-to-day operations — plantings, harvests, tasks, animals, inventory, volunteer hours, the farm stand — and keeps Discord and Linear in sync through a transactional outbox. Every write commits its event in the same transaction; deliveries retry with backoff into a dead-letter queue, and Linear issues get IDs derived from what they mirror, so a retried delivery finds its issue instead of duplicating it. Permissions are capabilities, bundled per role. Discord, Linear, GitHub, Zeffy, Buffer and Documenso are each described by a TOML file in the repo, and CI keeps file and system in step both ways: it applies repo edits, writes edits made in the apps back to TOML, and stops on a conflict.",
    tags: ["Rust", "Postgres", "Event-Driven Architecture", "Nonprofit Operations"],
    period: "Sep 2026 - Present",
    interactiveDemo: "homestead-outbox",
    ...repositoryFields('cameronaaron/homestead-core'),
  },
  {
    title: "The Room Remembers You",
    description: "An offline gallery installation. A camera is reduced on the spot to anonymous motion cells — no frame is kept — and a WebGL2 field of up to 360,000 particles follows the room's memory of where people walked. Stillness leaves a deeper mark than motion, memories decay and mutate each time they are recalled, and occasionally one comes back false. Voices are held in RAM for the visit only; nothing leaves the machine.",
    tags: ["Interactive Installation", "WebGL2", "Privacy by Design", "TypeScript"],
    period: "Sep 2026",
    interactiveDemo: "room-memory-field",
    ...repositoryFields('cameronaaron/the-room-remembers-you'),
  },
  {
    title: "Mechanic: Open Vehicle Diagnostics",
    description: "Vehicle diagnostics in Rust, built around a community module database: one TOML file per ECU, and every data identifier ships with the raw response bytes it must decode to, checked in CI so a reviewer never has to trust a contributor's bit offsets. Includes an ELM327/ISO-TP/SocketCAN transport, UDS and OBD-II services, a hazard gate on actuator routines, and a decoder for FORScan's database format. Not yet run against physical hardware, and it says so.",
    tags: ["Rust", "Automotive Diagnostics", "UDS / OBD-II", "Reverse Engineering"],
    period: "Sep 2026",
    ...repositoryFields('cameronaaron/Machanic'),
    interactiveDemo: "uds-frame-decoder",
  },
  {
    title: "novachannel: Metadata-Resistant Messaging in Rust",
    description: "A five-crate research workspace: hybrid classical/post-quantum X3DH and a forward-secret ratchet, zero-knowledge rate-limiting nullifiers proved with a STARK, Path ORAM so a server can't tell whose record it touched, and FROST threshold signing (RFC 9591). Documented as unaudited — its own review withdrew an earlier differential-privacy claim and corrected the proof-security figure from ~148 to 127 bits.",
    tags: ["Rust", "Cryptography", "Post-Quantum", "Privacy Engineering"],
    period: "Aug 2026 - Sep 2026",
    ...repositoryFields('cameronaaron/novachannel'),
    interactiveDemo: "oram-access-game",
  },
  {
    title: "Social Graph Crawler & Network Map",
    description: "A Python crawler and visualizer that maps a personal Instagram network out to friends-of-friends: Leiden community detection, approximate betweenness, and a tour mode that animates the true BFS shortest path between friend groups. Checkpoints are written atomically and refuse to shrink, after one corrupt-file overwrite cost 200 crawled records.",
    tags: ["Python", "Network Science", "Graph Algorithms", "Data Engineering"],
    period: "Feb 2026 - Sep 2026",
    ...repositoryFields('cameronaaron/insa'),
    interactiveDemo: "small-world-path",
  },
  {
    title: "Matrix Archive (Go port)",
    description: "A Go rewrite of Oliver Steele's 2018 Dinacon Matrix room archiver, rebuilt on mautrix-go with end-to-end-encrypted room support, Beeper login, DuckDB storage with message de-duplication, and HTML, text, JSON, and YAML export with local image download.",
    tags: ["Go", "Matrix Protocol", "DuckDB", "Digital Archiving"],
    period: "Aug 2025 - Aug 2026",
    ...repositoryFields('cameronaaron/matrix-archive'),
  },
  {
    title: "Bridging Transitions Poster, Stanford Neurodiversity Summit 2026",
    description: "Presented the M.Ed. capstone as a non-research poster at the 2026 Stanford Neurodiversity Summit (Session 2, Sep 19, 2026): a strength-based video series for thrice-exceptional Black male students, with one concrete change each campus office can make.",
    link: getPageUrl('/bridging-transitions'),
    tags: ["Neurodiversity", "Poster", "Higher Education", "Thrice-Exceptional"],
    period: "Sep 2026",
    cta: "Poster Companion",
  },
  {
    title: "Bridging Transitions: Video-Based Educational Content on Thrice-exceptional Black Male Students' Higher Education Journey",
    description: "Graduate capstone project producing a five-part educational video series on identification challenges, transition barriers, strength-based practices, social-emotional experiences, and institutional recommendations.",
    link: getPageUrl('/capstone'),
    tags: [
      "Thrice-Exceptional",
      "Gifted Education",
      "Higher Education",
      "Arts-Based Research",
      "Culturally Responsive Education",
      "Community Cultural Wealth",
    ],
    period: "Spring 2026",
    cta: "Capstone Project",
    featured: true,
  },
  {
    title: "Lapses in Sustained Attention Predicted by Changes in Visually-Guided Movements",
    description: "Vision Sciences Society Annual Meeting research linking motor behavior and cognitive attention patterns with translational clinical implications.",
    link: "https://doi.org/10.1167/jov.21.9.2719",
    tags: ["Neuroscience", "EEG", "Attention", "Research"],
    period: "May 2021",
    cta: "View Abstract",
    featured: true,
    interactiveDemo: "reaction-time-game",
  },
  {
    title: "Predatory and Prey Behavior Modifying MIP Robots",
    description: "Research project developing robotic systems that simulate predator-prey interactions using modified MIP (Mobile Inverted Pendulum) robots with custom Arduino controllers and IR communication.",
    link: "https://www.conncoll.edu/academics/internships-student-research/student-research-projects/",
    tags: ["Robotics", "Behavioral AI", "Arduino", "Research"],
    period: "2021",
    cta: "View Project",
    interactiveDemo: "predator-prey-chase",
  },
  {
    title: "Genetic RefleXions Magic Mirror",
    description: "Award-winning interdisciplinary capstone integrating genomics, psychology, and computer science for interactive genomic data visualization.",
    link: "https://www.conncoll.edu/academics/internships-student-research/student-research-projects/genetic-reflexions-a-magic-mirror-that-displays-genetic-info-about-the-person-with-their-reflection.html",
    tags: ["Bioinformatics", "Genomics", "Python", "Capstone"],
    period: "May 2021",
    cta: "Read Project",
    featured: true,
    interactiveDemo: "dna-snp-game",
  },
  {
    title: "Stanford Neurodiversity Summit Panel",
    description: "Panelist on K-12 Panel 1, the \"Neurodivergent Student Panel,\" at the 2021 Stanford Neurodiversity Summit, alongside Ryan Neale, Cynthia Wen, and Martika Theis.",
    link: "https://med.stanford.edu/neurodiversity/SNS2021/program.html",
    tags: ["Neurodiversity", "Public Speaking", "Advocacy"],
    period: "Nov 2021",
    cta: "View Program",
  },
  {
    title: "Finding the Perfect Fit: The 2e-Friendly Workplace",
    description: "Published article in 2E News exploring workplace conditions, supports, and strengths-based outcomes for twice-exceptional professionals.",
    link: "https://www.2enews.com/",
    tags: ["Publication", "Twice-Exceptional", "Workplace"],
    period: "Spring 2019",
    cta: "Visit Publication",
    interactiveDemo: "twice-exceptional-game",
  },
  {
    title: "Bridges 2e Center Vision & Leadership Symposium",
    description: "Panelist presentation on cognitive diversity, educational pathways, and leadership development.",
    link: "https://2esymposium.com/speaker-attendee-biographies-a-f/",
    tags: ["Leadership", "Education", "Panel"],
    period: "Oct 2019",
    cta: "View Speaker Profile",
  },
  {
    title: "thehellisthis.com",
    description: "Anonymous chat experiment: a Rust (Axum) WebSocket server in a Cloudflare Container, with markdown support, disappearing custom rooms, and a main room that fades after ten quiet minutes unless people keep the conversation going. No accounts and no database; every room lives in memory.",
    tags: ["Rust", "Cloudflare Workers", "Ephemeral Chat", "Social Art", "Anonymous"],
    period: "2025 - Present",
    // Links the public source, not the live site: the site's single container
    // answered 503 from 2026-11-11, and on 2026-12-22 the domain answered 200
    // with a different site (a Bible search). Point it back only once the chat
    // itself loads there; a 200 alone does not show that.
    ...repositoryFields('cameronaaron/thehellisthis'),
    interactiveDemo: "ephemeral-room-game",
  },
  {
    title: "4me Welcomes Cameron Aaron",
    description: "Public profile feature discussing background across software, operations, and interdisciplinary career development.",
    link: "https://www.xurrent.com/blog/4me-welcomes-cameron-aaron",
    tags: ["Profile", "Technology", "Career"],
    period: "2023",
    cta: "Read Feature",
  },
  {
    title: "Top Emerging Talent - Pangea Summer 2021",
    description: "Recognized in Pangea's Top Emerging Talent cohort for early career technical and leadership potential.",
    link: "https://www.about.pangea.app/top-emerging-talent/summer-21",
    tags: ["Recognition", "Talent Program", "Technology"],
    period: "Summer 2021",
    cta: "View Cohort",
  },
  {
    title: "Internships: By the Dozen",
    description: "Connecticut College news feature covering internship contributions and applied interdisciplinary work.",
    link: "https://www.conncoll.edu/news/news-archive/2020/a-dozen-internships/",
    tags: ["Media", "Internships", "Interdisciplinary"],
    period: "2020",
    cta: "Read Article",
  },
  {
    title: "The Real Magical Girls",
    description: "ResearchGate-listed paper analyzing genre deconstruction and narrative structure in media studies.",
    link: "https://www.researchgate.net/publication/341276786_The_Real_Magical_Girls?_tp=eyJjb250ZXh0Ijp7ImZpcnN0UGFnZSI6InByb2ZpbGUiLCJwYWdlIjoicHJvZmlsZSJ9fQ",
    tags: ["Publication", "Media Studies", "Research"],
    period: "May 2020",
    cta: "View on ResearchGate",
  },
  {
    title: "Creating the Perfect Fit: Turning ADD Into an Asset",
    description: "LinkedIn Pulse essay on reframing Attention Deficit Disorder as a driver of creativity, thinking, and motivation rather than a limitation.",
    link: "https://www.linkedin.com/pulse/creating-perfect-fit-turning-add-asset-cameron-aaron",
    tags: ["Publication", "Neurodiversity", "ADHD"],
    period: "Jun 2020",
    cta: "Read Article",
    interactiveDemo: "divergent-thinking-game",
  },
  {
    title: "My Journey in Integrating Art and Technology to Enhance the Human Experience",
    description: "LinkedIn Pulse essay on his induction as a Scholar of the Ammerman Center for Arts and Technology and the interdisciplinary art-technology projects that followed.",
    link: "https://www.linkedin.com/pulse/my-journey-integrating-art-technology-enhance-human-experience-aaron",
    tags: ["Publication", "Arts-Based Research", "Ammerman Center"],
    period: "Dec 2019",
    cta: "Read Article",
  },
  {
    title: "Behavioral Medicine Career: Paperbrief Literature Review",
    description: "LinkedIn Pulse essay exploring the intersection of behavioral medicine and career development, examining key literature and practical applications.",
    link: "https://www.linkedin.com/pulse/behavioral-medicine-career-paperbrief-literature-review-aaron-",
    tags: ["Publication", "Behavioral Medicine", "Research"],
    period: "May 2021",
    cta: "Read Article",
  },
  {
    title: "Social Intelligence Effect on Team Dynamic",
    description: "LinkedIn Pulse essay examining how social intelligence influences team dynamics and interpersonal effectiveness in collaborative settings.",
    link: "https://www.linkedin.com/pulse/social-intelligence-effect-team-dynamic-cameron-aaron-",
    tags: ["Publication", "Leadership", "Team Dynamics"],
    period: "May 2021",
    cta: "Read Article",
    interactiveDemo: "collective-intelligence-game",
  },
  {
    title: "Differences Between Standard Japanese & Tohoku Dialects",
    description: "LinkedIn Pulse essay exploring linguistic differences between standard Japanese and Tohoku regional dialects.",
    link: "https://www.linkedin.com/pulse/differences-standard-japanese-tohoku-dialects-cameron-aaron-",
    tags: ["Publication", "Linguistics", "Cultural Studies"],
    period: "2020",
    cta: "Read Article",
    interactiveDemo: "tohoku-dialect-game",
  },
  {
    title: "Toxoplasma Gondii Modifies Personality",
    description: "LinkedIn Pulse essay on personality implications connected to Toxoplasma gondii infection.",
    link: "https://www.linkedin.com/pulse/toxoplasma-gondii-modifies-personality-cameron-aaron",
    tags: ["Publication", "Psychology", "Research"],
    period: "Jun 2020",
    cta: "Read Article",
    interactiveDemo: "toxoplasma-maze",
  },
  {
    title: "EAS 101 Essay",
    description: "LinkedIn Pulse essay on East Asian Studies coursework discussing historical dynamics in regional conflict and policy impact.",
    link: "https://www.linkedin.com/pulse/eas-101-essay-cameron-aaron",
    tags: ["Publication", "History", "Research"],
    period: "May 2020",
    cta: "Read Article",
  },
  {
    title: "Clues Inc: Tale of Divergent Superhero Draft",
    description: "LinkedIn Pulse creative fiction piece exploring a divergent superhero narrative and character development.",
    link: "https://www.linkedin.com/pulse/clues-inc-tale-divergent-superhero-draft-cameron-aaron",
    tags: ["Publication", "Creative Writing", "Fiction"],
    period: "2020",
    cta: "Read Article",
  },
];

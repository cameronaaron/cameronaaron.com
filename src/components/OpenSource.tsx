import SectionHeader from '@/components/ui/SectionHeader';
import type React from 'react';
import { maintainerNotes, mergedPullRequests, upstreamProjects, type MaintainerNote, type MergedPullRequest } from '@/data/openSource';
import {
  buildProjectNameMap,
  describeBenchmark,
  describeCalendar,
  diffBar,
  formatFactor,
  formatMergeDate,
  groupPullRequestsByProject,
  headlineBenchmarks,
  largestChange,
  monthLabels,
  pluralize,
  projectAnchor,
  projectWall,
  pullRequestLabel,
  splitLeadNote,
  summarizeContributions,
  weeklyMergeCalendar,
  BENCHMARK_ADJECTIVE,
  CALENDAR_YEAR,
  formatCount,
  MERGE_LEVEL_CLASS,
  WALL_SIZE_CLASS,
  type HeadlineBenchmark,
} from '@/components/open-source/open-source-logic';

// Server Component: every number, bar and square below is computed once, at
// build, from src/data/openSource.ts. The reactions are CSS (mark-link, lift),
// so the section ships no JavaScript.

/** GitHub's merge glyph: two branches joining. Drawn here, not imported. */
function MergeIcon() {
  return (
    // One path, not three circles and a path: this icon repeats on every
    // pull request, and the page has an element budget (lighthouserc.json).
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <path d="M4.5 1.25a1.75 1.75 0 1 1 0 3.5a1.75 1.75 0 1 1 0-3.5ZM4.5 11.25a1.75 1.75 0 1 1 0 3.5a1.75 1.75 0 1 1 0-3.5ZM12 6.25a1.75 1.75 0 1 1 0 3.5a1.75 1.75 0 1 1 0-3.5ZM4.5 4.75v6.5M4.5 4.75c0 2.25 1.5 3.25 5.75 3.25" />
    </svg>
  );
}

function MergedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-merged px-2 py-0.5 text-xs font-semibold text-merged-foreground" aria-hidden="true">
      <MergeIcon />
      Merged
    </span>
  );
}

function DiffBar({ additions, deletions, largest }: { additions: number; deletions: number; largest: number }) {
  const bar = diffBar(additions, deletions, largest);
  return (
    <span className="mt-2 flex items-center gap-3 font-data text-xs">
      {/* One element: .diff-bar paints both colours as a gradient, since this repeats on every pull request. */}
      <span
        className="diff-bar h-1.5 w-28 shrink-0 rounded-full bg-foreground/10"
        style={{ '--diff-added': `${bar.addedPercent}%`, '--diff-deleted': `${bar.deletedPercent}%` } as React.CSSProperties}
        aria-hidden="true"
      />
      <span className="text-success">+{formatCount(additions)}</span>
      <span className="text-danger">−{formatCount(deletions)}</span>
    </span>
  );
}

/** A pull request's text, linked to it unless the repository is private. */
function PullRequestText({ pr, className, children }: { pr: MergedPullRequest; className: string; children: React.ReactNode }) {
  return pr.url ? (
    <a href={pr.url} target="_blank" rel="noopener noreferrer" className={className}>
      <span className="mark-link">{children}</span>
    </a>
  ) : (
    <p className={className}>{children}</p>
  );
}

/** One measured result, its factor set large: "92× faster", "5.9× smaller". */
function BenchmarkPanel({ headline, projectName }: { headline: HeadlineBenchmark; projectName: string | undefined }) {
  const { pullRequest, benchmark, factor } = headline;
  return (
    <div className="flex flex-col items-start rounded-3xl border border-foreground/10 bg-surface p-6 md:p-10">
      <p className="font-display leading-none text-foreground">
        <span className="rounded-2xl bg-accent px-4 text-7xl text-accent-foreground md:text-9xl">{formatFactor(factor)}</span>
        <span className="mt-3 block text-2xl md:text-3xl">{BENCHMARK_ADJECTIVE[benchmark.unit]}</span>
      </p>
      <p className="mt-6 font-display text-2xl leading-snug text-foreground md:text-3xl">
        {benchmark.task} in {projectName}
      </p>
      <p className="mt-3 font-data text-base text-muted-foreground">{describeBenchmark(benchmark)}</p>
      <PullRequestText pr={pullRequest} className="mt-4 inline-flex min-h-6 items-center text-sm font-semibold text-foreground">
        {pullRequestLabel(pullRequest)}: {pullRequest.title}
      </PullRequestText>
    </div>
  );
}

function NoteAttribution({ note }: { note: MaintainerNote }) {
  return (
    <>
      <a
        href={note.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-6 items-center font-semibold text-foreground"
        aria-label={`${note.author}'s comment on ${note.repository} pull request ${note.number}`}
      >
        <span className="mark-link">@{note.author}</span>
      </a>
      <span> on {note.repository} #{note.number}</span>
    </>
  );
}

export default function OpenSource() {
  const summary = summarizeContributions(mergedPullRequests);
  const groups = groupPullRequestsByProject(upstreamProjects, mergedPullRequests);
  const wall = projectWall(groups);
  const largest = largestChange(mergedPullRequests);
  const { lead, rest } = splitLeadNote(maintainerNotes);
  const headlines = headlineBenchmarks(mergedPullRequests);
  const projectNames = buildProjectNameMap(upstreamProjects);
  const weeks = weeklyMergeCalendar(mergedPullRequests, CALENDAR_YEAR);
  const labels = monthLabels(weeks);
  const columns = { gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` };

  return (
    <section id="open-source" className="py-20 md:py-28" aria-labelledby="open-source-heading">
      <div className="container mx-auto px-6">
        <SectionHeader
          headingId="open-source-heading"
          title="Merged Upstream"
          subtitle="Fixes and features accepted into other people's open-source projects, from a hardened Android to population-genetics tools"
        />

        <figure className="grid grid-cols-1 gap-6 md:grid-cols-[auto_minmax(0,1fr)] md:gap-10">
          <span
            className="flex h-16 w-16 items-start justify-center rounded-2xl bg-accent font-display text-7xl leading-none text-accent-foreground md:h-24 md:w-24 md:text-9xl"
            aria-hidden="true"
          >
            “
          </span>
          <div>
            <blockquote className="font-display text-3xl leading-tight text-foreground md:text-5xl xl:text-6xl">{lead.quote}</blockquote>
            <figcaption className="mt-6 text-base text-muted-foreground">
              <NoteAttribution note={lead} />
              <span className="mt-1 block text-sm">{lead.context}</span>
            </figcaption>
          </div>
        </figure>

        <div className="mt-12 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {headlines.map((headline) => (
            <BenchmarkPanel
              key={headline.benchmark.unit}
              headline={headline}
              projectName={projectNames.get(headline.pullRequest.project)}
            />
          ))}
        </div>

        <div className="reveal-cascade mt-12 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rest.map((note) => (
            <figure key={note.url} className="reveal flex flex-col rounded-2xl border border-foreground/10 bg-surface p-5">
              <blockquote className="flex-1 font-display text-lg leading-snug text-foreground">{note.quote}</blockquote>
              <figcaption className="mt-4 text-sm text-muted-foreground">
                <NoteAttribution note={note} />
                <span className="mt-1 block text-xs">{note.context}</span>
              </figcaption>
            </figure>
          ))}
        </div>

        <div className="mt-16 border-t border-foreground/10 pt-10">
          <h3 className="text-sm text-muted-foreground">Merged into</h3>
          <ul className="mt-4 flex flex-wrap items-baseline gap-x-8 gap-y-3">
            {wall.map((entry) => (
              <li key={entry.id}>
                <a href={`#${projectAnchor(entry.id)}`} className={`font-display leading-none text-foreground ${WALL_SIZE_CLASS[entry.size]}`}>
                  <span className="mark-link">{entry.name}</span>
                  {/* The name a screen reader hears starts with the visible text ("uutils, 7 merged"), as WCAG 2.5.3 asks. */}
                  <span className="sr-only">, </span>
                  <span className="ml-1 align-super font-data text-sm text-muted-foreground">{entry.count}</span>
                  <span className="sr-only"> merged</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-6 font-data text-sm text-muted-foreground">
            {pluralize(summary.pullRequests, 'pull request')} merged into {pluralize(summary.projects, 'project')} ·{' '}
            <span className="text-success">+{formatCount(summary.additions)}</span>{' '}
            <span className="text-danger">−{formatCount(summary.deletions)}</span> lines
          </p>
        </div>

        <figure className="mt-10 rounded-2xl border border-foreground/10 bg-surface p-5 md:p-6">
          <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-display text-2xl text-foreground">{CALENDAR_YEAR}, week by week</span>
            <span className="text-sm text-muted-foreground">Each mark is a week; darker means more merged</span>
          </figcaption>
          <div className="mt-5" role="img" aria-label={describeCalendar(weeks, CALENDAR_YEAR)}>
            <div className="grid gap-px sm:gap-[3px]" style={columns} aria-hidden="true">
              {weeks.map((week) => (
                <span key={week.start} className={`h-6 rounded-[1px] sm:h-auto sm:aspect-square sm:rounded-[2px] ${MERGE_LEVEL_CLASS[week.level]}`} />
              ))}
            </div>
            <div className="mt-2 grid text-xs text-muted-foreground" style={columns} aria-hidden="true">
              {labels.map((month) => (
                <span key={month.label} style={{ gridColumnStart: month.column + 1 }} className="col-span-4">
                  {month.label}
                </span>
              ))}
            </div>
          </div>
        </figure>

        <h3 className="mt-14 mb-5 font-display text-3xl font-medium text-foreground">Where they landed</h3>
        <div className="reveal-cascade grid grid-cols-1 gap-4 md:grid-cols-2">
          {groups.map((group) => (
            <article
              key={group.project.id}
              id={projectAnchor(group.project.id)}
              className="reveal lift scroll-mt-28 rounded-2xl border border-foreground/10 bg-surface p-6"
            >
              <header className="flex items-start justify-between gap-4">
                <div>
                  <h4 className="font-display text-3xl text-foreground">{group.project.name}</h4>
                  <p className="mt-1 text-sm text-muted-foreground">{group.project.summary}</p>
                </div>
                <span className="shrink-0 rounded-full bg-muted px-3 py-1 font-data text-xs text-foreground">
                  {group.pullRequests.length} merged
                </span>
              </header>
              <ol className="mt-4 divide-y divide-foreground/10">
                {group.pullRequests.map((pr) => (
                  <li key={pullRequestLabel(pr)} className="py-3">
                    <PullRequestText pr={pr} className="block py-0.5 text-foreground">
                      {pr.title}
                    </PullRequestText>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <MergedBadge />
                      <span className="font-data">
                        {pullRequestLabel(pr)} · {formatMergeDate(pr.merged)}
                      </span>
                      <span>merged by {pr.mergedBy}</span>
                      {pr.url ? null : <span>private repository</span>}
                    </p>
                    <DiffBar additions={pr.additions} deletions={pr.deletions} largest={largest} />
                  </li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

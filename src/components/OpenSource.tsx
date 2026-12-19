import SectionHeader from '@/components/ui/SectionHeader';
import { maintainerNotes, mergedPullRequests, upstreamProjects } from '@/data/openSource';
import {
  describeCalendar,
  diffstatBlocks,
  formatMergeDate,
  groupPullRequestsByProject,
  monthLabels,
  pullRequestLabel,
  summarizeContributions,
  weeklyMergeCalendar,
  CALENDAR_YEAR,
  DIFF_BLOCK_CLASS,
  formatCount,
  MERGE_LEVEL_CLASS,
} from '@/components/open-source/open-source-logic';

// Server Component: every number and square below is computed once, at build,
// from src/data/openSource.ts. The reactions are CSS (mark-link, lift), so the
// section ships no JavaScript.

function Diffstat({ additions, deletions }: { additions: number; deletions: number }) {
  return (
    <span className="inline-flex items-center gap-2 font-data text-xs">
      <span className="text-success">+{formatCount(additions)}</span>
      <span className="text-danger">−{formatCount(deletions)}</span>
      <span className="inline-flex gap-0.5" aria-hidden="true">
        {diffstatBlocks(additions, deletions).map((block, index) => (
          <span key={index} className={`h-2 w-2 rounded-[2px] ${DIFF_BLOCK_CLASS[block]}`} />
        ))}
      </span>
    </span>
  );
}

export default function OpenSource() {
  const summary = summarizeContributions(mergedPullRequests);
  const groups = groupPullRequestsByProject(upstreamProjects, mergedPullRequests);
  const weeks = weeklyMergeCalendar(mergedPullRequests, CALENDAR_YEAR);
  const labels = monthLabels(weeks);
  const columns = { gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` };

  const stats = [
    { label: 'Pull requests merged', value: formatCount(summary.pullRequests) },
    { label: 'Projects', value: formatCount(summary.projects) },
    { label: 'Lines added', value: `+${formatCount(summary.additions)}` },
    { label: 'Lines removed', value: `−${formatCount(summary.deletions)}` },
  ];

  return (
    <section id="open-source" className="py-20 md:py-28" aria-labelledby="open-source-heading">
      <div className="container mx-auto px-6">
        <SectionHeader
          headingId="open-source-heading"
          title="Merged Upstream"
          subtitle="Fixes and features accepted into other people's open-source projects, from a hardened Android to population-genetics tools"
        />

        <dl className="grid grid-cols-2 gap-px overflow-clip rounded-2xl border border-foreground/10 bg-foreground/10 md:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-surface p-5 md:p-6">
              <dt className="text-sm text-muted-foreground">{stat.label}</dt>
              <dd className="mt-1 font-display font-data text-4xl text-foreground md:text-5xl">{stat.value}</dd>
            </div>
          ))}
        </dl>

        <figure className="mt-6 rounded-2xl border border-foreground/10 bg-surface p-5 md:p-6">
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

        <h3 className="mt-14 mb-5 font-display text-3xl font-medium text-foreground">What maintainers said</h3>
        <div className="reveal-cascade grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {maintainerNotes.map((note) => (
            <figure key={note.url} className="reveal flex flex-col rounded-2xl border border-foreground/10 bg-surface p-6">
              <blockquote className="flex-1 font-display text-xl leading-snug text-foreground">
                <span className="mr-1 rounded-sm bg-accent px-1 text-accent-foreground" aria-hidden="true">“</span>
                {note.quote}
              </blockquote>
              <figcaption className="mt-5 text-sm text-muted-foreground">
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
                <span className="mt-1 block">{note.context}</span>
              </figcaption>
            </figure>
          ))}
        </div>

        <h3 className="mt-14 mb-5 font-display text-3xl font-medium text-foreground">Where they landed</h3>
        <div className="reveal-cascade grid grid-cols-1 gap-4 md:grid-cols-2">
          {groups.map((group) => (
            <article key={group.project.id} className="reveal lift rounded-2xl border border-foreground/10 bg-surface p-6">
              <header className="flex items-start justify-between gap-4">
                <div>
                  <h4 className="font-display text-2xl text-foreground">{group.project.name}</h4>
                  <p className="mt-1 text-sm text-muted-foreground">{group.project.summary}</p>
                </div>
                <span className="shrink-0 rounded-full bg-muted px-3 py-1 font-data text-xs text-foreground">
                  {group.pullRequests.length} merged
                </span>
              </header>
              <ol className="mt-4 divide-y divide-foreground/10">
                {group.pullRequests.map((pr) => (
                  <li key={pullRequestLabel(pr)} className="py-3">
                    {pr.url ? (
                      <a href={pr.url} target="_blank" rel="noopener noreferrer" className="block py-0.5 text-foreground">
                        <span className="mark-link">{pr.title}</span>
                      </a>
                    ) : (
                      <p className="py-0.5 text-foreground">{pr.title}</p>
                    )}
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="font-data">{pullRequestLabel(pr)}</span>
                      <span className="font-data">{formatMergeDate(pr.merged)}</span>
                      <span>merged by {pr.mergedBy}</span>
                      {pr.url ? null : <span>private repository</span>}
                      <Diffstat additions={pr.additions} deletions={pr.deletions} />
                    </p>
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

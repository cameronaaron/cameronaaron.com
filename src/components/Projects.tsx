// Server Component: the section is rendered at build time and hydrates only
// its islands (each card's spotlight, each playable companion's disclosure).
// Its entrances are the CSS `.reveal` rule, so nothing here needs a hook.
import { projects } from '@/data/projects';
import SectionHeader from '@/components/ui/SectionHeader';
import FeaturedProject from '@/components/projects/FeaturedProject';
import ProjectCard from '@/components/projects/ProjectCard';
import ProjectDemoDisclosure from '@/components/projects/ProjectDemoDisclosure';
import { buildProjectCollections } from '@/components/projects/projects-logic';

export default function Projects() {
  const { featuredProjects, playableProjects, otherProjects, researchSignals } =
    buildProjectCollections(projects);

  return (
    <section id="projects" className="py-20 md:py-28 relative" aria-labelledby="projects-heading">
      <div className="container mx-auto px-6 relative z-10">
        <SectionHeader
          headingId="projects-heading"
          title="Research & Publications"
          subtitle="Read the work. Play with the ideas. Follow your curiosity."
        />

        <div className="mb-12">
          <div
            className="flex flex-wrap items-center gap-2"
          >
            {researchSignals.map((signal, index) => (
              <span
                key={`${signal}-${index}`}
                className="inline-flex items-center rounded-full border border-foreground/12 bg-surface px-3 py-1 text-xs font-medium text-muted-foreground"
              >
                {signal}
              </span>
            ))}
          </div>
        </div>

        <div className="space-y-20 mb-20">
          {featuredProjects.map((project, index) => (
            <div
              key={project.title}
              className="reveal"
              data-testid={`featured-project-item-${index}`}
              data-period={project.period}
            >
              <FeaturedProject project={project} index={index} />
              {project.interactiveDemo ? (
                <ProjectDemoDisclosure demo={project.interactiveDemo} projectTitle={project.title} defaultOpen />
              ) : null}
            </div>
          ))}
        </div>

        {/* Projects that ship a playable companion, each paired with its own
            game rather than pointing at one stacked further down the page. */}
        <div id="research-playground" className="research-playground mb-20 max-w-6xl mx-auto" data-testid="playable-projects">
          <h3 className="research-playground-title font-display text-3xl md:text-5xl font-medium text-foreground">Play the research</h3>
          {playableProjects.map((project, index) => (
            <div
              key={project.title}
              data-testid={`playable-project-${index}`}
              className="rounded-2xl border border-foreground/10 bg-surface p-5 md:p-6"
            >
              <ProjectCard project={project} index={index} />
              <ProjectDemoDisclosure demo={project.interactiveDemo!} projectTitle={project.title} />
            </div>
          ))}
        </div>

        <div className="reveal-cascade grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {otherProjects.map((project, index) => (
            <div key={project.title} className="reveal">
              <ProjectCard project={project} index={index} />
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}

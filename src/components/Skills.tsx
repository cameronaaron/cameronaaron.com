'use client';

import { useMemo, useState } from 'react';
import { skills } from '@/data/skills';
import SectionHeader from '@/components/ui/SectionHeader';
import SkillBar from '@/components/ui/SkillBar';
import SpotlightCard from '@/components/ui/SpotlightCard';
import {
  SKILLS_JOURNEY_PHASES,
  getStrongestSkill,
  sortTechnicalSkills,
  type TechnicalView,
} from '@/components/skills/skills-logic';

export default function Skills() {
  const [technicalView, setTechnicalView] = useState<TechnicalView>('priority');
  const technicalSkills = useMemo(() => {
    return sortTechnicalSkills(skills.technical, technicalView);
  }, [technicalView]);

  const strongestSkill = getStrongestSkill(technicalSkills);

  return (
    <section id="skills" className="py-20 md:py-28 relative" aria-labelledby="skills-heading">
      <div className="container mx-auto px-6 relative z-10">
        <SectionHeader
          headingId="skills-heading"
          title="Clinical & Technical Skills"
          subtitle="Clinical strengths, research tools, and technical skills"
        />

        <div
          className="reveal mb-8 flex flex-wrap items-center gap-x-6 gap-y-2"
          role="group"
          aria-label="Skills journey phases"
        >
          {SKILLS_JOURNEY_PHASES.map((phase) => (
            <div key={phase} className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
              {phase}
            </div>
          ))}
        </div>

        <div className="reveal mb-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-foreground/10 bg-surface px-5 py-3">
          <div className="text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">Sort skills:</span> view by proficiency or alphabetical order.
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTechnicalView('priority')}
              className={`lift rounded-full border px-3 py-1.5 text-xs font-semibold ${
                technicalView === 'priority'
                  ? 'border-transparent bg-accent text-accent-foreground'
                  : 'border-foreground/15 bg-surface text-muted-foreground hover:text-foreground'
              }`}
              aria-pressed={technicalView === 'priority'}
            >
              Priority
            </button>
            <button
              type="button"
              onClick={() => setTechnicalView('alphabetical')}
              className={`lift rounded-full border px-3 py-1.5 text-xs font-semibold ${
                technicalView === 'alphabetical'
                  ? 'border-transparent bg-accent text-accent-foreground'
                  : 'border-foreground/15 bg-surface text-muted-foreground hover:text-foreground'
              }`}
              aria-pressed={technicalView === 'alphabetical'}
            >
              Alphabetical
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-20">
          <div className="reveal">
            <h3 className="font-display text-3xl font-medium mb-6 text-foreground">Core competencies</h3>
            {strongestSkill ? (
              <p
                key={`${technicalView}-${strongestSkill.name}`}
                className="swap-in font-data mb-5 text-sm text-muted-foreground"
              >
                Top skill: {strongestSkill.name} ({strongestSkill.level}%)
              </p>
            ) : null}
            <div className="space-y-4">
              {technicalSkills.map((skill) => (
                <SkillBar key={skill.name} name={skill.name} level={skill.level} />
              ))}
            </div>
          </div>

          <div className="reveal">
            <h3 className="font-display text-3xl font-medium mb-6 text-foreground">Domain expertise</h3>
            <div className="grid grid-cols-2 gap-4">
              {skills.domains.map((domain) => (
                <SpotlightCard
                  key={domain}
                  className="lift p-4 flex items-center justify-center text-center h-full group cursor-default"
                >
                  <p className="text-foreground font-medium">{domain}</p>
                </SpotlightCard>
              ))}
            </div>

            <h3 className="font-display text-3xl font-medium mt-12 mb-6 text-foreground">Certification highlights</h3>
            <div className="space-y-3">
              {skills.certifications.map((cert) => (
                <div key={cert} className="flex items-start gap-3">
                  <div className="flex-shrink-0 mt-1">
                    <svg className="w-5 h-5 text-success" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <p className="text-foreground">{cert}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

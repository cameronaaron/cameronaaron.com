import { describe, expect, it } from 'vitest';

import {
  SKILLS_JOURNEY_PHASES,
  getStrongestSkill,
  sortTechnicalSkills,
  type TechnicalSkill,
} from './skills-logic';

const SAMPLE: TechnicalSkill[] = [
  { name: 'B', level: 50 },
  { name: 'A', level: 90 },
  { name: 'C', level: 70 },
];

describe('skills logic', () => {
  it('sorts by priority descending', () => {
    const sorted = sortTechnicalSkills(SAMPLE, 'priority');
    expect(sorted.map((skill) => skill.level)).toEqual([90, 70, 50]);
  });

  it('sorts alphabetically by name', () => {
    const sorted = sortTechnicalSkills(SAMPLE, 'alphabetical');
    expect(sorted.map((skill) => skill.name)).toEqual(['A', 'B', 'C']);
  });

  it('returns strongest skill as first element', () => {
    const strongest = getStrongestSkill(sortTechnicalSkills(SAMPLE, 'priority'));
    expect(strongest?.name).toBe('A');
  });

  it('returns undefined for an empty skills array', () => {
    expect(getStrongestSkill([])).toBeUndefined();
  });

  it('does not mutate the original skills array when sorting', () => {
    const original = [...SAMPLE];
    sortTechnicalSkills(SAMPLE, 'priority');
    sortTechnicalSkills(SAMPLE, 'alphabetical');
    expect(SAMPLE).toEqual(original);
  });

  it('SKILLS_JOURNEY_PHASES has the three expected phase labels', () => {
    expect(SKILLS_JOURNEY_PHASES).toHaveLength(3);
    expect(SKILLS_JOURNEY_PHASES).toContain('Assess');
    expect(SKILLS_JOURNEY_PHASES).toContain('Apply');
    expect(SKILLS_JOURNEY_PHASES).toContain('Validate');
  });
});

import { describe, expect, it } from 'vitest';
import { prerequisiteCourses } from './education';
import { faqs } from './faqs';

describe('faqs data', () => {
  it('includes an official-site clarification entry', () => {
    expect(faqs[0]).toMatchObject({
      question: 'Is this the official Cameron Aaron website?',
    });
    expect(faqs[0].answer).toContain('official portfolio');
    expect(faqs[0].answer).toContain('Aaron Cameron');
  });

  it('contains populated FAQ content', () => {
    expect(faqs.length).toBeGreaterThan(1);

    for (const faq of faqs) {
      expect(faq.question.length).toBeGreaterThan(5);
      expect(faq.answer.length).toBeGreaterThan(20);
    }
  });

  it('names no finished course as something being worked on right now', () => {
    // CHEM 051 stayed here as "this fall" after its final grade was in.
    const now = faqs.find((faq) => faq.question === 'What are you working on right now?');
    expect(now).toBeDefined();
    const titles = prerequisiteCourses
      .filter((course) => course.status === 'Completed')
      .map((course) => course.course.replace(/^.*? [-–] /, '').replace(/ \([^)]*\)$/, ''));
    expect(titles).toContain('Fundamentals of Chemistry I');
    for (const title of titles) expect(now?.answer, title).not.toContain(title);
  });
});

import { describe, expect, it } from 'vitest';
import { CHAPTERS, chapterFor } from '@/content/chapters';
import { WORLDS } from '@/levels/worlds';
import { STORY_BEATS } from '@/ai/radio';

describe('story chapters', () => {
  const levelIds = WORLDS.flatMap((w) => w.levels.map((l) => l.id));

  it('every level has exactly one chapter badge, numbered in play order', () => {
    expect(CHAPTERS.map((c) => c.levelId)).toEqual(levelIds);
    CHAPTERS.forEach((c, i) => expect(c.number).toBe(i + 1));
    for (const id of levelIds) expect(chapterFor(id)).toBeDefined();
  });

  it('every level has a story beat for Vee', () => {
    for (const id of levelIds) expect(STORY_BEATS[id]).toBeTruthy();
  });
});

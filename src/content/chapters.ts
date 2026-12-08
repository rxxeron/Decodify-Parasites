/**
 * Story chapters: one badge per level, earned the first time it is cleared.
 * Shown with an unlock animation on the Result screen and on level select.
 */
export interface Chapter {
  levelId: string;
  number: number;
  title: string;
  /** A single glyph drawn in the middle of the medal. */
  icon: string;
  color: number;
}

export const CHAPTERS: Chapter[] = [
  { levelId: '1-1', number: 1, title: 'The Courier Sets Out', icon: '❄', color: 0x6fb7ff },
  { levelId: '1-2', number: 2, title: "Vee's Call", icon: '✉', color: 0xffb38a },
  { levelId: '2-1', number: 3, title: 'The First Words', icon: '✦', color: 0x7cffc4 },
  { levelId: '2-2', number: 4, title: 'Echoes in the Ice', icon: '♪', color: 0xa888ff },
  { levelId: '2-3', number: 5, title: 'Top of the Tower', icon: '★', color: 0xffd166 },
  { levelId: '2-4', number: 6, title: 'Together Again', icon: '♥', color: 0xff8fb3 },
];

export function chapterFor(levelId: string): Chapter | undefined {
  return CHAPTERS.find((c) => c.levelId === levelId);
}

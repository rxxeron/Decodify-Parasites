import type { Theme, ThemeName } from '@/types';

/**
 * Visual themes. A level picks one with `"theme": "cave"`.
 *
 * Colours are plain numbers so you can pass them straight to Phaser.
 * Add a theme here and it is instantly usable in any level JSON.
 */
export const THEMES: Record<ThemeName, Theme> = {
  // TODO(workshop): add your own theme here (challenge 7).
  meadow: {
    sky: 0x7dc4e8,
    hillFar: 0x9fd39a,
    hillNear: 0x6fb56a,
    cloud: 0xf6fbff,
    accent: 0x3f8f4a,
  },
  cave: {
    sky: 0x191a2b,
    hillFar: 0x2b2d46,
    hillNear: 0x3a3d5c,
    cloud: 0x4b4e73,
    accent: 0x8f7bd8,
    backdrop: 'cave',
  },
  dusk: {
    sky: 0x3b2b57,
    hillFar: 0x5b3f74,
    hillNear: 0x7c4f7e,
    cloud: 0xf0b8a8,
    accent: 0xe38f5c,
  },

  /* ---- Signal Thaw worlds: Frost Dawn ----------------------------------
   Pale pink dawn over snow: warm coral-pink skies (echoing the deck)
   against ice-blue ground, deepening to violet in the cave and at
   the aurora tower. Winter, but at first light. */
  snow: {
    sky: 0xf2c9d8,
    hillFar: 0xf7e3ee,
    hillNear: 0xe8b8d0,
    cloud: 0xffffff,
    accent: 0xff8fb3,
    ground: 'snow',
    snowfall: true,
    backdrop: 'pines',
  },
  frostcave: {
    sky: 0x3a2a52,
    hillFar: 0x55406e,
    hillNear: 0x6e5488,
    cloud: 0xa888c0,
    accent: 0xffc9e0,
    ground: 'stone',
    snowfall: true,
    backdrop: 'cave',
  },
  frostdusk: {
    sky: 0x8a6aa8,
    hillFar: 0xb08ac0,
    hillNear: 0xc8a8d8,
    cloud: 0xffe3ee,
    accent: 0xffb38a,
    ground: 'snow',
    snowfall: true,
    backdrop: 'dusk-pines',
  },
  aurora: {
    sky: 0x4a3a6b,
    hillFar: 0x6a5488,
    hillNear: 0x8a6aa8,
    cloud: 0xb08ac0,
    accent: 0xffd59a,
    ground: 'snow',
    snowfall: true,
    aurora: true,
    backdrop: 'tower',
  },
};

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.meadow;
}

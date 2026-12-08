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

  /* ---- Signal Thaw worlds ---------------------------------------------- */
  snow: {
    sky: 0x8fb8de,
    hillFar: 0xc9dcef,
    hillNear: 0xa9c4e0,
    cloud: 0xffffff,
    accent: 0x6fb7ff,
    ground: 'snow',
    snowfall: true,
    backdrop: 'pines',
  },
  frostcave: {
    sky: 0x14213a,
    hillFar: 0x1f3152,
    hillNear: 0x2a4168,
    cloud: 0x5d7fb0,
    accent: 0x7fe0ff,
    ground: 'stone',
    snowfall: true,
    backdrop: 'cave',
  },
  frostdusk: {
    sky: 0x4a3a6b,
    hillFar: 0x7d6a9c,
    hillNear: 0x9a8bb8,
    cloud: 0xf3c9d6,
    accent: 0xffb38a,
    ground: 'snow',
    snowfall: true,
    backdrop: 'dusk-pines',
  },
  aurora: {
    sky: 0x0d1530,
    hillFar: 0x1b2a4d,
    hillNear: 0x24375f,
    cloud: 0x3f5a8a,
    accent: 0x7cffc4,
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

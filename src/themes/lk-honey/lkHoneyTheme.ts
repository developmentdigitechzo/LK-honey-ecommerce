/**
 * LK Honey Products: Astryx theme (`lk-honey`).
 *
 * Extends Astryx's warm Butter theme and replaces its blue/yellow identity with
 * the LK logo palette: near-black badge (ink), champagne and rose-gold lettering,
 * honey gold, and a warm cream page. Light mode is the brand's primary mode;
 * the dark half of every tuple is a valid, contrast-checked "black badge" look.
 *
 * Colours resolve through the reviewed palette in `lkHoneyPalette.generated.ts`
 * (regenerate with `npx astryx theme palette generate
 * src/themes/lk-honey/palette.config.json --out
 * src/themes/lk-honey/lkHoneyPalette.generated.ts --overwrite`).
 *
 * After any edit: `npx astryx theme build src/themes/lk-honey/lkHoneyTheme.ts`
 * (the app imports the BUILT module + CSS for SSR first paint).
 *
 * Fonts: Playfair Display (display/headings) and Inter (body) are self-hosted
 * with next/font in src/app/layout.tsx; the theme names their CSS variables.
 */
import {defineTheme} from '@astryxdesign/core/theme';
import {butterTheme} from '@astryxdesign/theme-butter';
import {palette} from './lkHoneyPalette.generated';

const {neutral, honey, champagne, rosegold, blossom, green, red, amber, blue} = palette;

const withAlpha = (color: string, alpha: string): string => `${color}${alpha}`;
const lightDark = (light: string, dark: string): string => `light-dark(${light}, ${dark})`;

/** Brand anchors (exact logo/brief colours). */
export const LK_COLORS = {
  ink: neutral.light[10], // #151619 badge black
  cream: neutral.light[95], // #FFF8EF warm cream
  white: neutral.light[100], // #FFFFFF
  honey: honey.light[70], // #D9A441 honey gold
  honeyDeep: honey.light[40], // #7C5700 accessible honey text on cream/white
  champagne: champagne.light[75], // #D9B995 logo lettering
  rosegold: rosegold.light[70], // #C9A080 logo lettering shade
  blossom: blossom.light[45], // #B22C79 logo outer ring (use sparingly)
} as const;

const INK_ON = lightDark(neutral.light[10], neutral.dark[90]);
const ACCENT_TEXT = lightDark(honey.light[40], honey.dark[80]);

/** Secondary button: a quiet ink wash, no outline (outlines are kept for things you choose between). */
const SECONDARY_BUTTON = {
  backgroundColor: lightDark(withAlpha(neutral.light[10], '14'), withAlpha(champagne.dark[75], '24')),
  borderWidth: '0px',
  borderStyle: 'solid',
  borderColor: 'transparent',
  color: lightDark(neutral.light[10], champagne.dark[75]),
  ':hover': {
    backgroundColor: lightDark(withAlpha(neutral.light[10], '22'), withAlpha(champagne.dark[75], '33')),
  },
} as const;

const SECONDARY_SELECTOR = {
  ':not(.astryx-input-group *)': {
    backgroundColor: SECONDARY_BUTTON.backgroundColor,
    borderWidth: SECONDARY_BUTTON.borderWidth,
    borderStyle: SECONDARY_BUTTON.borderStyle,
    borderColor: SECONDARY_BUTTON.borderColor,
    color: SECONDARY_BUTTON.color,
  },
  ':hover:not([data-disabled], [data-readonly], .astryx-input-group *)': SECONDARY_BUTTON[':hover'],
} as const;

/** Butter's coloured cards set a blue accent text; LK uses deep honey instead. */
const CARD_ACCENT_TEXT = {
  '--color-text-accent': honey.light[35],
  '--color-text-primary': neutral.light[10],
  '--color-text-secondary': neutral.light[40],
};

const DISPLAY = 'var(--font-anek), var(--font-anek-tamil), system-ui, sans-serif';

/** The color modes lk-honey draws (light is the brand default; dark is valid). */
export const colorModes = ['light', 'dark'] as const;

export const lkHoneyTheme = defineTheme({
  name: 'lk-honey',
  extends: butterTheme,

  typography: {
    // 16px body, 1.25 ratio: display-1 ≈ 61px, heading-1 ≈ 31px on desktop.
    scale: {base: 16, ratio: 1.25},
    body: {
      family: 'var(--font-anek)',
      fallbacks: 'var(--font-anek-tamil), system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    },
    heading: {
      family: 'var(--font-anek)',
      fallbacks: 'var(--font-anek-tamil), system-ui, sans-serif',
      weights: {1: 'semibold', 2: 'semibold', 3: 'semibold', 4: 'semibold'},
    },
    code: {family: 'ui-monospace', fallbacks: '"SF Mono", Menlo, Consolas, monospace'},
  },

  radius: {base: 10, multiplier: 1},

  // Calm, premium tempo: slightly slower medium band than Butter, gentle easing.
  motion: {fast: 160, medium: 360, slow: 800, ratio: 0.75},

  adaptations: {
    rules: [
      {
        // Phones/tablets under a finger: keep 16px body but a tighter ratio so
        // serif headlines do not wrap into towers at 375px.
        when: {pointer: 'coarse', width: {below: 'lg'}},
        value: {typography: {scale: {base: 16, ratio: 1.2}}},
      },
      {
        // Touch targets ≥ 44px under a coarse pointer.
        when: {pointer: 'coarse'},
        value: {tokens: {'--size-element-md': '44px', '--size-element-lg': '52px'}},
      },
      {
        // Reduce Motion: collapse decorative timings (Core also caps at 200ms).
        when: {motion: 'reduce'},
        value: {
          tokens: {
            '--duration-medium-min': '0ms',
            '--duration-medium': '0ms',
            '--duration-medium-max': '0ms',
            '--duration-slow-min': '0ms',
            '--duration-slow': '0ms',
            '--duration-slow-max': '0ms',
          },
          localTokens: {'--lk-reveal-distance': '0px'},
        },
      },
    ],
  },

  localTokens: {
    // Brand anchors, constant across modes: consumed by tailwind.config.ts
    // (colors.ink / cream / honey / champagne / rosegold) and src/components/brand.
    '--lk-ink': LK_COLORS.ink,
    '--lk-ink-soft': neutral.light[20],
    '--lk-cream': LK_COLORS.cream,
    '--lk-cream-deep': neutral.light[90],
    '--lk-white': LK_COLORS.white,
    '--lk-honey': LK_COLORS.honey,
    '--lk-honey-light': honey.light[85],
    '--lk-honey-tint': honey.light[95],
    '--lk-honey-deep': LK_COLORS.honeyDeep,
    '--lk-champagne': LK_COLORS.champagne,
    '--lk-champagne-light': champagne.light[85],
    '--lk-rosegold': LK_COLORS.rosegold,
    '--lk-rosegold-deep': rosegold.light[55],
    '--lk-blossom': LK_COLORS.blossom,
    '--lk-gradient-gold': `linear-gradient(135deg, ${champagne.light[80]} 0%, ${champagne.light[75]} 40%, ${rosegold.light[70]} 100%)`,
    '--lk-gradient-honey': `linear-gradient(180deg, ${honey.light[80]} 0%, ${honey.light[70]} 55%, ${honey.light[60]} 100%)`,
    '--lk-reveal-distance': '12px',
    '--lk-leaf': '#2f5a3c',
    '--lk-leaf-tint': '#eceee3',
    '--lk-hibiscus': '#a3283a',
    '--lk-hibiscus-tint': '#f6e9e6',
  },

  tokens: {
    // ── Accent: ink buttons with cream labels (light); champagne with ink (dark)
    '--color-accent': [neutral.light[10], champagne.dark[75]],
    '--color-on-accent': [neutral.light[95], neutral.dark[10]],
    '--color-accent-muted': [withAlpha(honey.light[70], '33'), withAlpha(champagne.dark[75], '33')],
    '--color-text-accent': [honey.light[40], honey.dark[80]],
    '--color-icon-accent': [honey.light[40], honey.dark[80]],
    '--focus-outline-color': [honey.light[40], honey.dark[75]],

    // ── Surfaces: cream page, white cards; ink page in dark
    '--color-background-body': [neutral.light[95], neutral.dark[10]],
    '--color-background-surface': [neutral.light[100], neutral.dark[15]],
    '--color-background-card': [neutral.light[100], neutral.dark[15]],
    '--color-background-popover': [neutral.light[100], neutral.dark[20]],
    '--color-background-muted': [neutral.light[90], neutral.dark[20]],
    '--color-background-inverted': [neutral.light[10], neutral.dark[95]],
    '--color-neutral': [withAlpha(neutral.light[10], '0f'), withAlpha(neutral.dark[90], '1a')],
    '--color-overlay': [withAlpha(neutral.light[10], '99'), withAlpha(neutral.dark[5], 'cc')],
    '--color-overlay-hover': [withAlpha(neutral.light[10], '0d'), withAlpha(neutral.dark[90], '0f')],
    '--color-overlay-pressed': [withAlpha(neutral.light[10], '1a'), withAlpha(neutral.dark[90], '1f')],

    // ── Text (AA: primary 17:1, secondary 6.3:1 on cream)
    '--color-text-primary': [neutral.light[10], neutral.dark[90]],
    '--color-text-secondary': [neutral.light[40], neutral.dark[75]],
    '--color-text-disabled': [neutral.light[65], neutral.dark[45]],
    '--color-on-dark': neutral.light[95],
    '--color-on-light': neutral.light[10],

    // ── Icons
    '--color-icon-primary': [neutral.light[10], neutral.dark[90]],
    '--color-icon-secondary': [neutral.light[40], neutral.dark[75]],
    '--color-icon-disabled': [neutral.light[65], neutral.dark[45]],

    // ── Borders
    '--color-border': [neutral.light[85], withAlpha(neutral.dark[90], '1f')],
    '--color-border-emphasized': [champagne.light[75], neutral.dark[55]],
    '--color-border-control': [neutral.light[55], neutral.dark[55]],

    // ── Status
    '--color-info': [blue.light[40], blue.dark[70]],
    '--color-text-info': [blue.light[35], blue.dark[75]],
    '--color-success': [green.light[35], green.dark[70]],
    '--color-success-muted': [withAlpha(green.light[35], '26'), withAlpha(green.dark[70], '33')],
    '--color-text-success': [green.light[30], green.dark[80]],
    '--color-on-success': [neutral.light[100], neutral.dark[10]],
    '--color-on-success-muted': [green.light[25], green.dark[85]],
    '--color-warning': [amber.light[40], amber.dark[75]],
    '--color-warning-muted': [withAlpha(amber.light[70], '33'), withAlpha(amber.dark[75], '33')],
    '--color-text-warning': [amber.light[35], amber.dark[85]],
    '--color-on-warning': [neutral.light[100], neutral.dark[10]],
    '--color-on-warning-muted': [amber.light[25], amber.dark[85]],
    '--color-error': [red.light[40], red.dark[70]],
    '--color-error-muted': [withAlpha(red.light[40], '1f'), withAlpha(red.dark[70], '33')],
    '--color-text-error': [red.light[35], red.dark[80]],
    '--color-on-error': [neutral.light[100], neutral.dark[10]],
    '--color-on-error-muted': [red.light[25], red.dark[90]],

    // ── Effects
    '--color-skeleton': [neutral.light[90], neutral.dark[25]],
    '--color-shadow': [withAlpha(neutral.light[10], '1a'), withAlpha(neutral.dark[0], '4d')],
    '--color-tint-hover': [neutral.light[0], neutral.dark[100]],

    // ── Categorical: replace Butter's yellow with honey, pink with blossom
    '--color-background-yellow': [honey.light[90], honey.dark[85]],
    '--color-border-yellow': [honey.light[75], honey.dark[70]],
    '--color-icon-yellow': [honey.light[30], honey.dark[25]],
    '--color-text-yellow': [honey.light[30], honey.dark[25]],
    '--color-background-orange': [rosegold.light[90], rosegold.dark[85]],
    '--color-border-orange': [rosegold.light[75], rosegold.dark[70]],
    '--color-icon-orange': [rosegold.light[30], rosegold.dark[25]],
    '--color-text-orange': [rosegold.light[30], rosegold.dark[25]],
    '--color-background-pink': [blossom.light[95], blossom.dark[85]],
    '--color-border-pink': [blossom.light[80], blossom.dark[75]],
    '--color-icon-pink': [blossom.light[30], blossom.dark[25]],
    '--color-text-pink': [blossom.light[30], blossom.dark[25]],

    // ── Radius: soft, premium (inner 6 · element 10 · container 16 · page 28)
    '--radius-inner': '0.375rem',
    '--radius-element': '0.625rem',
    '--radius-container': '0.875rem',
    '--radius-page': '1.25rem',

    // ── Shadows: warm ink tint, low and soft
    '--shadow-low': `0 1px 2px ${withAlpha(neutral.light[10], '0f')}, 0 2px 6px ${withAlpha(neutral.light[10], '0f')}`,
    '--shadow-med': `0 2px 6px ${withAlpha(neutral.light[10], '0f')}, 0 10px 24px -6px ${withAlpha(neutral.light[10], '1f')}`,
    '--shadow-high': `0 6px 12px ${withAlpha(neutral.light[10], '14')}, 0 24px 48px -12px ${withAlpha(neutral.light[10], '33')}`,
    '--shadow-inset-hover': `inset 0 0 0 2px ${withAlpha(honey.light[70], '40')}`,
    '--shadow-inset-selected': `inset 0 0 0 2px ${withAlpha(honey.light[70], '80')}`,
  },

  components: {
    button: {
      // Buttons that DO something are round; things you choose between (chips, packs) are squarer.
      base: {paddingInline: 'var(--spacing-5)', fontWeight: '600', borderRadius: '999px'},
      'variant:secondary': SECONDARY_BUTTON,
      'variant:ghost': {color: INK_ON},
      // Custom variant: the honey "Add to cart" / hero CTA. Ink label on honey (8:1).
      'variant:honey': {
        backgroundColor: honey.light[70],
        color: neutral.light[10],
        // A thick lower edge, like the lip of the jar; it goes flat when pressed.
        boxShadow: `inset 0 -3px 0 ${honey.light[60]}`,
        ':hover': {backgroundColor: honey.light[75]},
        ':active': {backgroundColor: honey.light[65], boxShadow: 'none'},
      },
    },
    badge: {
      'variant:info': {backgroundColor: blue.light[90], color: blue.light[25]},
      'variant:neutral': {backgroundColor: honey.light[90], color: neutral.light[10]},
      'variant:success': {backgroundColor: green.light[90], color: green.light[25]},
      'variant:warning': {backgroundColor: amber.light[85], color: neutral.light[10]},
      'variant:error': {backgroundColor: red.light[90], color: red.light[25]},
    },
    banner: {
      'status:info': {'--color-info-muted': blue.light[90], '--color-on-info-muted': blue.light[25]},
      'status:success': {'--color-success-muted': green.light[90], '--color-on-success-muted': green.light[25]},
      'status:warning': {'--color-warning-muted': amber.light[85], '--color-on-warning-muted': neutral.light[10]},
      'status:error': {'--color-error-muted': red.light[90], '--color-on-error-muted': red.light[25]},
    },
    'field-status': {
      'type:success': {backgroundColor: green.light[90], color: green.light[25]},
      'type:warning': {backgroundColor: amber.light[85], color: neutral.light[10]},
      'type:error': {backgroundColor: red.light[90], color: red.light[25]},
    },
    card: {
      base: {borderRadius: 'var(--radius-container)', padding: 'var(--spacing-5)'},
      'variant:blue': CARD_ACCENT_TEXT,
      'variant:cyan': CARD_ACCENT_TEXT,
      'variant:gray': CARD_ACCENT_TEXT,
      'variant:green': CARD_ACCENT_TEXT,
      'variant:orange': CARD_ACCENT_TEXT,
      'variant:pink': CARD_ACCENT_TEXT,
      'variant:purple': CARD_ACCENT_TEXT,
      'variant:red': CARD_ACCENT_TEXT,
      'variant:teal': CARD_ACCENT_TEXT,
      'variant:yellow': CARD_ACCENT_TEXT,
    },
    'top-nav-heading': {
      base: {color: INK_ON, '--color-text-primary': INK_ON},
    },
    'top-nav-item': {
      base: {color: lightDark(neutral.light[30], neutral.dark[80])},
      selected: {
        color: ACCENT_TEXT,
        backgroundColor: 'transparent',
        ':hover': {backgroundColor: 'var(--color-overlay-hover)'},
        ':active': {backgroundColor: 'var(--color-overlay-pressed)'},
      },
    },
    selector: {'variant:secondary': SECONDARY_SELECTOR},
    'multi-selector': {'variant:secondary': SECONDARY_SELECTOR},
    // Display sizes use Playfair Display (Butter used Sarina script).
    text: {
      'type:display-1': {fontFamily: DISPLAY},
      'type:display-2': {fontFamily: DISPLAY},
      'type:display-3': {fontFamily: DISPLAY},
    },
  },
});

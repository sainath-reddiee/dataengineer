/**
 * "Editorial light" design system.
 *
 * paper — warm off-white page and panel neutrals
 * ink   — near-black text
 * rust  — the single accent (links, kickers, primary actions)
 *
 * The site was first built dark: headings are text-white, panels
 * bg-slate-800, accents text-blue-400 on bg-blue-600 buttons. Rather than
 * rewrite ~150 files, every legacy ramp below is INVERTED (shade k maps to
 * the 1000-k end of the light palette) so dark-theme classes render as their
 * light-theme counterparts: slate-900 backgrounds become paper, slate-300
 * text becomes dark ink, blue-400 text becomes rust, and text-white becomes
 * ink. In dark mode the same vars flip back to the original dark values
 * (see varRamp below). Hand-designed surfaces use paper / ink / rust.
 */
const paper = {
	DEFAULT: 'var(--deh-paper)',
	50: 'var(--deh-paper-50)',
	100: 'var(--deh-paper-100)',
	200: 'var(--deh-paper-200)',
	300: 'var(--deh-paper-300)',
	400: 'var(--deh-paper-400)',
	500: 'var(--deh-paper-500)',
	600: 'var(--deh-paper-600)',
};

const ink = {
	DEFAULT: 'var(--deh-ink)',
	soft: 'var(--deh-ink-soft)',
	body: 'var(--deh-ink-body)',
	muted: 'var(--deh-ink-muted)',
	faint: 'var(--deh-ink-faint)',
};

const rust = {
	50: '#FCF4EF',
	100: '#F8E4D9',
	200: '#F0C6B2',
	300: '#E2A487',
	400: '#D0714A',
	500: '#B4441F',
	600: '#9C3A1A',
	700: '#7F2F15',
	800: '#632511',
	900: '#4A1C0D',
	950: '#2E1108',
};

// Legacy dark-theme neutrals + blue/indigo accents + status families are
// CSS-variable-driven (src/index.css :root / html.dark, mirrored in the
// index.html shell and the SSG generator's THEME_VARS_CSS). Light values are
// the inverted editorial ramp above (slate-900 = paper, blue-400 = rust);
// dark values restore the original dark semantics (slate-900 = panel,
// slate-300 = body text, blue-600 = rust fill under near-white text) so
// legacy pages — practice gradients with text-white headings above all —
// stay readable in dark mode instead of near-white on cream. RGB triplets
// + <alpha-value> keep opacity modifiers (bg-slate-800/50) working; a
// plain var() colour silently drops every /opacity class in Tailwind 3.
const varRamp = (prefix) => Object.fromEntries(
	[50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((shade) => [
		shade,
		`rgb(var(--deh-${prefix}-${shade}) / <alpha-value>)`,
	]),
);

const legacyNeutral = varRamp('legacy');
const legacyAccent = varRamp('accent');

// Status families: light keeps the inverted ramp (amber-400 text = dark
// amber on paper, amber-900 = pale tint panel); dark restores the stock
// ramp (amber-300 = light text on the now-dark panels, amber-900 = deep
// tint). Static inverted hex measured 2.7-3.6:1 for text-*-300 on a dark
// panel, hence var-driven like the ramps above.
const statusFamilies = ['red', 'rose', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan'];

/** @type {import('tailwindcss').Config} */
module.exports = {
	darkMode: ['class'],
	content: [
		'./pages/**/*.{js,jsx}',
		'./components/**/*.{js,jsx}',
		'./app/**/*.{js,jsx}',
		'./src/**/*.{js,jsx}',
	],
	theme: {
		container: {
			center: true,
			padding: '2rem',
			screens: {
				'2xl': '1400px',
			},
		},
		extend: {
			fontFamily: {
				sans: ['"IBM Plex Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
				serif: ['"Source Serif 4"', 'Georgia', 'Cambria', '"Times New Roman"', 'serif'],
				mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
			},
			colors: {
				paper,
				ink,
				rust,
				white: 'var(--deh-ink)',
				black: 'var(--deh-paper)',
				slate: legacyNeutral,
				gray: legacyNeutral,
				zinc: legacyNeutral,
				neutral: legacyNeutral,
				stone: legacyNeutral,
				blue: legacyAccent,
				indigo: legacyAccent,
				sky: legacyAccent,
				purple: legacyAccent,
				violet: legacyAccent,
				fuchsia: legacyAccent,
				pink: legacyAccent,
				...Object.fromEntries(statusFamilies.map((name) => [name, varRamp(`status-${name}`)])),
				border: 'hsl(var(--border))',
				input: 'hsl(var(--input))',
				ring: 'hsl(var(--ring))',
				background: 'hsl(var(--background))',
				foreground: 'hsl(var(--foreground))',
				primary: {
					DEFAULT: 'hsl(var(--primary))',
					foreground: 'hsl(var(--primary-foreground))',
				},
				secondary: {
					DEFAULT: 'hsl(var(--secondary))',
					foreground: 'hsl(var(--secondary-foreground))',
				},
				destructive: {
					DEFAULT: 'hsl(var(--destructive))',
					foreground: 'hsl(var(--destructive-foreground))',
				},
				muted: {
					DEFAULT: 'hsl(var(--muted))',
					foreground: 'hsl(var(--muted-foreground))',
				},
				accent: {
					DEFAULT: 'hsl(var(--accent))',
					foreground: 'hsl(var(--accent-foreground))',
				},
				popover: {
					DEFAULT: 'hsl(var(--popover))',
					foreground: 'hsl(var(--popover-foreground))',
				},
				card: {
					DEFAULT: 'hsl(var(--card))',
					foreground: 'hsl(var(--card-foreground))',
				},
			},
			borderRadius: {
				lg: 'var(--radius)',
				md: 'calc(var(--radius) - 2px)',
				sm: 'calc(var(--radius) - 4px)',
			},
			keyframes: {
				'accordion-down': {
					from: { height: 0 },
					to: { height: 'var(--radix-accordion-content-height)' },
				},
				'accordion-up': {
					from: { height: 'var(--radix-accordion-content-height)' },
					to: { height: 0 },
				},
			},
			animation: {
				'accordion-down': 'accordion-down 0.2s ease-out',
				'accordion-up': 'accordion-up 0.2s ease-out',
			},
		},
	},
	plugins: [require('tailwindcss-animate')],
};
/**
 * Responsive derivatives of the five bundled salon photographs.
 *
 * `SALON_IMAGES` used to hand these files to the page as raw `.jpg` imports,
 * which Vite inlines as `data:` URIs. A single 1.1 MB base64 payload per image
 * then landed in the HTML, the browser bundle *and* every service row that
 * referenced it — Template 05 rendered 5.7 MB of markup for five photographs.
 *
 * The originals are already published under `public/template-assets/`, so these
 * helpers point at the WebP derivatives next to them. A real URL is lazy and
 * cacheable; a data URI is neither. Sizes are only emitted when the derivative
 * exists, so a missing file shows up as a broken-image fallback rather than a
 * silently wrong `srcSet`.
 *
 * `scripts/verify-responsive-images.mjs` asserts every referenced file exists.
 */

export interface ResponsiveImage {
  /** Largest derivative — used as the plain <img src> fallback. */
  src: string;
  /** Width descriptors for the available derivatives. */
  srcSet: string;
  alt: string;
}

const ASSET_ROOT = '/template-assets';

const DERIVATIVE_WIDTHS: Record<string, number[]> = {
  main_salon_hero_1788433653488: [480, 760, 1200],
  tools_and_setup_1788433708232: [480, 760, 1200],
  nail_art_result_1788433682829: [480, 760, 1200],
  lash_brow_result_1788433695335: [480, 760, 1200],
  salon_logo_1788433667891: [320],
};

export function responsiveAsset(name: keyof typeof DERIVATIVE_WIDTHS, alt: string): ResponsiveImage {
  const widths = DERIVATIVE_WIDTHS[name];
  if (!widths?.length) throw new Error(`No responsive derivatives registered for ${name}`);
  const largest = widths[widths.length - 1];
  return {
    src: `${ASSET_ROOT}/${name}-${largest}.webp`,
    srcSet: widths.map((width) => `${ASSET_ROOT}/${name}-${width}.webp ${width}w`).join(', '),
    alt,
  };
}

/** The five bundled studio photographs, addressed by their descriptive slot. */
export const SALON_IMAGE_ASSETS = {
  hero: responsiveAsset('main_salon_hero_1788433653488', 'Salon studio interior with styling chairs and mirrors'),
  toolsSetup: responsiveAsset('tools_and_setup_1788433708232', 'Salon tools and styling station set up for a service'),
  nailArt: responsiveAsset('nail_art_result_1788433682829', 'Nail art and manicure result at the salon'),
  lashBrow: responsiveAsset('lash_brow_result_1788433695335', 'Lash and brow shaping result at the salon'),
  logo: responsiveAsset('salon_logo_1788433667891', 'Salon logo'),
} as const;

/** Largest derivative URL for a slot — the drop-in replacement for `SALON_IMAGES.hero` etc. */
export const SALON_IMAGE_URLS = {
  hero: SALON_IMAGE_ASSETS.hero.src,
  toolsSetup: SALON_IMAGE_ASSETS.toolsSetup.src,
  nailArt: SALON_IMAGE_ASSETS.nailArt.src,
  lashBrow: SALON_IMAGE_ASSETS.lashBrow.src,
  logo: SALON_IMAGE_ASSETS.logo.src,
} as const;

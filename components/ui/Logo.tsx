/** The S-ribbon mark on its own, for the nav and the intro curtain.
 *
 *  v11 (white, purple, black): the mark is shown in its own glossy purple,
 *  from `public/brand/mark-480.png` (a 4x-upscaled, edge-smoothed master
 *  lives beside it as `mark.png`). It reads on the white ground and on the
 *  black night panels alike.
 *
 *  Size with a height utility; the width follows the mark's own ratio. */
const RATIO = 281 / 480; // the PNG's real pixels, width / height

export function Logo({ className = "" }: { className?: string; sizes?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny fixed-size raster, no layout shift
    <img
      src="/brand/mark-480.png"
      alt=""
      aria-hidden
      width={281}
      height={480}
      decoding="async"
      className={`inline-block select-none ${className}`}
      style={{ aspectRatio: RATIO }}
    />
  );
}

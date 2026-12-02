/** The S-ribbon mark on its own, for the nav and the intro curtain.
 *
 *  v11 (white, purple, black): the mark is the vector master
 *  `public/brand/mark.svg`, a clean redraw of the glossy purple ribbon, so it
 *  stays sharp at any size on the white ground and the black night panels.
 *
 *  Size with a height utility; the width follows the mark's own ratio. */
const RATIO = 281 / 480; // the PNG's real pixels, width / height

export function Logo({ className = "" }: { className?: string; sizes?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static SVG; next/image adds nothing here
    <img
      src="/brand/mark.svg"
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

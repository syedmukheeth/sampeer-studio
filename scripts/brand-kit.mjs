/* SAMPeer Studio brand kit v11 (white, purple, black).
 *
 * Renders every brand asset from HTML through headless Chrome, so the kit is
 * reproducible: `node scripts/brand-kit.mjs`. Output lands in public/brand/,
 * public/brand/instagram/, app/icon.png, public/logo.png and the OG card.
 * Needs Chrome at the path below and network access for Google Fonts. */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as Icon from "@phosphor-icons/react/dist/ssr";

const ROOT = "E:/SamPeerStudio";
const OUT = `${ROOT}/public/brand`;
const IG = `${OUT}/instagram`;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const TMP = join(tmpdir(), "sampeer-brand");
mkdirSync(IG, { recursive: true });
mkdirSync(TMP, { recursive: true });

/* ---------------------------------------------------------------- tokens */
const C = {
  purple: "#6f27e1", // oklch(0.50 0.25 292) accent, buttons
  purpleDeep: "#5c01c4", // oklch(0.43 0.24 292) pressed, small text
  lilac: "#bd9aff", // oklch(0.76 0.15 298) purple text on black
  ink: "#0d0d0d", // oklch(0.16 0 0)
  white: "#fdfdfd", // oklch(0.995 0 0)
  mist: "#f3f3f3", // oklch(0.965 0 0)
  line: "#dedede", // oklch(0.90 0 0)
  muted: "#4d4d4d", // oklch(0.42 0 0)
  black: "#000000",
};
const MARK = `file:///${OUT}/mark.png`;
const MARK_W = `file:///${OUT}/mark-white.png`;
const MARK_K = `file:///${OUT}/mark-black.png`;
const TAGLINE = "Get noticed. Remembered. Chosen.";

const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Hanken+Grotesk:wght@400;500;600&family=Geist+Mono:wght@400;500&display=block" rel="stylesheet">`;
const BASE = `*{margin:0;padding:0;box-sizing:border-box}
html,body{width:100%;height:100%}
body{font-family:'Hanken Grotesk',sans-serif;-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}
.serif{font-family:'Cormorant Garamond',serif;font-weight:500;letter-spacing:-0.012em}
.mono{font-family:'Geist Mono',monospace;text-transform:uppercase;letter-spacing:.2em}
.mark{display:block;aspect-ratio:281/480;height:100%}`;

function page(w, h, css, body) {
  return `<!doctype html><html><head><meta charset="utf-8">${FONTS}<style>${BASE}
body{width:${w}px;height:${h}px;overflow:hidden}${css}</style></head><body>${body}</body></html>`;
}

function shoot(name, w, h, html, { transparent = false } = {}) {
  const file = join(TMP, `${name.replace(/[\\/]/g, "_")}.html`);
  writeFileSync(file, html);
  const png = join(TMP, `${name.replace(/[\\/]/g, "_")}.png`);
  const args = [
    "--headless",
    "--disable-gpu",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    `--window-size=${w},${h}`,
    "--virtual-time-budget=6000",
    `--screenshot=${png}`,
  ];
  if (transparent) args.push("--default-background-color=00000000");
  execFileSync(CHROME, [...args, `file:///${file.replace(/\\/g, "/")}`], { stdio: "ignore" });
  return png;
}

async function save(name, w, h, html, opts = {}) {
  const png = shoot(name, w, h, html, opts);
  const target = opts.to ?? `${OUT}/${name}.png`;
  // Chrome sometimes paints a pixel row short; pin the exact canvas.
  const img = sharp(png).resize(w, h, { fit: "cover", position: "top" });
  if (target.endsWith(".jpg")) await img.flatten({ background: "#ffffff" }).jpeg({ quality: 86, mozjpeg: true }).toFile(target);
  else await img.png({ compressionLevel: 9 }).toFile(target);
  console.log("wrote", target.replace(ROOT + "/", ""));
}

const icon = (Cmp, size, color, weight = "light") =>
  renderToStaticMarkup(h(Cmp, { size, color, weight }));

/* ------------------------------------------------------ one-colour marks */
/** Any background pixel the outside cannot reach is a hole in the ribbon:
 *  the source's glossy tip leaves one. Flood from the border, fill the rest. */
function fillHoles(buf, w, h) {
  const seen = new Uint8Array(w * h);
  const stack = [];
  const push = (i) => {
    if (!seen[i] && buf[i] < 128) {
      seen[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }
  while (stack.length) {
    const i = stack.pop();
    const x = i % w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < w * (h - 1)) push(i + w);
  }
  const out = Buffer.from(buf);
  for (let i = 0; i < w * h; i++) if (!seen[i]) out[i] = 255;
  return out;
}

async function monoMarks() {
  // sharp applies each operation once per pipeline, so every step of the
  // morphological close (threshold, dilate, erode, antialias) is its own pass.
  const { width, height } = await sharp(`${OUT}/mark.png`).metadata();
  const raw = { raw: { width, height, channels: 1 } };
  const pass = (buf, fn) => fn(sharp(buf, raw)).toColourspace("b-w").raw().toBuffer();
  let alpha = await sharp(`${OUT}/mark.png`).extractChannel(3).toColourspace("b-w").raw().toBuffer();
  alpha = await pass(alpha, (s) => s.threshold(45));
  alpha = fillHoles(alpha, width, height);
  alpha = await pass(alpha, (s) => s.blur(10));
  alpha = await pass(alpha, (s) => s.threshold(30)); // dilate: closes the notches
  alpha = await pass(alpha, (s) => s.blur(10));
  alpha = await pass(alpha, (s) => s.threshold(225)); // erode back to the edge
  alpha = await pass(alpha, (s) => s.blur(1.3)); // antialias
  alpha = await sharp(alpha, raw).png().toBuffer();
  for (const [name, rgb] of [
    ["mark-white", { r: 255, g: 255, b: 255 }],
    ["mark-black", { r: 13, g: 13, b: 13 }],
    ["mark-purple-flat", { r: 111, g: 39, b: 225 }],
  ]) {
    await sharp({ create: { width, height, channels: 3, background: rgb } })
      .joinChannel(alpha)
      .png({ compressionLevel: 9 })
      .toFile(`${OUT}/${name}.png`);
    console.log("wrote", `public/brand/${name}.png`);
  }
}

/* --------------------------------------------------------------- lockups */
function lockupH({ bg, ink, sub, mark = MARK, w = 2400, h = 900 }) {
  return page(
    w,
    h,
    `body{background:${bg};display:grid;place-items:center}
     .l{display:flex;align-items:center;gap:${w * 0.03}px}
     .m{height:${h * 0.5}px}
     .t{display:flex;flex-direction:column;gap:${h * 0.035}px}
     .wm{font-size:${h * 0.22}px;line-height:.9;color:${ink}}
     .tg{font-size:${h * 0.036}px;color:${sub};padding-left:${h * 0.008}px}`,
    `<div class="l"><img class="mark m" src="${mark}"><div class="t"><div class="serif wm">SAMPeer Studio</div><div class="mono tg">${TAGLINE}</div></div></div>`,
  );
}

function lockupV({ bg, ink, sub, mark = MARK, s = 1600 }) {
  return page(
    s,
    s,
    `body{background:${bg};display:grid;place-items:center}
     .l{display:flex;flex-direction:column;align-items:center}
     .m{height:${s * 0.34}px}
     .wm{margin-top:${s * 0.06}px;font-size:${s * 0.105}px;line-height:.9;color:${ink}}
     .tg{margin-top:${s * 0.03}px;font-size:${s * 0.018}px;color:${sub}}`,
    `<div class="l"><img class="mark m" src="${mark}"><div class="serif wm">SAMPeer Studio</div><div class="mono tg">${TAGLINE}</div></div>`,
  );
}

function appIcon(s, { radius = 0.225, pad = 0.2, bg = C.white, mark = MARK } = {}) {
  return page(
    s,
    s,
    `body{background:transparent;display:grid;place-items:center}
     .t{width:${s}px;height:${s}px;border-radius:${s * radius}px;background:${bg};display:grid;place-items:center}
     .m{height:${s * (1 - pad * 2)}px}`,
    `<div class="t"><img class="mark m" src="${mark}"></div>`,
  );
}

/* ------------------------------------------------------------ brand board */
function board() {
  const W = 2400,
    H = 4090,
    P = 160;
  const sw = [
    ["Violet", C.purple, "oklch(0.50 0.25 292)", "Accent, buttons, rules", true],
    ["Violet Deep", C.purpleDeep, "oklch(0.43 0.24 292)", "Pressed, small type on white", true],
    ["Lilac", C.lilac, "oklch(0.76 0.15 298)", "Purple type on black", false],
    ["Ink", C.ink, "oklch(0.16 0 0)", "Type, night panels", true],
    ["Paper", C.white, "oklch(0.995 0 0)", "The ground", false],
    ["Mist", C.mist, "oklch(0.965 0 0)", "Cards, wells", false],
    ["Rule", C.line, "oklch(0.90 0 0)", "Hairlines", false],
  ];
  const swatches = sw
    .map(
      ([n, hex, ok, role, dark]) => `<div class="sw">
      <div class="chip" style="background:${hex};${hex === C.white ? `box-shadow:inset 0 0 0 2px ${C.line}` : ""}">
        <span class="mono" style="color:${dark ? "#fff" : C.ink}">${hex.toUpperCase()}</span></div>
      <div class="swn serif">${n}</div><div class="swr">${role}</div><div class="mono swo">${ok}</div></div>`,
    )
    .join("");
  return page(
    W,
    H,
    `body{background:${C.white};color:${C.ink};padding:${P}px}
     .row{display:grid;grid-template-columns:420px 1fr;gap:80px;padding:96px 0;border-top:2px solid ${C.ink}}
     .row:first-of-type{border-top:0;padding-top:0}
     .k{font-size:22px;color:${C.purple}}
     .kt{margin-top:22px;font-size:30px;line-height:1.45;color:${C.muted};max-width:340px}
     header{display:flex;justify-content:space-between;align-items:flex-end;padding-bottom:110px}
     .hl{display:flex;align-items:center;gap:56px}
     .hl img{height:300px}
     .hw{font-size:168px;line-height:.86}
     .ht{margin-top:30px;font-size:24px;color:${C.muted}}
     .meta{text-align:right;font-size:20px;line-height:2;color:${C.muted}}
     .logos{display:grid;grid-template-columns:1.25fr 1fr 1fr;gap:28px}
     .tile{height:520px;border-radius:28px;display:grid;place-items:center;position:relative}
     .tile img{height:250px}
     .tile .cap{position:absolute;left:32px;bottom:28px;font-size:17px}
     .cs{display:grid;grid-template-columns:1fr 1fr;gap:28px;margin-top:28px}
     .cs .tile{height:360px}
     .grid{position:absolute;inset:0;border-radius:28px;background-image:linear-gradient(${C.line} 1px,transparent 1px),linear-gradient(90deg,${C.line} 1px,transparent 1px);background-size:40px 40px;opacity:.7}
     .box{position:relative;border:2px dashed ${C.purple};padding:38px;border-radius:6px;margin-bottom:40px}
     .box img{height:130px;display:block}
     .sws{display:grid;grid-template-columns:repeat(4,1fr);gap:28px 24px}
     .chip{height:230px;border-radius:22px;padding:24px;display:flex;align-items:flex-end}
     .chip .mono{font-size:18px}
     .swn{margin-top:22px;font-size:46px;line-height:1}
     .swr{margin-top:8px;font-size:24px;color:${C.muted}}
     .swo{margin-top:10px;font-size:16px;color:${C.muted};letter-spacing:.08em}
     .type{display:grid;grid-template-columns:1fr 1fr 1fr;gap:28px}
     .tc{background:${C.mist};border-radius:28px;padding:44px;min-height:420px;display:flex;flex-direction:column;justify-content:space-between}
     .ag{font-size:200px;line-height:.8}
     .tn{font-size:34px}.tu{margin-top:10px;font-size:24px;color:${C.muted};line-height:1.4}
     .voice{display:grid;grid-template-columns:1.4fr 1fr;gap:28px}
     .night{background:${C.black};color:#fff;border-radius:28px;padding:64px;min-height:460px;display:flex;flex-direction:column;justify-content:space-between}
     .vq{font-size:92px;line-height:.98}
     .vq em{font-style:normal;color:${C.lilac}}
     .btns{display:flex;gap:20px;align-items:center}
     .b{font-family:'Hanken Grotesk';font-weight:600;font-size:26px;padding:24px 40px;border-radius:999px}
     .rules{background:${C.mist};border-radius:28px;padding:56px;font-size:28px;line-height:1.5}
     .rules li{list-style:none;padding:16px 0;border-top:1.5px solid ${C.line};display:flex;gap:20px}
     .rules li:first-child{border-top:0}
     .rules b{font-family:'Geist Mono';font-weight:500;font-size:18px;letter-spacing:.14em;padding-top:8px;min-width:64px}
     footer{display:flex;justify-content:space-between;padding-top:70px;border-top:2px solid ${C.ink};font-size:20px;color:${C.muted}}`,
    `<header><div class="hl"><img class="mark" src="${MARK}"><div><div class="serif hw">SAMPeer Studio</div><div class="mono ht">Brand guidelines &nbsp;/&nbsp; Edition 11</div></div></div>
      <div class="mono meta">Websites<br>Automation<br>Founder brands</div></header>

    <section class="row"><div><div class="mono k">01 &nbsp;Logo</div><p class="kt">The ribbon S is the signature. It appears in its own glossy violet, or in one flat colour when print or contrast needs it.</p></div>
      <div><div class="logos">
        <div class="tile" style="background:${C.mist}"><img class="mark" src="${MARK}"><span class="mono cap" style="color:${C.muted}">Primary on paper</span></div>
        <div class="tile" style="background:${C.black}"><img class="mark" src="${MARK}"><span class="mono cap" style="color:#9a9a9a">On black</span></div>
        <div class="tile" style="background:${C.purple}"><img class="mark" src="${MARK_W}"><span class="mono cap" style="color:#e6dcff">One colour, reversed</span></div>
      </div>
      <div class="cs">
        <div class="tile" style="background:${C.white};box-shadow:inset 0 0 0 2px ${C.line}"><div class="grid"></div><div class="box"><img class="mark" src="${MARK}"></div><span class="mono cap" style="color:${C.purple}">Clear space: half the mark's width on every side</span></div>
        <div class="tile" style="background:${C.white};box-shadow:inset 0 0 0 2px ${C.line};gap:40px;display:flex;justify-content:center;align-items:flex-end;padding-bottom:110px">
          <img class="mark" style="height:160px" src="${MARK}"><img class="mark" style="height:96px" src="${MARK}"><img class="mark" style="height:48px" src="${MARK}"><img class="mark" style="height:24px" src="${MARK_K}">
          <span class="mono cap" style="color:${C.muted}">Minimum 24 px tall; below that, one colour</span></div>
      </div></div></section>

    <section class="row"><div><div class="mono k">02 &nbsp;Colour</div><p class="kt">Paper is the ground. Ink carries the words. Violet is rationed to the one thing that matters on a screen.</p></div>
      <div class="sws">${swatches}
        <div class="sw"><div class="chip" style="background:linear-gradient(90deg,${C.white} 0 70%,${C.ink} 70% 90%,${C.purple} 90%);box-shadow:inset 0 0 0 2px ${C.line}"></div>
        <div class="swn serif">Proportion</div><div class="swr">70 paper, 20 ink, 10 violet</div></div></div></section>

    <section class="row"><div><div class="mono k">03 &nbsp;Type</div><p class="kt">A high-contrast serif for what we say, a quiet grotesk for what we explain, a mono for labels.</p></div>
      <div class="type">
        <div class="tc"><div class="serif ag">Aa</div><div><div class="serif tn" style="font-size:44px">Cormorant Garamond</div><div class="tu">Display, 500, roman only. Headlines, quotes, the wordmark.</div></div></div>
        <div class="tc"><div class="ag" style="font-weight:500;font-size:180px;letter-spacing:-.03em">Aa</div><div><div class="tn" style="font-weight:600">Hanken Grotesk</div><div class="tu">Body and interface, 400 to 600.</div></div></div>
        <div class="tc"><div class="ag" style="font-family:'Geist Mono';font-size:150px;letter-spacing:-.04em">Aa</div><div><div class="tn" style="font-family:'Geist Mono';font-size:30px">Geist Mono</div><div class="tu">Labels and meta, small caps tracked wide.</div></div></div>
      </div></section>

    <section class="row"><div><div class="mono k">04 &nbsp;Voice</div><p class="kt">Name the problem plainly, then the fix. Short sentences. No hype words.</p></div>
      <div class="voice">
        <div class="night"><div class="mono" style="font-size:18px;color:${C.lilac}">In use</div>
          <div class="serif vq">Your business is better than it looks online. <em>We fix that.</em></div>
          <div class="btns"><span class="b" style="background:${C.purple};color:#fff">Book a call</span><span class="b" style="box-shadow:inset 0 0 0 2px #444;color:#fff">See the work</span></div></div>
        <ul class="rules">
          <li><b style="color:${C.purple}">Do</b>Violet on one element per screen</li>
          <li><b style="color:${C.purple}">Do</b>White type on violet buttons</li>
          <li><b style="color:${C.purple}">Do</b>Real photos in natural colour</li>
          <li><b style="color:${C.muted}">Don't</b>Recolour, stretch or outline the mark</li>
          <li><b style="color:${C.muted}">Don't</b>Glows, neon or gradient type</li>
          <li><b style="color:${C.muted}">Don't</b>Violet body text on black</li>
        </ul>
      </div></section>

    <footer><span class="mono">SAMPeer Studio</span><span class="mono">${TAGLINE}</span><span class="mono">@sampeer.studio</span></footer>`,
  );
}

/* ------------------------------------------------------------- instagram */
function igProfile(bg, mark = MARK) {
  const s = 1080;
  return page(s, s, `body{background:${bg};display:grid;place-items:center}.m{height:${s * 0.56}px}`, `<img class="mark m" src="${mark}">`);
}

function igHighlight(label, Cmp) {
  const w = 1080,
    hgt = 1920;
  return page(
    w,
    hgt,
    `body{background:${C.white};display:grid;place-items:center}
     .r{width:820px;height:820px;border-radius:50%;background:${C.mist};display:grid;place-items:center;box-shadow:inset 0 0 0 3px ${C.line}}`,
    `<div class="r">${icon(Cmp, 380, C.purple, "light")}</div><!-- ${label} -->`,
  );
}

const POST_CSS = `body{padding:96px;display:flex;flex-direction:column;justify-content:space-between}
  .top{display:flex;justify-content:space-between;align-items:center}
  .top img{height:84px}
  .h{font-size:22px}
  .q{font-size:128px;line-height:.95}
  .foot{display:flex;justify-content:space-between;font-size:22px}`;

function postIntro() {
  return page(
    1080,
    1350,
    `body{background:${C.white};color:${C.ink}}${POST_CSS}
     .q em{font-style:normal;color:${C.purple}}`,
    `<div class="top"><img class="mark" src="${MARK}"><span class="mono h" style="color:${C.muted}">@sampeer.studio</span></div>
     <div class="serif q">Get noticed.<br>Remembered.<br><em>Chosen.</em></div>
     <div class="mono foot" style="color:${C.muted}"><span>SAMPeer Studio</span><span>01 / 03</span></div>`,
  );
}

function postServices() {
  const rows = [
    ["01", "Websites", "Looking smaller online than you are"],
    ["02", "Automation", "Enquiries nobody answers at 11 pm"],
    ["03", "Founder brands", "Nobody knowing who is behind it"],
  ]
    .map(
      ([n, t, f]) => `<div class="sr"><span class="mono n">${n}</span><div><div class="serif st">${t}</div><div class="sf">Fixes: ${f}</div></div></div>`,
    )
    .join("");
  return page(
    1080,
    1350,
    `body{background:${C.white};color:${C.ink}}${POST_CSS}
     .sr{display:grid;grid-template-columns:110px 1fr;padding:44px 0;border-top:2px solid ${C.ink}}
     .sr:last-child{border-bottom:2px solid ${C.ink}}
     .n{font-size:24px;color:${C.purple};padding-top:20px}
     .st{font-size:84px;line-height:1}
     .sf{margin-top:14px;font-size:30px;color:${C.muted}}`,
    `<div class="top"><img class="mark" src="${MARK}"><span class="mono h" style="color:${C.purple}">What we fix</span></div>
     <div>${rows}</div>
     <div class="mono foot" style="color:${C.muted}"><span>SAMPeer Studio</span><span>02 / 03</span></div>`,
  );
}

function postStatement() {
  return page(
    1080,
    1350,
    `body{background:${C.black};color:#fff}${POST_CSS}
     .q{font-size:118px}.q em{font-style:normal;color:${C.lilac}}
     .cta{display:inline-block;margin-top:56px;font-weight:600;font-size:30px;padding:26px 44px;border-radius:999px;background:${C.purple};color:#fff}`,
    `<div class="top"><img class="mark" src="${MARK}"><span class="mono h" style="color:#9a9a9a">@sampeer.studio</span></div>
     <div><div class="serif q">Your business is better than it looks online. <em>We fix that.</em></div><span class="cta">Link in bio</span></div>
     <div class="mono foot" style="color:#9a9a9a"><span>SAMPeer Studio</span><span>03 / 03</span></div>`,
  );
}

/* --------------------------------------------------------------- og card */
function og() {
  return page(
    1200,
    630,
    `body{background:${C.white};color:${C.ink};display:grid;grid-template-columns:1fr 400px;gap:0}
     .l{padding:64px 0 56px 72px;display:flex;flex-direction:column;justify-content:space-between}
     .b{display:flex;align-items:center;gap:18px}.b img{height:64px}.b span{font-size:40px}
     .q{font-size:76px;line-height:.98;max-width:640px}.q em{font-style:normal;color:${C.purple}}
     .u{font-size:17px;color:${C.muted}}
     .p{margin:40px 40px 40px 0;border-radius:22px;background:url(file:///${ROOT}/public/founder/river.v1.webp) center 30%/cover}`,
    `<div class="l"><div class="b"><img class="mark" src="${MARK}"><span class="serif">SAMPeer Studio</span></div>
       <div class="serif q">Your business is better than it looks online. <em>We fix that.</em></div>
       <div class="mono u">Websites &nbsp;/&nbsp; Automation &nbsp;/&nbsp; Founder brands</div></div><div class="p"></div>`,
  );
}

/* ------------------------------------------------------------------- run */
await monoMarks();

await save("logo-horizontal-paper", 2400, 900, lockupH({ bg: C.white, ink: C.ink, sub: C.muted }));
await save("logo-horizontal-black", 2400, 900, lockupH({ bg: C.black, ink: "#ffffff", sub: "#9a9a9a" }));
await save("logo-horizontal-violet", 2400, 900, lockupH({ bg: C.purple, ink: "#ffffff", sub: "#e6dcff", mark: MARK_W }));
await save("logo-horizontal-transparent", 2400, 900, lockupH({ bg: "transparent", ink: C.ink, sub: C.muted }), { transparent: true });
await save("logo-stacked-paper", 1600, 1600, lockupV({ bg: C.white, ink: C.ink, sub: C.muted }));
await save("logo-stacked-black", 1600, 1600, lockupV({ bg: C.black, ink: "#ffffff", sub: "#9a9a9a" }));
await save("logo-stacked-violet", 1600, 1600, lockupV({ bg: C.purple, ink: "#ffffff", sub: "#e6dcff", mark: MARK_W }));

await save("app-icon", 1024, 1024, appIcon(1024), { transparent: true });
await save("icon", 512, 512, appIcon(512), { transparent: true, to: `${ROOT}/app/icon.png` });
await save("apple-icon", 180, 180, appIcon(180, { radius: 0 }), { to: `${ROOT}/app/apple-icon.png` });
await save("logo", 512, 512, appIcon(512, { radius: 0 }), { to: `${ROOT}/public/logo.png` });

await save("brand-kit", 2400, 4090, board());

await save("instagram/profile-paper", 1080, 1080, igProfile(C.white));
await save("instagram/profile-black", 1080, 1080, igProfile(C.black));
const HL = [
  ["work", Icon.Browsers],
  ["services", Icon.SquaresFour],
  ["process", Icon.Path],
  ["clients", Icon.ChatCircleText],
  ["contact", Icon.PaperPlaneTilt],
];
for (const [n, I] of HL) await save(`instagram/highlight-${n}`, 1080, 1920, igHighlight(n, I));
await save("instagram/post-01-intro", 1080, 1350, postIntro());
await save("instagram/post-02-services", 1080, 1350, postServices());
await save("instagram/post-03-statement", 1080, 1350, postStatement());

await save("og", 1200, 630, og(), { to: `${ROOT}/app/opengraph-image.jpg` });

rmSync(TMP, { recursive: true, force: true });
console.log("done");

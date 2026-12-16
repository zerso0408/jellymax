/**
 * Draws every JellyMax logo asset from one definition of the mark: two
 * rounded play triangles, the front one cut out of the back one by a gap.
 *
 *   bun scripts/branding/generate-icons.ts
 *
 * Needs `rsvg-convert` (brew install librsvg). Change the colors or the
 * geometry below and run it again; every PNG in assets/images that carries
 * the logo, and the Icon Composer layers of the iOS icon, are rewritten.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const IMAGES = join(import.meta.dir, "..", "..", "assets", "images");
const GLASS_ICON = join(IMAGES, "icon-ios-liquid-glass.icon");

export const BRAND = {
  back: "#EF4444",
  front: "#F97316",
  background: "#0B0B0F",
};

type Palette = { back: string; front: string };

const COLOR: Palette = { back: BRAND.back, front: BRAND.front };
const MONO: Palette = { back: "#FFFFFF", front: "#FFFFFF" };
const TINTED: Palette = { back: "#8A8A8A", front: "#FFFFFF" };

// The mark on a 1024 canvas, centered on (512, 512): a large back triangle
// and a smaller front one set into it, 630 px wide with the rounding.
const BACK = "M241.1 244.9 L241.1 779.1 L703.5 512 Z";
const FRONT = "M461.6 323 L461.6 701 L789.2 512 Z";
const BACK_ROUND = 88;
const FRONT_ROUND = 76;
const GAP = 38;
const MARK_WIDTH = 630;
const GAP_MASK = `<rect width="1024" height="1024" fill="#fff"/>
  <path d="${FRONT}" fill="#000" stroke="#000" stroke-width="${FRONT_ROUND + 2 * GAP}" stroke-linejoin="round"/>`;

let maskCount = 0;

/** The mark scaled by `scale` and centered on (cx, cy). */
const mark = (palette: Palette, scale: number, cx: number, cy: number) => {
  const id = `gap${maskCount++}`;
  const tx = cx - 512 * scale;
  const ty = cy - 512 * scale;
  return `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
  ${GAP_MASK}
</mask>
<g transform="translate(${tx} ${ty}) scale(${scale})">
  <path d="${BACK}" fill="${palette.back}" stroke="${palette.back}" stroke-width="${BACK_ROUND}" stroke-linejoin="round" mask="url(#${id})"/>
  <path d="${FRONT}" fill="${palette.front}" stroke="${palette.front}" stroke-width="${FRONT_ROUND}" stroke-linejoin="round"/>
</g>`;
};

/** "Jelly" in white, "Max" in the front color, left edge at x. */
const wordmark = (x: number, baseline: number, size: number) =>
  `<text x="${x}" y="${baseline}" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="700" font-size="${size}" fill="#FFFFFF">Jelly<tspan fill="${BRAND.front}">Max</tspan></text>`;

const svg = (
  width: number,
  height: number,
  background: string | null,
  body: string,
) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
${background ? `<rect width="${width}" height="${height}" fill="${background}"/>` : ""}
${body}
</svg>`;

/** The mark and the wordmark side by side, centered on the canvas. */
const lockup = (
  width: number,
  height: number,
  markScale: number,
  textSize: number,
) => {
  const markWidth = MARK_WIDTH * markScale;
  const gap = textSize * 0.3;
  // Helvetica Neue Bold sets "JellyMax" at about 4.1 em.
  const textWidth = textSize * 4.1;
  const left = (width - (markWidth + gap + textWidth)) / 2;
  const cy = height / 2;
  return (
    mark(COLOR, markScale, left + markWidth / 2, cy) +
    wordmark(left + markWidth + gap, cy + textSize * 0.36, textSize)
  );
};

type Output = { file: string; svg: string; width?: number; height?: number };

const icon1024 = (background: string | null, palette: Palette, scale: number) =>
  svg(1024, 1024, background, mark(palette, scale, 512, 512));

const tvosIcon = svg(1280, 768, BRAND.background, mark(COLOR, 0.75, 640, 384));
const topShelf = svg(1920, 720, BRAND.background, lockup(1920, 720, 0.55, 150));
const topShelfWide = svg(
  2320,
  720,
  BRAND.background,
  lockup(2320, 720, 0.55, 150),
);

const OUTPUTS: Output[] = [
  // App icon for Expo's default and the iOS fallback, opaque.
  { file: "icon.png", svg: icon1024(BRAND.background, COLOR, 1) },
  { file: "icon-ios-light.png", svg: icon1024("#F5F5F5", COLOR, 1) },
  { file: "icon-ios-tinted.png", svg: icon1024("#000000", TINTED, 1) },
  // The bare mark, centered with about 23% room on each side: the login
  // screens and the splash screen draw it at a fixed size.
  { file: "icon-ios-plain.png", svg: icon1024(null, COLOR, 0.88) },
  // Android's adaptive icon keeps its foreground inside a 676 px circle.
  { file: "icon-android-plain.png", svg: icon1024(null, COLOR, 0.75) },
  { file: "icon-android-themed.png", svg: icon1024(null, MONO, 0.75) },
  // Android's status bar icon: white on transparent.
  { file: "notification.png", svg: icon1024(null, MONO, 1.45), width: 96 },
  { file: "tv-launch-logo.png", svg: icon1024(null, COLOR, 1.45), width: 512 },
  { file: "icon-tvos.png", svg: tvosIcon },
  { file: "icon-tvos-small.png", svg: tvosIcon, width: 400 },
  { file: "icon-tvos-small-2x.png", svg: tvosIcon, width: 800 },
  { file: "icon-tvos-topshelf.png", svg: topShelf },
  { file: "icon-tvos-topshelf-2x.png", svg: topShelf, width: 3840 },
  { file: "icon-tvos-topshelf-wide.png", svg: topShelfWide },
  { file: "icon-tvos-topshelf-wide-2x.png", svg: topShelfWide, width: 4640 },
  {
    file: "tv-banner.png",
    svg: svg(320, 180, BRAND.background, lockup(320, 180, 0.12, 36)),
  },
  {
    file: "splash.png",
    svg: svg(1284, 2778, BRAND.background, mark(COLOR, 0.6, 642, 1389)),
  },
];

/** One Icon Composer layer: a single triangle on the 1024 canvas. */
const glassLayer = (
  path: string,
  color: string,
  round: number,
  cutByFront: boolean,
) =>
  svg(
    1024,
    1024,
    null,
    `${cutByFront ? `<mask id="gap" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">${GAP_MASK}</mask>` : ""}
<path d="${path}" fill="${color}" stroke="${color}" stroke-width="${round}" stroke-linejoin="round"${cutByFront ? ' mask="url(#gap)"' : ""}/>`,
  );

const p3 = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(
    (i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255,
  );
  return `display-p3:${[r, g, b, 1].map((v) => v.toFixed(5)).join(",")}`;
};

const glassGroup = (image: string, tintedGray: number) => ({
  layers: [
    {
      "fill-specializations": [
        { value: "none" },
        {
          appearance: "tinted",
          value: {
            "automatic-gradient": `gray:${tintedGray.toFixed(5)},1.00000`,
          },
        },
      ],
      glass: true,
      hidden: false,
      "image-name": image,
      name: image.replace(/\.svg$/, ""),
    },
  ],
  name: "Group",
  opacity: 1,
  position: { scale: 1, "translation-in-points": [0, 0] },
  shadow: { kind: "layer-color", opacity: 0.4 },
  specular: true,
  translucency: { enabled: true, value: 0.4 },
});

const writeGlassIcon = () => {
  const assets = join(GLASS_ICON, "Assets");
  rmSync(assets, { recursive: true, force: true });
  execFileSync("mkdir", ["-p", assets]);
  writeFileSync(
    join(assets, "jellymax_back.svg"),
    glassLayer(BACK, BRAND.back, BACK_ROUND, true),
  );
  writeFileSync(
    join(assets, "jellymax_front.svg"),
    glassLayer(FRONT, BRAND.front, FRONT_ROUND, false),
  );
  const config = {
    fill: { solid: p3(BRAND.background) },
    // Icon Composer draws the first group on top.
    groups: [
      glassGroup("jellymax_front.svg", 1),
      glassGroup("jellymax_back.svg", 0.55),
    ],
    "supported-platforms": { circles: ["watchOS"], squares: "shared" },
  };
  writeFileSync(
    join(GLASS_ICON, "icon.json"),
    `${JSON.stringify(config, null, 2)}\n`,
  );
};

const main = () => {
  const work = mkdtempSync(join(tmpdir(), "jellymax-icons-"));
  try {
    for (const output of OUTPUTS) {
      const source = join(work, `${output.file}.svg`);
      writeFileSync(source, output.svg);
      const size = [
        ...(output.width ? ["-w", String(output.width)] : []),
        ...(output.height ? ["-h", String(output.height)] : []),
      ];
      execFileSync("rsvg-convert", [
        ...size,
        "-o",
        join(IMAGES, output.file),
        source,
      ]);
      console.log(`wrote assets/images/${output.file}`);
    }
    writeGlassIcon();
    // In the repo's JSON style, so `bun run check` passes on what it wrote.
    execFileSync(
      "bunx",
      ["biome", "format", "--write", join(GLASS_ICON, "icon.json")],
      {
        stdio: "ignore",
      },
    );
    console.log("wrote assets/images/icon-ios-liquid-glass.icon");
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
};

if (import.meta.main) main();

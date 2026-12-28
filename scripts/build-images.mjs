/**
 * Turns the originals in art/ into the files the site serves from public/.
 * node scripts/build-images.mjs [hall|stories|logo|traces|corridor ...]
 */
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "art/source");
const REN = path.join(ROOT, "art/renders");
const PUB = path.join(ROOT, "public");
const want = process.argv.slice(2);
// node scripts/build-images.mjs stories/gerlee   builds only that folder
const run = (k) => !want.length || want.some((w) => w.split("/")[0] === k);
const out = (p) => {
  const f = path.join(PUB, p);
  mkdirSync(path.dirname(f), { recursive: true });
  return f;
};
const jobs = [];
const job = (label, img, file) =>
  jobs.push(img.toFile(out(file)).then((i) => console.log(`${label} ${file} ${i.width}x${i.height} ${(i.size / 1024).toFixed(0)} KB`)));

/** Equal frames side by side. */
async function sheet(files, w, h, file, quality) {
  const row = await Promise.all(files.map(async (f, i) => ({ input: await sharp(f).resize(w, h, { fit: "fill" }).png().toBuffer(), left: i * w, top: 0 })));
  const flat = await sharp({ create: { width: w * files.length, height: h, channels: 4, background: "#0000" } }).composite(row).png().toBuffer();
  job("sheet", sharp(flat).webp({ quality, alphaQuality: 80, effort: 5 }), file);
}
const frames = (prefix) =>
  readdirSync(REN)
    .filter((f) => new RegExp(`^${prefix}-\\d+\\.png$`).test(f))
    .sort()
    .map((f) => path.join(REN, f));

if (run("logo") && existsSync(path.join(SRC, "logo/dreadgate.png"))) {
  // the gate over the open book, and the name under it: bone on black, so the brightness is the shape
  const cut = async (left, top, width, height) => {
    const a = await sharp(path.join(SRC, "logo/dreadgate.png")).extract({ left, top, width, height }).removeAlpha().greyscale().linear(1.09, -6).raw().toBuffer();
    return sharp({ create: { width, height, channels: 3, background: "#f9edd5" } }).joinChannel(a, { raw: { width, height, channels: 1 } }).png().toBuffer();
  };
  const gate = await cut(280, 168, 694, 602);
  const name = await cut(164, 786, 932, 186);
  job("logo", sharp(gate).resize({ width: 232 }).webp({ quality: 90 }), "art/emblem.webp");
  job("logo", sharp(name).resize({ width: 480 }).webp({ quality: 90 }), "art/name.webp");
  mkdirSync(path.join(REN, "corridor"), { recursive: true });
  job("logo", sharp(gate).png(), "../art/renders/corridor/gate.png"); // for the premium door
  for (const [size, file] of [[180, "apple-icon"], [64, "icon"]]) {
    const w = Math.round(size * 0.8);
    job("logo", sharp({ create: { width: size, height: size, channels: 3, background: "#050909" } }).composite([{ input: await sharp(gate).resize({ width: w }).png().toBuffer() }]).png(), `../app/${file}.png`);
  }
}

if (run("stories")) {
  const list = {
    "horio/1": "horio/1-tarvaga.jpg",
    "horio/2": "horio/2-emneleg.jpg",
    "horio/3": "horio/3-koridor.jpg",
    "horio/4": "horio/4-huiten.jpg",
    "horio/5": "horio/5-tolgod.jpg",
    "us-irlee/1": "us-irlee/1-tag.png",
    "us-irlee/2": "us-irlee/2-gutal.png",
    "us-irlee/3": "us-irlee/3-barildaan.png",
    "us-irlee/4": "us-irlee/4-ayaga.png",
    "us-irlee/5": "us-irlee/5-deever.png",
    "us-irlee/6": "us-irlee/6-tulhuur.png",
    "us-irlee/7": "us-irlee/7-ogsuur.png",
    "us-irlee/8": "us-irlee/8-huurtsag.png",
    "ta-hoyor/1": "ta-hoyor/1-suudal.webp",
    "ta-hoyor/6": "ta-hoyor/6-avdar.webp",
    "ta-hoyor/7": "ta-hoyor/7-hoyor-or.webp",
    "ta-hoyor/9a": "ta-hoyor/9-mos.webp",
    "ta-hoyor/9a-tall": "ta-hoyor/9-mos-bosoo.webp",
    "ta-hoyor/9b": "ta-hoyor/9-nuur.webp",
    "gerlee/1": "gerlee/01-noir.webp",
    "gerlee/2a": "gerlee/02-deel-a.png",
    "gerlee/2b": "gerlee/02-deel-b.png",
    "gerlee/16": "gerlee/16-shuugee.png",
    "gerlee/8": "gerlee/08-anivch.webp",
    "gerlee/9": "gerlee/09-manaach.webp",
    "gerlee/9-tall": "gerlee/09-manaach-bosoo.webp",
    "gerlee/14": "gerlee/14-hoishoo.webp",
    "gerlee/15": "gerlee/15-hairtsag.webp",
  };
  const only = want.filter((w) => w.startsWith("stories/")).map((w) => w.slice(8));
  for (const [to, from] of Object.entries(list)) {
    if (only.length && !only.some((o) => to.startsWith(o))) continue;
    const img = sharp(path.join(SRC, from));
    job("story", img.clone().webp({ quality: 80, effort: 5 }), `stories/${to}.webp`);
    job("story", img.clone().resize({ width: 800, withoutEnlargement: true }).webp({ quality: 76, effort: 5 }), `stories/${to}-800.webp`);
  }
}

/* What matters in these two lies at the very bottom, where the page fades its pictures out.
   A strip of soft ground under them lifts it into the light. */
if (run("stories") && (!want.some((w) => w.includes("/")) || want.some((w) => w.startsWith("stories/us-irlee")))) {
  for (const [to, from] of [["1-stage", "1-tag"], ["5-stage", "5-deever"]]) {
    const src = path.join(SRC, `us-irlee/${from}.png`);
    const { width, height } = await sharp(src).metadata();
    const more = Math.round(height * 0.26);
    const long = await sharp(src).removeAlpha().extend({ bottom: more, extendWith: "copy" }).png().toBuffer();
    const a = (height * 0.968) / (height + more);
    const b = (height * 1.004) / (height + more);
    const ramp = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height + more}"><linearGradient id="g" x2="0" y2="1"><stop offset="${a}" stop-color="#fff" stop-opacity="0"/><stop offset="${b}" stop-color="#fff"/></linearGradient><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
    const soft = await sharp(await sharp(long).blur(26).png().toBuffer()).ensureAlpha().composite([{ input: ramp, blend: "dest-in" }]).png().toBuffer();
    // and the strip itself sinks into the dark of the page
    const dark = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height + more}"><linearGradient id="g" x2="0" y2="1"><stop offset="${a - 0.015}" stop-color="#0a1013" stop-opacity="0"/><stop offset="${a + 0.03}" stop-color="#0a1013" stop-opacity=".62"/><stop offset="${a + 0.1}" stop-color="#0a1013"/></linearGradient><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
    job("story", sharp(long).composite([{ input: soft }, { input: dark }]).webp({ quality: 80, effort: 5 }), `stories/us-irlee/${to}.webp`);
  }
}

if (run("hall") && existsSync(path.join(REN, "wide-on.png"))) {
  for (const w of [1440, 1920, 2880]) job("hall", sharp(path.join(REN, "wide-on.png")).resize({ width: w }).webp({ quality: w > 2000 ? 72 : 78, effort: 5 }), `art/hall/wide-${w}.webp`);
  for (const w of [960, 1440, 2048]) job("hall", sharp(path.join(REN, "tall-on.png")).resize({ width: w }).webp({ quality: w > 1500 ? 70 : 76, effort: 5 }), `art/hall/tall-${w}.webp`);
  for (const L of ["wide", "tall"]) {
    for (const n of [1, 2, 3, 4, 5])
      for (const s of ["a", "b"]) {
        const f = (k) => sharp(path.join(REN, `${L}-${n}${s}-${k}.png`));
        job("hall", f("niche").webp({ quality: 74, effort: 5 }), `art/hall/${L}-${n}${s}-niche.webp`);
        job("hall", f("object").webp({ quality: 80, alphaQuality: 90, effort: 5 }), `art/hall/${L}-${n}${s}-object.webp`);
      }
    // starts with her back to the viewer
    const d = frames(`${L}-dancer`);
    const m = await sharp(d[0]).metadata();
    await sheet([...d.slice(20), ...d.slice(0, 20)], m.width, m.height, `art/hall/${L}-dancer.webp`, 78);
    const moved = path.join(REN, `${L}-moved.png`);
    if (existsSync(moved)) job("hall", sharp(moved).resize({ width: L === "wide" ? 1920 : 1440 }).webp({ quality: 74, alphaQuality: 80 }), `art/hall/${L}-moved.webp`);
  }
}

/** Frames in rows, for sheets that would be too wide otherwise. */
async function board(files, cols, w, h, file, quality, light = 1) {
  const row = await Promise.all(files.map(async (f, i) => ({ input: await sharp(f).resize(w, h, { fit: "fill" }).modulate({ brightness: light }).png().toBuffer(), left: (i % cols) * w, top: Math.floor(i / cols) * h })));
  const flat = await sharp({ create: { width: w * cols, height: h * Math.ceil(files.length / cols), channels: 4, background: "#0000" } }).composite(row).png().toBuffer();
  job("board", sharp(flat).webp({ quality, alphaQuality: 80, effort: 5 }), file);
}

if (run("corridor") && existsSync(path.join(REN, "corridor/stair-gate.png"))) {
  // how wide each picture is on a large screen; a phone gets six tenths of it
  const list = { wall: 2700, plain: 2700, floor: 1764, end: 1170, "stair-foot": 3000, "stair-ground": 1512, "stair-side": 2800, "stair-top": 2100, "stair-front": 748, "stair-rail": 1900, "stair-gate": 1248, ceiling: 1260, figure: 300, ...Object.fromEntries([1, 2, 3, 4].flatMap((i) => [[`door-${i}`, 644], [`room-${i}`, 1500]])) };
  for (const [k, w] of Object.entries(list))
    for (const [dir, by] of [["corridor", 1], ["corridor/s", 0.6]]) {
      const img = sharp(path.join(REN, `corridor/${k}.png`)).resize({ width: Math.round(w * by) });
      job("corridor", (["figure", "wall", "stair-foot"].includes(k) ? img : img.removeAlpha()).webp({ quality: k.startsWith("room") ? 78 : 72, alphaQuality: 80, effort: 5 }), `art/${dir}/${k}.webp`);
    }
  // the light behind the gate, with the glow it has in the eye
  const fire = await sharp(path.join(REN, "corridor/stair-fire.png")).removeAlpha().linear([1, 0.34, 0.16], [0, -8, -8]).png().toBuffer();
  const { width, height } = await sharp(fire).metadata();
  const glow = (s, k) => sharp(fire).removeAlpha().blur(s).linear(k, 0).png().toBuffer();
  const lit = await sharp(fire).removeAlpha().composite([{ input: await glow(width / 90, 0.9), blend: "screen" }, { input: await glow(width / 24, 0.9), blend: "screen" }]).png().toBuffer();
  // it must not end at the edge of the picture
  const edge = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><linearGradient id="g"><stop offset="0"/><stop offset=".14" stop-color="#fff"/><stop offset=".86" stop-color="#fff"/><stop offset="1"/></linearGradient><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
  for (const [dir, w] of [["corridor", 936], ["corridor/s", 560]]) job("corridor", sharp(await sharp(lit).composite([{ input: edge, blend: "multiply" }]).png().toBuffer()).resize({ width: w }).webp({ quality: 80, effort: 5 }), `art/${dir}/stair-fire.webp`);
}

if (run("traces") && existsSync(path.join(REN, "truck.png"))) {
  await board(frames("head"), 6, 176, 176, "art/traces/head.webp", 80, 1.45);
  job("trace", sharp(path.join(REN, "ground.png")).modulate({ saturation: 0.5 }).normalise({ lower: 1, upper: 99 }).linear(0.66, 70).webp({ quality: 74 }), "art/traces/ground.webp");
  job("trace", sharp(path.join(REN, "truck.png")).resize({ height: 420 }).webp({ quality: 82, alphaQuality: 90 }), "art/traces/truck.webp");
}

await Promise.all(jobs);

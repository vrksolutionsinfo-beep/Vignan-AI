import sharp from "sharp";
import * as ort from "onnxruntime-node";
import { unzipSync } from "fflate";
import { statSync, existsSync, readFileSync, realpathSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import catalog from "./catalog.json" with { type: "json" };
import { requireThat, fail } from "./db.mjs";
import { village, villageScore } from "./village.mjs";
export const pilots = { ...catalog.pilots, ...village };
const folder =
  process.env.PILOT_DIR ||
  (existsSync("../backend/rice_pilot")
    ? "../backend/rice_pilot"
    : resolve("backend/rice_pilot"));
// Use the same assets for the coverage endpoint and the classifier.
export function ready(crop, model) {
  try {
    if (model) return statSync(modelPath(model.file)).size > 0;
    const p = pilots[crop];
    if (!Object.hasOwn(pilots, crop)) return false;
    const files = [p.file, "rice-features.onnx"];
    if (p.mix) files.push("dino-small.onnx");
    return files.every(file => statSync(join(folder,file)).size > 0);
  } catch { return false; }
}
const sessions = new Map(),
  heads = new Map();
export function modelPath(file) {
  try {
    const base = realpathSync(process.env.MODELS_DIR || "../data/models");
    const path = realpathSync(join(base, file));
    if (path.startsWith(base + sep) && path.endsWith(".onnx")) return path;
  } catch {}
  fail(422, "Model file not found");
}
export function canonical(name) {
  const key = name.trim().toLowerCase().replace(/\s+/g, " ");
  return (
    Object.keys(pilots).find(
      (n) => n.toLowerCase() === key || pilots[n].aliases.includes(key),
    ) || name.trim()
  );
}
export async function clean(file) {
  requireThat(file?.size > 0 && file.size <= 8388608, 413, "Check photo size");
  const img = sharp(Buffer.from(await file.arrayBuffer()), {
    limitInputPixels: 32000000,
  });
  const info = await img.metadata().catch(() => fail(415, "Unsupported image"));
  requireThat(
    ["jpeg", "png", "webp"].includes(info.format),
    415,
    "Use JPEG, PNG or WebP",
  );
  requireThat(Math.min(info.width, info.height) >= 224, 422, "Photo too small");
  const jpeg = await img
    .rotate()
    .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 88 })
    .toBuffer();
  const {
    data,
    info: { width: w },
  } = await sharp(jpeg)
    .resize(512, 512, { fit: "inside", withoutEnlargement: true })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const mean = data.reduce((x, y) => x + y, 0) / data.length;
  requireThat(mean >= 40 && mean <= 238, 422, "Check photo lighting");
  let energy = 0;
  for (let i = w + 1; i < data.length - w - 1; i++)
    if (i % w && i % w !== w - 1)
      energy +=
        (4 * data[i] - data[i - 1] - data[i + 1] - data[i - w] - data[i + w]) **
        2;
  requireThat(energy / data.length >= 12, 422, "Photo too blurry");
  return jpeg;
}
function head(p) {
  if (!heads.has(p.file)) {
    const files = unzipSync(readFileSync(join(folder, p.file)));
    function floats(name) {
      const a = files[name + ".npy"],
        offset = 10 + new DataView(a.buffer, a.byteOffset).getUint16(8, true);
      return new Float32Array(a.slice(offset).buffer);
    }
    heads.set(p.file, (p.prefix ? ["w1", "b1", "w2", "b2"] : ["ref", "weights"]).map(floats));
  }
  return heads.get(p.file);
}
const norm = (v) => Math.max(1e-8, Math.sqrt(v.reduce((s, x) => s + x * x, 0)));
const normalize = (v) => {
  const n = norm(v);
  return v.map((x) => x / n);
};
const softmax = (v, t) => {
  const max = Math.max(...v),
    ex = Array.from(v, (x) => Math.exp((x - max) / t)),
    sum = ex.reduce((a, b) => a + b);
  return ex.map((x) => x / sum);
};
async function run(path, tensor) {
  if (!sessions.has(path))
    sessions.set(
      path,
      ort.InferenceSession.create(path, {
        intraOpNumThreads: 2,
        executionProviders: ["cpu"],
      }),
    );
  const pending = sessions.get(path);
  const session = await pending.catch(error => {
    if (sessions.get(path) === pending) sessions.delete(path);
    throw error;
  });
  return (await session.run({ [session.inputNames[0]]: tensor }))[
    session.outputNames[0]
  ].data;
}
async function score(image, p, model) {
  const size = model?.size || 224,
    count = size * size;
  const rgb = await sharp(image)
    .resize(size, size, { fit: "fill", kernel: "cubic" })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer();
  const x = new Float32Array(count * 3);
  let green = 0;
  for (let i = 0; i < count; i++) {
    const r = rgb[3 * i] / 255,
      g = rgb[3 * i + 1] / 255,
      b = rgb[3 * i + 2] / 255;
    if (g > b + 0.055 && g > r * 0.85) green++;
    x[i] = (r - 0.485) / 0.229;
    x[i + count] = (g - 0.456) / 0.224;
    x[i + 2 * count] = (b - 0.406) / 0.225;
  }
  const tensor = new ort.Tensor("float32", x, [1, 3, size, size]);
  if (model)
    return softmax(
      await run(modelPath(model.file), tensor),
      model.temperature || 1,
    );
  if (green / count < 0.015) return null;
  let v = normalize(await run(join(folder, "rice-features.onnx"), tensor));
  if (p.prefix) return villageScore(v, p, head(p), softmax);
  if (p.mix) {
    const z = await run(join(folder, "dino-small.onnx"), tensor),
      avg = new Float32Array(384);
    for (let i = 384; i < z.length; i++)
      avg[i % 384] += z[i] / (z.length / 384 - 1);
    v = normalize(
      [normalize(z.slice(0, 384)), normalize(avg), v].flatMap((part, j) =>
        Array.from(part, (val) => val * Math.sqrt(p.mix[j])),
      ),
    );
  }
  const [ref, weights] = head(p),
    logits = Array(p.cols).fill(0);
  let best = -Infinity;
  for (let i = 0, row = 0; i < ref.length; i += v.length, row++) {
    let sim = 0;
    for (let j = 0; j < v.length; j++) sim += ref[i + j] * v[j];
    best = Math.max(sim, best);
    for (let j = 0; j < p.cols; j++)
      logits[j] += sim ** p.power * weights[row * p.cols + j];
  }
  const probs = softmax(logits, p.temp),
    max = Math.max(...probs),
    label = Object.keys(p.cards)[probs.indexOf(max)];
  return best < 0.55 ||
    !label ||
    max < (p.mix && label === "healthy" ? 0.9 : 0.8)
    ? null
    : probs.slice(0, Object.keys(p.cards).length);
}
export async function classify(images, crop, model) {
  const p = pilots[crop],
    labels = model?.classes || Object.keys(p.cards),
    scores = [];
  for (const image of images) {
    const row = await score(image, p, model);
    if (
      !row ||
      row.length !== labels.length ||
      row.some((x) => !Number.isFinite(x))
    )
      return [];
    if (
      !model &&
      scores.length &&
      row.indexOf(Math.max(...row)) !==
        scores[0].indexOf(Math.max(...scores[0]))
    )
      return [];
    scores.push(row);
  }
  const top = labels
    .map((label, i) => ({
      label,
      prob: scores.reduce((a, r) => a + r[i], 0) / scores.length,
    }))
    .sort((a, b) => b.prob - a.prob);
  return top[0].prob < 0.6 ||
    top[0].prob - top[1].prob < 0.15 ||
    ["other", "background", "unclear"].includes(top[0].label)
    ? []
    : top.slice(0, model ? 3 : 1);
}

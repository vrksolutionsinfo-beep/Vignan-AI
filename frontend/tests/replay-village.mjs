// Run from frontend after ml/train_village.py. No network, DB or user uploads.
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { canonical, classify, clean } from "../server/inference.mjs";
import { village } from "../server/village.mjs";

const dir = "../data/ml/pv/";
const labels = JSON.parse(readFileSync(dir+"test.json", "utf8"));
const summary = {};
let mismatches = 0;
const examples = new Map();
for (const [crop, spec] of Object.entries(village)) {
  assert.equal(canonical(spec.aliases[0]), crop);
  for (const [key, card] of Object.entries(spec.cards)) {
    for (const lang of ["en","te"]) {
      assert.ok(card["name_"+lang] && card["symptoms_"+lang] && card["cultural_"+lang][0]);
    }
    assert.deepEqual(card.chemical, []);
    if (key !== "healthy") assert.match(card.url, /^https:\/\//);
  }
  const row = summary[crop] = {tested:0, qualityRejected:0, uncertain:0, accepted:0, correct:0, errors:{}};
  for (const [id, label] of Object.entries(labels)) {
    if (!label.startsWith(spec.prefix+"___")) continue;
    row.tested++;
    const expected = label.split("___")[1].toLowerCase();
    assert.ok(spec.cards[expected]);
    let img;
    try {
      img = await clean(new Blob([readFileSync(dir+"test/"+id+".jpg")]));
    } catch (e) {
      if (![415,422].includes(e.status)) throw e;
      row.qualityRejected++;
      continue;
    }
    const [answer] = await classify([img],crop);
    if (!answer) {row.uncertain++;continue;}
    row.accepted++;
    assert.ok(spec.cards[answer.label]);
    if (answer.label === expected) {
      row.correct++;
      examples.set(crop+"."+expected, img);
    } else {
      const key = expected+" -> "+answer.label;
      row.errors[key] = (row.errors[key] || 0)+1;
    }
    if (row.accepted === 1) {
      const wrong = crop === "Apple" ? "Potato" : "Apple";
      assert.deepEqual(await classify([img], wrong), []);
      mismatches++;
    }
  }
}
assert.equal(mismatches, Object.keys(village).length);
const conflicting = [examples.get("Potato.early_blight"), examples.get("Potato.late_blight")];
assert.ok(conflicting.every(Boolean));
assert.deepEqual(await classify(conflicting, "Potato"), []);
console.table(summary);
writeFileSync("../ml/village-replay.json", JSON.stringify(summary,null,2)+"\n");


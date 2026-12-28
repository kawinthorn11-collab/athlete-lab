import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { translate } from "../scripts/translate.mjs";
import * as thai from "../src/training.js";
import { loadType } from "../src/weights.js";
import { menus, food } from "../src/food.js";
const words = JSON.parse(readFileSync("src/lang/en.json", "utf8"));

test("Values may move inside a sentence but never disappear", () => {
  const swap = (code, dict, missing = new Set()) => [translate(code, dict, missing), [...missing]];
  assert.equal(swap('`<b title="ท่า">ท่า ${a} จาก ${`เซ็ต ${b}`}</b>`', { "ท่า": "Move", "ท่า {0} จาก {1}": "{1}, move {0}", "เซ็ต {0}": "Set {0}" })[0], '`<b title="Move">${`Set ${b}`}, move ${a}</b>`');
  assert.deepEqual(swap('"ท่า"', {})[1], ["ท่า"]);
  assert.throws(() => swap("`ท่า ${a}`", { "ท่า {0}": "Move" }));
  assert.equal(swap("const x = { a }, y = 'ok'", {})[0], "const x = { a }, y = 'ok'");
});

test("English keeps the same moves for the same equipment", async () => {
  const { outputFiles } = await build({
    stdin: { contents: 'export * from "./src/training.js"; export { loadType } from "./src/weights.js"; export { menus, food } from "./src/food.js";', resolveDir: "." },
    bundle: true, format: "esm", write: false,
    plugins: [{ name: "en", setup: (b) => b.onLoad({ filter: /[\\/]src[\\/][^\\/]+\.js$/ }, ({ path }) => ({ contents: translate(readFileSync(path, "utf8"), words, new Set()) })) }],
  });
  const en = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64"));
  assert.deepEqual(Object.keys(en.exercises), Object.keys(thai.exercises));
  for (const id of Object.keys(thai.exercises)) {
    assert.equal(en.loadType(id), loadType(id), id);
    assert.ok(en.exercises[id].slice(0, 7).every((x) => typeof x !== "string" || !/[\u0e00-\u0e7f]/.test(x)), id);
    for (const place of ["home", "gym"])
      for (const gear of [[], ["db"], ["bar"], ["pull"], ["db", "bar", "pull"]])
        assert.equal(en.available(id, place, gear), thai.available(id, place, gear), id + place + gear);
  }
  assert.equal(en.food.length, food.length);
  assert.equal(en.menus.length, menus.length);
});

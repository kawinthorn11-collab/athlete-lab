// Swaps the Thai text in a source file for English while building, so the app itself is written once.
// A text is what stands between tags or quotes; {0}, {1}… are the values inside it.
import { parsers } from "prettier/plugins/babel";
const thai = /[\u0e00-\u0e7f]/;
const hole = /\u0001(\d+)\u0001/g;
function swap(raw, english, missing) {
  return raw.replace(/[^<>"]+/g, (run) => {
    if (!thai.test(run)) return run;
    const holes = [];
    const key = run.trim().replace(/\s+/g, " ").replace(hole, (_, n) => `{${holes.push(n) - 1}}`);
    const text = english[key];
    if (text === undefined) {
      missing.add(key);
      return run;
    }
    const used = [...text.matchAll(/\{(\d+)\}/g)].map((m) => +m[1]).sort();
    if (used.join() !== holes.map((_, n) => n).join()) throw Error(`Values differ in "${key}": "${text}"`);
    const [, before, after] = run.match(/^(\s*)[^]*?(\s*)$/);
    return before + text.replace(/\{(\d+)\}/g, (_, n) => `\u0001${holes[n]}\u0001`) + after;
  });
}
export const translateHtml = (source, english, missing) => swap(source, english, missing);
export function translate(source, english, missing) {
  const walk = (node, found = []) => {
    if (Array.isArray(node)) node.forEach((x) => walk(x, found));
    else if (node && typeof node.type === "string") {
      if (node.type === "StringLiteral" || node.type === "TemplateLiteral" || node.type === "DirectiveLiteral") found.push(node);
      else for (const key in node) if (!/^(loc|extra|comments|tokens|errors)$/.test(key) && typeof node[key] === "object") walk(node[key], found);
    }
    return found;
  };
  const print = (start, end, nodes) => {
    let out = "", at = start;
    for (const node of nodes.sort((a, b) => a.start - b.start)) {
      if (node.start < at) continue; // a shorthand property lists its value twice
      out += source.slice(at, node.start) + literal(node);
      at = node.end;
    }
    return out + source.slice(at, end);
  };
  const literal = (node) => {
    if (node.type !== "TemplateLiteral") {
      if (!thai.test(node.value)) return source.slice(node.start, node.end);
      return JSON.stringify(swap(node.value, english, missing));
    }
    const raw = node.quasis.map((q, i) => (i ? `\u0001${i - 1}\u0001` : "") + q.value.raw).join("");
    return "`" + swap(raw, english, missing).replace(hole, (_, n) => {
      const inner = node.expressions[n];
      return "${" + print(inner.start, inner.end, walk(inner)) + "}";
    }) + "`";
  };
  const ast = parsers.babel.parse(source, {});
  return print(0, source.length, walk(ast.program)).replaceAll('"th-TH"', '"en-GB"');
}

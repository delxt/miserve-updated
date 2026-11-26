// Parses a phpMyAdmin/MariaDB SQL dump into rows per table.
// Handles 'strings' with backslash escapes, numbers, NULL and 0xHEX blobs.
import { readFileSync } from "node:fs";

function unescape(s) {
  return s.replace(/\\(.)/g, (_, c) =>
    ({ n: "\n", r: "\r", t: "\t", 0: "\0", Z: "\x1a", b: "\b" })[c] ?? c,
  );
}

/** Parses "(...), (...);" starting at i. Returns { rows, end }. */
function parseTuples(src, i) {
  const rows = [];
  let row = null;
  for (;;) {
    const ch = src[i];
    if (ch === "(" && row === null) {
      row = [];
      i++;
    } else if (ch === ")" && row !== null) {
      rows.push(row);
      row = null;
      i++;
    } else if (ch === ";" && row === null) {
      return { rows, end: i + 1 };
    } else if (ch === "," || ch === " " || ch === "\n" || ch === "\r" || ch === "\t") {
      i++;
    } else if (ch === "'") {
      let j = i + 1;
      let raw = "";
      for (;;) {
        const c = src[j];
        if (c === "\\") {
          raw += src.slice(j, j + 2);
          j += 2;
        } else if (c === "'" && src[j + 1] === "'") {
          raw += "'";
          j += 2;
        } else if (c === "'") break;
        else {
          raw += c;
          j++;
        }
      }
      row.push(unescape(raw));
      i = j + 1;
    } else {
      let j = i;
      while (src[j] !== "," && src[j] !== ")") j++;
      const tok = src.slice(i, j).trim();
      if (tok === "NULL") row.push(null);
      else if (/^0x[0-9a-f]*$/i.test(tok)) row.push(Buffer.from(tok.slice(2), "hex"));
      else row.push(Number(tok));
      i = j;
    }
  }
}

/** Returns { tableName: [ {col: value, ...}, ... ] } */
export function parseDump(path) {
  const src = readFileSync(path, "utf8");
  const out = {};
  const re = /INSERT INTO `([^`]+)` \(([^)]*)\) VALUES\s*/g;
  let m;
  while ((m = re.exec(src))) {
    const table = m[1];
    const cols = m[2].split(",").map((c) => c.trim().replace(/`/g, ""));
    const { rows, end } = parseTuples(src, re.lastIndex);
    re.lastIndex = end;
    out[table] ??= [];
    for (const r of rows) out[table].push(Object.fromEntries(cols.map((c, k) => [c, r[k]])));
  }
  return out;
}

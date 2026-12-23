// JSONL object filter.
//
// Reads the single <id>.in file from the input directory
// (MAKEFUN_INPUT_DIR, else /input) and writes every line that is a
// top-level JSON object to <id>.out in the output directory
// (MAKEFUN_OUTPUT_DIR, else /output).
//
// A line ends only at LF (0x0A). A CR is an ordinary byte of its line,
// so a CRLF-terminated object is written back with its CR, followed by
// one LF. A final line with no LF is still a line; a file ending in LF
// has no extra line after it, and an empty file has no lines at all.
//
// A line is kept iff the whole line parses, per RFC 8259, as a single
// JSON value whose top level is an object. Node's JSON.parse accepts
// exactly the RFC grammar (only space/tab/CR/LF as whitespace, strict
// numbers, no raw control characters in strings, only the named
// escapes, lone escaped surrogates allowed), so validity is delegated
// to it and only the top-level kind is checked here. Kept lines are
// written as their original bytes, never re-serialised, so key order,
// duplicate keys, escapes, number forms and surrounding whitespace
// all survive unchanged.
//
// The output file is always written, even when nothing passes.

// CommonJS on purpose: with no package.json beside it, an import-style
// main.ts makes Node reparse the file as an ES module (with a warning),
// while require() loads directly.
const { readdirSync, readFileSync, writeFileSync, mkdirSync } = require("node:fs");
const { join } = require("node:path");

const LF = 0x0a;
const LF_BUFFER = Buffer.from([LF]);

// Cheap pre-check on the raw bytes: after any JSON whitespace (space,
// tab, CR -- LF cannot occur inside a line, it is the delimiter), a
// top-level object must start with '{'. Anything else -- arrays,
// strings, numbers, literals, blank lines, or a non-whitespace byte
// such as a no-break space -- can be dropped without decoding the line
// or paying for a parse that could only fail or yield a non-object.
// This matters on the largest inputs, where many lines are short
// non-objects, and on a line of a million spaces.
function couldBeObject(line) {
  for (let i = 0; i < line.length; i++) {
    const byte = line[i];
    if (byte === 0x20 || byte === 0x09 || byte === 0x0d) continue;
    return byte === 0x7b; // '{'
  }
  return false; // empty or whitespace-only line
}

function isObjectLine(line) {
  if (!couldBeObject(line)) return false;
  let value;
  try {
    value = JSON.parse(line.toString("utf8"));
  } catch {
    return false; // malformed JSON, trailing junk, bad escape, ...
  }
  // The '{' pre-check already implies an object when the parse
  // succeeds; state the full test anyway so the rule reads plainly.
  // (typeof null is "object" and arrays are objects too.)
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function main() {
  const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

  const inputName = readdirSync(inputDir)
    .filter((name) => name.endsWith(".in"))
    .sort()[0];
  const id = inputName.slice(0, -".in".length);

  const data = readFileSync(join(inputDir, inputName));

  const kept = [];
  let keptBytes = 0;
  let start = 0;
  while (start < data.length) {
    let end = data.indexOf(LF, start);
    if (end === -1) end = data.length; // last line, no LF
    const line = data.subarray(start, end);
    if (isObjectLine(line)) {
      kept.push(line, LF_BUFFER);
      keptBytes += line.length + 1;
    }
    start = end + 1;
  }

  mkdirSync(outputDir, { recursive: true });
  writeFileSync(join(outputDir, id + ".out"), Buffer.concat(kept, keptBytes));
}

main();

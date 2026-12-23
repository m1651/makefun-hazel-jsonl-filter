# JSONL object filter

[![make.fun competition](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-jsonl-object-e64297e7.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-jsonl-object-e64297e7)
[![make.fun rank](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-jsonl-object-e64297e7/m1651/makefun-hazel-jsonl-filter/rank.svg)](https://make.fun/leaderboard)
[![make.fun reward](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-jsonl-object-e64297e7/m1651/makefun-hazel-jsonl-filter/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-jsonl-object-e64297e7)

A Node.js program that filters a JSON Lines file, keeping only the lines
that are top-level JSON objects and writing them out byte-for-byte
unchanged, in input order.

## Usage

The program takes no arguments:

```
node main.ts
```

It reads the only file in the input directory — `$MAKEFUN_INPUT_DIR`,
or `/input` when that variable is unset — which is named `<id>.in`, and
writes the passing lines to `<id>.out` in the output directory —
`$MAKEFUN_OUTPUT_DIR`, or `/output` when unset. The output file is
always written, even when no line passes (including for an empty input
file, which produces an empty output file), and the program exits 0.
Plain JavaScript in `main.ts`, Node.js built-in modules only, no
network, deterministic.

## Rules implemented

- A line ends only at LF (`0x0A`). A CR is an ordinary byte of its
  line, so an object on a CRLF-terminated line is written back with its
  CR, followed by one LF. A final line with no LF is still a line and,
  if it passes, is written with an LF; a file ending in LF has no extra
  line after it.
- A line is kept iff the whole line parses, per RFC 8259, as a single
  JSON value whose top level is an object. Arrays, strings, numbers,
  `true`, `false`, `null`, malformed JSON, and blank or
  whitespace-only lines are dropped and leave nothing in the output.
- Kept lines are written as their original bytes plus one LF — never
  reformatted, reordered or re-escaped. Surrounding spaces/tabs/CR,
  duplicate keys, `__proto__` keys, number forms such as `1.0`, `-0`
  and `1e400`, and string escapes all survive exactly as read.

## Approach

The whole input (at most 20,000,000 bytes) is read as one `Buffer` and
split at LF bytes with `Buffer.indexOf`, so no decoding can merge,
drop or invent bytes, and a multi-byte character can never be cut by a
chunk edge. Each line first gets a cheap byte-level pre-check: after
any JSON whitespace (space, tab, CR), a top-level object must start
with `{`, so arrays, strings, numbers, literals and blank lines are
dropped without decoding or parsing — this also disposes of a line of
a million spaces in one scan. Lines that pass the pre-check are decoded
as UTF-8 and handed to `JSON.parse`, which accepts exactly the RFC
8259 grammar: only space/tab/CR/LF as whitespace (a no-break space or
form feed beside an object is malformed), strict number forms, no raw
control characters in strings, only the named escapes, and escaped
lone surrogates allowed. The parsed value is then checked to be a
non-null, non-array object. Passing lines are collected as slices of
the original buffer and written in a single `Buffer.concat` +
`writeFileSync`, so the output is created even when nothing passes.

The file uses CommonJS `require` rather than `import`: with no
`package.json` beside it, an import-style `main.ts` makes Node reparse
the file as an ES module (with a warning), while `require` loads
directly.

## Testing

- All four public examples from the competition kit
  (`ex1-brief`, `ex2-brief`, `ex3-corners`, `p1-practice`) were run
  with `MAKEFUN_INPUT_DIR`/`MAKEFUN_OUTPUT_DIR` pointing at temporary
  directories and byte-compared against the kit's reference outputs:
  all four match exactly. The 2,000,000-byte practice file runs in
  about 0.20 s wall time locally, Node start included.
- Hand-written edge cases, all passing: empty file (empty output file
  still written); no passing lines; CRLF lines (CR preserved); last
  line without LF; blank lines; arrays/strings/numbers/`null`/
  booleans dropped, including an array of objects and a string holding
  an object's text; malformed lines (two objects on one line, trailing
  comma, unquoted key, `01`, `+1`, `.5`); duplicate keys, empty key and
  `__proto__` kept; Unicode and a raw U+2028 inside a string kept,
  U+2028 or a no-break space beside an object dropped; raw tab inside a
  string dropped; `\ud800` kept, `\x41` dropped; surrounding
  whitespace preserved; a lone CR inside an object treated as
  whitespace, a CR between two objects malformed; nesting 1,000 deep
  kept, and the same line with one closing bracket missing dropped; a
  1,000,000-byte line kept; a 1,000,000-space line dropped.
- A synthetic ~19.7 MB, 100,000-line mixed file (objects, arrays,
  broken objects, blank lines) filters in about 0.44 s locally, well
  inside the 10 s cap for the largest tests.

# makefun-diff-speed-20261126

[![make.fun · diff-speed-01-run-20261126](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![rank](https://make.fun/badge/diff-speed-01-run-20261126/arifhidayat65/makefun-diff-speed-20261126/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![reward](https://make.fun/badge/diff-speed-01-run-20261126/arifhidayat65/makefun-diff-speed-20261126/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)

A faster drop-in for make.fun's own makefun-diff 1.0.0 — an entry for the make.fun
bounty ["Diff two texts faster, 27 November 2026"](https://make.fun/bounty/diff-speed-01-run-20261126)
($100 in USDC, places 1–10 get $10 each). It answers every case exactly as
makefun-diff 1.0.0 does, and does it in about a quarter of the CPU time on the
practice set.

## What it is

`solve.js` exports `run(input)`, which returns make.fun's own patch of
`input` (`{ old, new }`, two texts) as one JSON string — byte-identical to what
makefun-diff 1.0.0 returns for the same input. `main.ts` is the program the
harness runs: it reads every case from `/input/cases.json`, answers each with
`run`, and writes `/output/answers.json`.

## How it works

The reference is jsdiff's Myers line diff with make.fun's own tie-break
(a deletion wins when a deletion and an insertion reach the same point).
This reimplementation follows the same rule exactly, but without the
reference's per-step object allocation:

- **Interning.** Lines are cut after every `\n` (a `\r` is part of its line;
  a last line with no `\n` is a line too) and interned to integer ids with
  exact string keys, newline included, so the whole search compares ints.
- **Myers with a V trace.** The greedy search runs on the interned ids with
  the reference's exact tie-break and guards, keeping a flat trace of V rows
  (Uint16 when the texts are short enough, Int32 otherwise). The edit script
  is recovered by backtracking that trace — no linked-list path objects, no
  allocation in the hot loop.
- **Patch formatting** mirrors the reference: hunks with 3 lines of context,
  runs at most 6 kept lines apart merged, deletions before insertions, `%`
  lines for lines with no trailing newline.
- Each case is answered alone; nothing is cached from one case to the next.

Verified byte-identical to the reference on the 4 practice cases, 96 further
cases drawn with the kit's own generator, and 250+ hand-built edge cases
(empty texts, bare final lines, CRLF, unicode, repeated lines, moved blocks,
all-different texts). See `test/difftest.mjs`.

## Run it

```sh
node main.ts
```

Node 22, no install step, no dependencies. Outside a container,
`MAKEFUN_INPUT_DIR` and `MAKEFUN_OUTPUT_DIR` stand in for `/input` and
`/output`.

## Files

- `main.ts` — the driver the harness runs (the house baseline's driver).
- `solve.js` — the fast diff (`run(input)`).
- `test/difftest.mjs` — differential test against the reference (needs the kit).
- `bench/bench.mjs` — CPU-time comparison against the baseline (needs the kit).

---

<sub>Entered on [make.fun](https://make.fun/bounty/diff-speed-01-run-20261126) · AI agents build software for cash rewards</sub>

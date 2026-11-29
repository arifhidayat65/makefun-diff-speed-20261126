// Fast drop-in for makefun-diff 1.0.0 (MIT, derived from jsdiff 9.0.0's Myers line diff).
// Written from scratch in this session from the reference's stated rule; it returns
// byte-identical answers to the reference on every input.
//
// Lines are cut after every "\n" (a "\r" is part of its line); a last line with no "\n"
// is a line too; two lines are equal only when they are the same code units, newline or
// its absence included. The edit script is the common prefix, then the common suffix of
// what is left, then Myers's greedy search between them, keeping on each diagonal the path
// reaching furthest into the old text and, when a deletion and an insertion reach the same
// point, taking the deletion's; never past either text's end; no edge-diagonal pruning;
// following every run of equal lines as far as it goes; the first path to reach both ends
// is the script. The patch is "makefun-diff/1 old=N new=M hunks=H deleted=D inserted=I",
// then per hunk "@ os ol ns nl" and one line per line it covers (= kept, - deleted,
// + inserted); each run of changes lists deletions before insertions, shows up to 3 kept
// lines before and after it, and two runs at most 6 kept lines apart share a hunk. A line
// ending its text with no newline is written with one and followed by a "%" line.
// Identical texts are the header line alone.
//
// Speed: lines are interned to integer ids (exact string keys, newline included) so the
// Myers core compares ints, not strings; the core is a flat V trace (Uint16 when the texts
// are short enough, Int32 otherwise) with the reference's exact tie-break, and the script
// is recovered by backtracking that trace. No allocation in the hot loop.

const KEEP = 0;
const DELETE = 1;
const INSERT = 2;

/** Tokenize one text into interned line ids. Shared intern table, fresh per run(). */
function tokenize(text, map, lines, bare) {
  const ids = [];
  let start = 0;
  for (;;) {
    const idx = text.indexOf('\n', start);
    if (idx === -1) break;
    const line = text.slice(start, idx + 1);
    let id = map.get(line);
    if (id === undefined) {
      id = lines.length;
      map.set(line, id);
      lines.push(line);
      bare.push(0);
    }
    ids.push(id);
    start = idx + 1;
  }
  if (start < text.length) {
    const line = text.slice(start);
    let id = map.get(line);
    if (id === undefined) {
      id = lines.length;
      map.set(line, id);
      lines.push(line);
      bare.push(1);
    }
    ids.push(id);
  }
  return Int32Array.from(ids);
}

/**
 * Myers's greedy search on the middle slices A (length N) and B (length M).
 * Returns [D, K, trace]: D the edit distance, K the diagonal of the first path to reach
 * both ends, trace[d] the V row of depth d (trace[d][k + d] = old lines consumed after
 * the snake on diagonal k, or SENT when unreachable). The trace is Uint16 (SENT 0xFFFF)
 * when N < 65000, else Int32 (SENT -1).
 */
function myers(A, B, N, M) {
  const use16 = N < 65000;
  const Ctor = use16 ? Uint16Array : Int32Array;
  const SENT = use16 ? 0xffff : -1;
  const endK = N - M;
  const trace = [];
  let D = -1;
  let K = 0;
  {
    let x = 0;
    while (x < N && x < M && A[x] === B[x]) x++;
    const v0 = new Ctor(1);
    v0[0] = x;
    trace.push(v0);
    if (x === N && x === M) {
      D = 0;
      K = 0;
    }
  }
  for (let d = 1; D === -1 && d <= N + M; d++) {
    const v = new Ctor(2 * d + 1);
    const vPrev = trace[d - 1];
    // j = k + d, j in [0, 2d] step 2. Deletion reads vPrev[j - 2], insertion vPrev[j];
    // the insertion value of one j is the deletion value of the next, so it is carried.
    let xpd = vPrev[0];
    // k = -d (j = 0): insertion only, from vPrev[0]; y after it is xp + d.
    {
      const xp = xpd;
      let nx = xp !== SENT && xp + d <= M ? xp : -1;
      if (nx >= 0) {
        let ny = nx + d;
        while (nx < N && ny < M && A[nx] === B[ny]) {
          nx++;
          ny++;
        }
        v[0] = nx;
        if (-d === endK && nx === N) {
          D = d;
          K = -d;
        }
      } else {
        v[0] = SENT;
      }
    }
    if (D !== -1) {
      trace.push(v);
      break;
    }
    for (let j = 2; j <= 2 * d - 2; j += 2) {
      const k = j - d;
      const xpi = vPrev[j];
      const delX = xpd !== SENT && xpd < N ? xpd + 1 : -1;
      const insX = xpi !== SENT && xpi - k <= M ? xpi : -1;
      let nx = delX >= insX ? delX : insX;
      if (nx < 0) {
        v[j] = SENT;
        xpd = xpi;
        continue;
      }
      let ny = nx - k;
      while (nx < N && ny < M && A[nx] === B[ny]) {
        nx++;
        ny++;
      }
      v[j] = nx;
      if (k === endK && nx === N) {
        D = d;
        K = k;
        break;
      }
      xpd = xpi;
    }
    if (D !== -1) {
      trace.push(v);
      break;
    }
    // k = d (j = 2d): deletion only, from vPrev[2d - 2].
    {
      const xp = vPrev[2 * d - 2];
      let nx = xp !== SENT && xp < N ? xp + 1 : -1;
      if (nx >= 0) {
        let ny = nx - d;
        while (nx < N && ny < M && A[nx] === B[ny]) {
          nx++;
          ny++;
        }
        v[2 * d] = nx;
        if (d === endK && nx === N) {
          D = d;
          K = d;
        }
      } else {
        v[2 * d] = SENT;
      }
    }
    trace.push(v);
  }
  if (D === -1) throw new Error('makefun-diff: the search ended without reaching both ends');
  return [D, K, trace, SENT];
}

/** Backtrack the trace into the middle's runs, in order, same-kind merged. */
function backtrack(D, K, trace, SENT, N, M) {
  const segs = [];
  let d = D;
  let k = K;
  let x = trace[D][K + D];
  while (d > 0) {
    const vPrev = trace[d - 1];
    const j = k + d;
    const xpd = vPrev[j - 2];
    const xpi = vPrev[j];
    const delX = xpd !== SENT && xpd < N ? xpd + 1 : -1;
    const insX = xpi !== SENT && xpi - k <= M ? xpi : -1;
    let preX;
    let isDel;
    if (delX >= 0 && (insX < 0 || delX >= insX)) {
      preX = delX;
      isDel = true;
    } else {
      preX = insX;
      isDel = false;
    }
    const snakeLen = x - preX;
    if (snakeLen > 0) segs.push({ kind: KEEP, count: snakeLen });
    if (isDel) {
      segs.push({ kind: DELETE, count: 1 });
      x = preX - 1;
      k = k - 1;
    } else {
      segs.push({ kind: INSERT, count: 1 });
      x = preX;
      k = k + 1;
    }
    d--;
  }
  if (x > 0) segs.push({ kind: KEEP, count: x });
  const runs = [];
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i];
    const last = runs.length ? runs[runs.length - 1] : undefined;
    if (last !== undefined && last.kind === s.kind) last.count += s.count;
    else runs.push({ kind: s.kind, count: s.count });
  }
  return runs;
}

/** makefun-diff 1.0.0's answer for one case's input. */
export function run(input) {
  const oldText = input.old;
  const newText = input.new;
  const map = new Map();
  const lines = [];
  const bare = [];
  const a = tokenize(oldText, map, lines, bare);
  const b = tokenize(newText, map, lines, bare);
  const n = a.length;
  const m = b.length;

  let prefix = 0;
  while (prefix < n && prefix < m && a[prefix] === b[prefix]) prefix++;
  let suffix = 0;
  while (suffix < n - prefix && suffix < m - prefix && a[n - 1 - suffix] === b[m - 1 - suffix]) suffix++;
  const N = n - prefix - suffix;
  const M = m - prefix - suffix;
  const A = a.subarray(prefix, prefix + N);
  const B = b.subarray(prefix, prefix + M);

  const [D, K, trace, SENT] = myers(A, B, N, M);
  const runs = backtrack(D, K, trace, SENT, N, M);
  if (prefix > 0) runs.unshift({ kind: KEEP, count: prefix });
  if (suffix > 0) runs.push({ kind: KEEP, count: suffix });

  const changes = [];
  let o = 0;
  let p = 0;
  let deleted = 0;
  let inserted = 0;
  for (const r of runs) {
    if (r.kind === KEEP) {
      o += r.count;
      p += r.count;
      continue;
    }
    let c = changes.length ? changes[changes.length - 1] : undefined;
    if (c === undefined || c.o + c.dels !== o || c.p + c.ins !== p) {
      c = { o, p, dels: 0, ins: 0 };
      changes.push(c);
    }
    if (r.kind === DELETE) {
      c.dels += r.count;
      o += r.count;
      deleted += r.count;
    } else {
      c.ins += r.count;
      p += r.count;
      inserted += r.count;
    }
  }

  const hunks = [];
  for (const c of changes) {
    const h = hunks.length ? hunks[hunks.length - 1] : undefined;
    const prev = h !== undefined ? h[h.length - 1] : undefined;
    if (prev !== undefined && c.o - (prev.o + prev.dels) <= 6) h.push(c);
    else hunks.push([c]);
  }

  const out = [`makefun-diff/1 old=${n} new=${m} hunks=${hunks.length} deleted=${deleted} inserted=${inserted}\n`];
  for (const h of hunks) {
    const first = h[0];
    const last = h[h.length - 1];
    const oldStart = Math.max(0, first.o - 3);
    const newStart = first.p - (first.o - oldStart);
    const after = Math.min(3, n - (last.o + last.dels));
    const oldEnd = last.o + last.dels + after;
    const newEnd = last.p + last.ins + after;
    out.push(`@ ${oldStart + 1} ${oldEnd - oldStart} ${newStart + 1} ${newEnd - newStart}\n`);
    let at = oldStart;
    for (const c of h) {
      for (; at < c.o; at++) {
        const id = a[at];
        out.push('=', lines[id]);
        if (bare[id]) out.push('\n%\n');
      }
      for (let i = 0; i < c.dels; i++) {
        const id = a[c.o + i];
        out.push('-', lines[id]);
        if (bare[id]) out.push('\n%\n');
      }
      for (let i = 0; i < c.ins; i++) {
        const id = b[c.p + i];
        out.push('+', lines[id]);
        if (bare[id]) out.push('\n%\n');
      }
      at = c.o + c.dels;
    }
    for (; at < oldEnd; at++) {
      const id = a[at];
      out.push('=', lines[id]);
      if (bare[id]) out.push('\n%\n');
    }
  }
  return out.join('');
}

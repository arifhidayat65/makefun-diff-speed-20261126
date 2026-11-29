// Self-contained smoke test: solve.js must return the exact makefun-diff output
// for these cases (expected strings were produced by makefun-diff 1.0.0).
import { run } from '../solve.js';

const cases = [
  { old: '', new: '', expect: 'makefun-diff/1 old=0 new=0 hunks=0 deleted=0 inserted=0\n' },
  { old: 'a\nb\nc\n', new: 'a\nX\nc\n', expect:
    'makefun-diff/1 old=3 new=3 hunks=1 deleted=1 inserted=1\n@ 1 3 1 3\n=a\n-b\n+X\n=c\n' },
  { old: 'a\nb\n', new: 'a\nb', expect:
    'makefun-diff/1 old=2 new=2 hunks=1 deleted=1 inserted=1\n@ 1 2 1 2\n=a\n-b\n+b\n%\n' },
  { old: 'a\nb\nc\n', new: 'x\ny\nz\n', expect:
    'makefun-diff/1 old=3 new=3 hunks=1 deleted=3 inserted=3\n@ 1 3 1 3\n-a\n-b\n-c\n+x\n+y\n+z\n' },
  { old: 'one\ntwo\nthree\n', new: 'one\ntwo\nthree\nfour\n', expect:
    'makefun-diff/1 old=3 new=4 hunks=1 deleted=0 inserted=1\n@ 1 3 1 4\n=one\n=two\n=three\n+four\n' },
  { old: 'a\r\nb\r\nc\r\n', new: 'a\r\nX\r\nc\r\n', expect:
    'makefun-diff/1 old=3 new=3 hunks=1 deleted=1 inserted=1\n@ 1 3 1 3\n=a\r\n-b\r\n+X\r\n=c\r\n' },
  { old: 'x', new: 'x\n', expect:
    'makefun-diff/1 old=1 new=1 hunks=1 deleted=1 inserted=1\n@ 1 1 1 1\n-x\n%\n+x\n' },
  { old: 'a\nb\nc\nd\n', new: 'd\nc\nb\na\n', expect:
    'makefun-diff/1 old=4 new=4 hunks=1 deleted=3 inserted=3\n@ 1 4 1 4\n+d\n+c\n+b\n=a\n-b\n-c\n-d\n' },
];

let pass = 0;
for (const c of cases) {
  const got = run({ old: c.old, new: c.new });
  if (got === c.expect) pass++;
  else console.log('FAIL', JSON.stringify(c.old), 'got:', JSON.stringify(got));
}
console.log(`${pass}/${cases.length} smoke cases pass`);
if (pass !== cases.length) process.exit(1);

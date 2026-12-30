// The quarterly results strip's figures (web/results.js). Run: node tests/results.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

vm.runInThisContext(readFileSync(new URL('../web/results.js', import.meta.url), 'utf8'));
const { quarterName, quarters } = globalThis.IBSResults;
assert.deepEqual(['2026-09-30', '2026-03-31', '2025-12-31', '2026-06-30'].map(quarterName), ['Q2 FY27', 'Q4 FY26', 'Q3 FY26', 'Q1 FY27']);
// Krishana Phoschem: a 1:5 split between the filings of the March and June 2026 quarters
const q = (d, f, eps, sales, opm, c = 0) => ({ d, f, c, eps, sales, opm });
const rows = [q('2026-09-30', '2026-11-14T17:51', 2.52, 702.54, 18.1), q('2026-06-30', '2026-07-13T12:35', 1.52, 532.31, 16.7),
  q('2025-09-30', '2025-10-13T21:55', 5.36, 607.86, 12.0), q('2025-06-30', '2025-07-17T11:53', -1, 395.54, 16.6)];
const out = quarters(rows, [['2026-07-03', 0.2]]);
assert.deepEqual(out.map((r) => [r.q, r.eps]), [['Q1 FY26', -0.2], ['Q2 FY26', 1.07], ['Q1 FY27', 1.52], ['Q2 FY27', 2.52]]);
assert.deepEqual(out[3].epsCh, { yoy: 135.1, qoq: 65.8 });
assert.equal(out[3].salesCh.yoy, 15.6);
assert.deepEqual(out[3].opmCh, { yoy: 6.1, qoq: 1.4 });
assert.equal(out[2].epsCh.yoy, null);                     // a loss a year earlier
assert.equal(out[2].epsCh.qoq, null);                     // the quarter before is missing
assert.equal(quarters([q('2026-09-30', 'x', 2, 2, 2, 1), q('2025-09-30', 'x', 1, 1, 1, 0)], [])[1].salesCh.yoy, null);   // another basis
assert.equal(quarters(rows, [], 2).length, 2);
assert.deepEqual(quarters([], []), []);
// against a published table of the same quarters
const file = [q('2026-03-31', '2026-04-09T09:35', 13.44, 755.49, 11.8), q('2025-03-31', '2025-05-06T20:52', 5.31, 472.88, 11.9)];
const k = quarters(file, [['2026-07-03', 0.2]]).find((r) => r.q === 'Q4 FY26');
assert.deepEqual([k.eps, Math.round(k.epsCh.yoy), Math.round(k.sales), Math.round(k.salesCh.yoy), k.opm], [2.69, 153, 755, 60, 11.8]);
const p = quarters([{ ...q('2026-09-30', 'x', 2, 2, 2), pat: 30, da: 54.6 }, { ...q('2025-09-30', 'x', 1, 1, 1), pat: 20, da: 50 }, { ...q('2026-06-30', 'x', 1, 1, 1), pat: -5 }], []);
assert.deepEqual([p[2].pat, p[2].patCh, p[2].da, p[2].daCh], [30, { yoy: 50, qoq: null }, 54.6, { yoy: 4.6, qoq: null }]);
assert.deepEqual([p[1].pat, p[1].da], [-5, null]);
console.log('PASS results');

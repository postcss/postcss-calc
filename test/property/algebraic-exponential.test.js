// Algebraic-invariant tests for the stepped-value (round, mod, rem) and
// sign-related (abs, sign) functions. Each test asserts a math law that
// must hold for every input (within the law's domain), independent of
// specific values. Random-gen tests check "does it look right"; these
// check "does it obey the laws math says it must" — different bug class.
//
// Inputs come from small integer / dim leaves. Edge cases (Infinity, NaN,
// zero divisors) are filtered out per-law because most laws require finite
// non-degenerate values.
import { describe, test } from 'node:test';
import * as fc from 'fast-check';
import { call, num } from '../../src/lib/node.js';
import { numeric } from '../helpers/numeric.js';
import { NUM_RUNS, outAst as out } from '../helpers/laws.js';

// --- pow / sqrt / log / exp / hypot laws (§10.5) ----------------------
test('law: pow(x, 1) ≡ x for finite x', async () => {
  await fc.assert(
    fc.property(fc.integer({ min: -1000, max: 1000 }), (v) => {
      const lhs = out(call('pow', [num(v), num(1)]));
      const rhs = out(num(v));
      return lhs === rhs;
    }),
    { numRuns: NUM_RUNS }
  );
});

describe('exponential function laws', () => {
  test('law: pow(x, 0) ≡ 1 for finite x', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: -1000, max: 1000 }), (v) => {
        return out(call('pow', [num(v), num(0)])) === 'calc(1)';
      }),
      { numRuns: NUM_RUNS }
    );
  });

  test('law: sqrt(pow(x, 2)) ≡ abs(x) for finite x', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: -100, max: 100 }), (v) => {
        const lhs = numeric(out(call('sqrt', [call('pow', [num(v), num(2)])])));
        const rhs = Math.abs(v);
        return Math.abs(lhs - rhs) < 1e-9;
      }),
      { numRuns: NUM_RUNS }
    );
  });

  test('law: log(exp(x)) ≡ x for finite x within precision', async () => {
    await fc.assert(
      fc.property(fc.float({ min: -50, max: 50, noNaN: true }), (v) => {
        const lhs = numeric(out(call('log', [call('exp', [num(v)])])));
        return Math.abs(v) < 1e-12 || Math.abs(lhs - v) < 1e-6;
      }),
      { numRuns: NUM_RUNS }
    );
  });

  test('law: exp(log(x)) ≡ x for finite x > 0 within precision', async () => {
    await fc.assert(
      fc.property(
        fc.float({
          min: Math.fround(1e-3),
          max: Math.fround(1e6),
          noNaN: true,
        }),
        (v) => {
          const lhs = numeric(out(call('exp', [call('log', [num(v)])])));
          return Math.abs((lhs - v) / v) < 1e-6;
        }
      ),
      { numRuns: NUM_RUNS }
    );
  });

  test('law: hypot(x) ≡ abs(x) for finite x', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: -1000, max: 1000 }), (v) => {
        const lhs = out(call('hypot', [num(v)]));
        const rhs = out(call('abs', [num(v)]));
        return lhs === rhs;
      }),
      { numRuns: NUM_RUNS }
    );
  });

  test('law: hypot(3, 4) ≡ 5 (sentinel)', () => {
    if (out(call('hypot', [num(3), num(4)])) !== 'calc(5)') {
      throw new Error('expected 5');
    }
  });
});

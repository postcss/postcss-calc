import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { tokenize } from '@csstools/css-tokenizer';
import { parse } from '../../src/lib/parser.js';
import { parseSource, parseSexpr as ast } from '../helpers/parse-source.js';

test('parser: `pi` folds to Math.PI', () => {
  assert.equal(ast('pi'), String(Math.PI));
});
test('parser: `e` folds to Math.E', () => {
  assert.equal(ast('e'), String(Math.E));
});
test('parser: `infinity` folds to Infinity', () => {
  assert.equal(ast('infinity'), 'Infinity');
});
test('parser: calc-keywords are case-insensitive except NaN', () => {
  assert.equal(ast('PI'), String(Math.PI));
  assert.equal(ast('Infinity'), 'Infinity');
});
test('parser: lowercase `nan` is NOT the keyword (case-sensitive)', () => {
  // Spec: `NaN` is the only case-sensitive calc keyword. `nan` as
  // lowercase is just an opaque identifier.
  assert.equal(ast('nan'), 'nan');
});
// --- Strict whitespace around +/- ----------------------------------------
test('parser: `1px + 2px` is valid', () => {
  assert.doesNotThrow(() => parseSource('1px + 2px'));
});
test('parser: a signed token after whitespace still fails at its position', () => {
  assert.throws(() => parseSource('1 +2'), {
    message: '"+" must be surrounded by whitespace at position 2',
  });
});
test('parser: a unary plus after multiplication has the canonical AST', () => {
  assert.deepEqual(parseSource('1 * +2'), {
    type: 'Num',
    value: 2,
  });
});
// §10.1: `+` and `-` must be surrounded by whitespace. All three asymmetric
// cases (no/before-only/after-only) must throw the same way.
for (const input of ['1px+2px', '1px +2px', '1px+ 2px']) {
  test(`parser: \`${input}\` throws (asymmetric whitespace around +)`, () => {
    assert.throws(() => parseSource(input), /must be surrounded by whitespace/);
  });
}
test('parser: asymmetric additive whitespace reports the operator position', () => {
  for (const [input, position] of [
    ['1px+2px', 3],
    ['1px +2px', 4],
    ['1px+ 2px', 3],
  ]) {
    assert.throws(() => parseSource(input), {
      message: `"+" must be surrounded by whitespace at position ${position}`,
    });
  }
});
test('parser: * / do not require whitespace (spec allows both)', () => {
  const productTokens = tokenize({ css: '1px*2' });
  assert.doesNotThrow(() => parse(productTokens, 0, productTokens.length));
  const quotientTokens = tokenize({ css: '1px/2' });
  assert.doesNotThrow(() => parse(quotientTokens, 0, quotientTokens.length));
});
test('parser: tab / newline satisfy the §10.1 whitespace rule', () => {
  assert.equal(ast('1\t+\n2'), '(+ 1 2)');
  assert.equal(ast('1\n-\t2'), '(+ 1 -2)');
});
test('parser: comments do not satisfy the §10.1 whitespace rule', () => {
  assert.throws(
    () => ast('1px/* gap */+/* gap */2px'),
    /must be surrounded by whitespace/
  );
  assert.equal(ast('/* gap */1px + 2px'), '(+ 1px 2px)');
});
test('parser: whitespace beside a comment satisfies the §10.1 whitespace rule', () => {
  assert.equal(ast('10px/*a*/ - 20px'), '(+ 10px -20px)');
});
test('parser: whitespace separated from an operand by a comment still counts', () => {
  assert.equal(ast('1 /* before */ + /* after */ 2'), '(+ 1 2)');
  assert.equal(ast('1 /* before */ - /* after */ 2'), '(+ 1 -2)');
});

describe('Error positions', () => {
  test('parser: trailing operator throws (whitespace-before-EOF fails)', () => {
    // `1 +` has space before `+` but nothing after — EOF has ws=false, so
    // the strict-whitespace check fires before the unexpected-token path.
    assert.throws(
      () => parseSource('1 +'),
      /must be surrounded by whitespace|Unexpected token/
    );
  });
  test('parser: unclosed paren expects )', () => {
    assert.throws(() => parseSource('(1 + 2'), /Expected/);
  });
  test('parser: stacked operators throw', () => {
    assert.throws(() => parseSource('1 * * 2'), /Unexpected token/);
  });
});

// --- expect() failures (unclosed groups) -----------------------------------
test('parser: unclosed paren throws with expected-token message', () => {
  assert.throws(() => parseSource('(1 + 2'), /Expected \)/);
});

test('parser: unclosed call throws with expected-token message', () => {
  assert.throws(() => parseSource('min(1, 2'), /Expected \)/);
});

test('parser: unclosed var throws with unclosed message and position', () => {
  const tokens = tokenize({ css: 'var(--foo' });
  assert.throws(
    () => parse(tokens, 0, tokens.length),
    /Unclosed var\( at position 4/
  );
});

describe('Trailing tokens', () => {
  // --- Trailing tokens ------------------------------------------------------
  test('parse: rejects input with trailing tokens after a complete expression', () => {
    assert.throws(() => parseSource('1 2'), /Unexpected token/);
  });
  test('parse: empty input throws', () => {
    assert.throws(() => parseSource(''), /Unexpected token/);
  });

  test('parser: punctuation helper methods match and expect punctuation tokens', () => {
    assert.equal(ast('1 + 2 + 3 + 4'), '(+ 1 2 3 4)');
    assert.equal(ast('2 * 3 * 4 * 5'), '(* 2 3 4 5)');
    assert.equal(ast('min(1, 2, 3)'), '(min 1 2 3)');
  });

  test('parser: var() and opaque calls resume outer parsing after block skipping', () => {
    assert.equal(
      ast('calc(var(--x, 1px) + 2px)'),
      '(calc (+ OpaqueCall(var [--x ", 1px"]) 2px))'
    );
    assert.equal(
      ast('calc(var(--x, 1px) - 2px)'),
      '(calc (+ OpaqueCall(var [--x ", 1px"]) -2px))'
    );
    assert.equal(
      ast('calc(unknown(1px + 2px) + 3px)'),
      '(calc (+ OpaqueCall(unknown ["1px + 2px"]) 3px))'
    );
    assert.equal(
      ast('calc(unknown(1px + 2px) - 3px)'),
      '(calc (+ OpaqueCall(unknown ["1px + 2px"]) -3px))'
    );
  });

  test('parser: skipped blocks do not hide trailing tokens', () => {
    const varTokens = tokenize({ css: 'var(--x) 1px' });
    assert.throws(
      () => parse(varTokens, 0, varTokens.length),
      /Unexpected token/
    );
    const unknownTokens = tokenize({ css: 'unknown(1px + 2px) 3px' });
    assert.throws(
      () => parse(unknownTokens, 0, unknownTokens.length),
      /Unexpected token/
    );
  });
});

test('parse: plain nesting past the limit throws the nesting-limit error', () => {
  // `calc(` plus 1023 parentheses is 1024 openers, the most that are allowed.
  const accepted = tokenize({
    css: `calc(${'('.repeat(1023)}1px${')'.repeat(1023)})`,
  });
  assert.doesNotThrow(() => parse(accepted, 0, accepted.length));
  const rejected = tokenize({
    css: `calc(${'('.repeat(1024)}1px${')'.repeat(1024)})`,
  });
  assert.throws(() => parse(rejected, 0, rejected.length), {
    message: 'Calculation nesting exceeds the limit of 1024',
  });
});

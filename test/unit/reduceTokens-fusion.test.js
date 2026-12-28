// A replacement must not merge with the token beside it or with a printed
// neighbour: the edited list has to read back as the tokens it holds.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { tokenize } from '@csstools/css-tokenizer';
import reduceCalc from 'postcss-calc/reduce';
import reduceTokens from 'postcss-calc/reduce-tokens';
import { applyReplacements, raw } from '../helpers/reduce-list.js';

const unwrap = { unwrapSingleValue: true };

const retokenized = (tokens) =>
  tokenize({ css: raw(tokens) }).map((token) => [token[0], token[1]]);

const cases = [
  [
    'an escape after a printed dimension',
    'calc(var(--x, calc(1px)\\62) + 1px)',
  ],
  ['a percent sign after a printed number', 'calc(var(--x, calc(1)%) + 1px)'],
  ['an identifier after the replaced function', 'foo(calc(1px + 1px)b)'],
  ['an identifier after a negative zero', 'foo(calc(-0)x)'],
  ['a percent sign after the replaced function', 'foo(calc(1px + 1px)%)'],
  ['an escape after the replaced function', 'foo(calc(1px + 1px)\\62)'],
  ['a plus sign before the replaced function', '+calc(50%)'],
  ['an escape with a touching neighbour', String.raw`foo(calc(1\70)b)`],
  [
    'an escape ended by a space, with a touching neighbour',
    String.raw`foo(calc(1\70 )b)`,
  ],
  ['an escape with existing whitespace after it', String.raw`calc(1\70) b`],
  ['an escape before an operator', String.raw`calc(var(--a) + 1\70)`],
];

describe('reduceTokens: the edited list reads back as its own tokens', () => {
  for (const [name, value] of cases) {
    test(name, () => {
      const tokens = tokenize({ css: value });
      const edited = applyReplacements(tokens, reduceTokens(tokens, unwrap));
      assert.deepEqual(
        edited.filter((t) => t[0] !== 'EOF-token').map((t) => [t[0], t[1]]),
        retokenized(edited).filter((t) => t[0] !== 'EOF-token')
      );
    });
  }
});

describe('reduceCalc: unwrapped results keep their neighbours apart', () => {
  test('the number before an escape is not read as a unit', () => {
    assert.equal(
      reduceCalc('calc(var(--x, calc(1px)\\62) + 1px)', unwrap),
      'calc(1px + var(--x, 1px \\62))'
    );
  });

  test('a number before a percent sign is not read as a percentage', () => {
    assert.equal(
      reduceCalc('calc(var(--x, calc(1)%) + 1px)', unwrap),
      'calc(1px + var(--x, 1 %))'
    );
  });

  test('a dimension before an identifier is not read as a longer unit', () => {
    assert.equal(reduceCalc('foo(calc(1px + 1px)b)', unwrap), 'foo(2px b)');
  });

  test('a zero before an identifier is not read as a dimension', () => {
    assert.equal(reduceCalc('foo(calc(-0)x)', unwrap), 'foo(0 x)');
  });

  test('a replacement after an identifier keeps its own spacing', () => {
    assert.equal(reduceCalc('foo(a calc(1px + 1px))', unwrap), 'foo(a 2px)');
  });

  test('a number after a plus sign keeps calc()', () => {
    assert.equal(reduceCalc('+calc(25% + 25%)', unwrap), '+calc(50%)');
  });
});

describe('reduceTokens: separators at the replacement boundary', () => {
  test('a space follows the replacement when the next token would fuse', () => {
    const tokens = tokenize({ css: 'foo(calc(1px + 1px)b)' });
    const [replacement] = reduceTokens(tokens, unwrap);
    assert.deepEqual(
      replacement.tokens.map((token) => token[1]),
      ['2px', ' ']
    );
  });

  test('a space precedes the replacement when the previous token would fuse', () => {
    // A caller can join tokens that were never adjacent in the source text.
    const tokens = [
      ...tokenize({ css: 'a' }).slice(0, 1),
      ...tokenize({ css: 'calc(1px + 1px)' }),
    ];
    const [replacement] = reduceTokens(tokens, unwrap);
    assert.deepEqual(
      replacement.tokens.map((token) => token[1]),
      [' ', '2px']
    );
  });

  test('no separator is added when the neighbours cannot fuse', () => {
    const tokens = tokenize({ css: 'foo(calc(1px + 1px), a)' });
    const [replacement] = reduceTokens(tokens, unwrap);
    assert.deepEqual(
      replacement.tokens.map((token) => token[1]),
      ['2px']
    );
  });
});

const reducedParts = (parts, opts) => {
  const tokens = parts.flatMap((css) => tokenize({ css }).slice(0, -1));
  return raw(applyReplacements(tokens, reduceTokens(tokens, opts)));
};

const reducedAfterSign = (sign, fn, opts) =>
  reducedParts(['size ', sign, fn], opts);

// A caller can put a sign token directly before a function. A sum needs a space
// on both sides of its sign, so the edited list must not gain one.
describe('reduceTokens: a sign token before a function', () => {
  for (const opts of [{}, unwrap]) {
    test(`after "-" the function stays, ${JSON.stringify(opts)}`, () => {
      assert.equal(
        reducedAfterSign('-', 'calc(2px * 2)', opts),
        'size -calc(2px * 2)'
      );
    });

    test(`after "+" the result keeps calc(), ${JSON.stringify(opts)}`, () => {
      assert.equal(
        reducedAfterSign('+', 'calc(2px * 2)', opts),
        'size +calc(4px)'
      );
    });

    for (const [name, before, fn, after, expected] of [
      [
        'calc() in a var() fallback',
        'calc(1px + 1px + var(--y,1px ',
        'calc(1px + 1px)',
        '))',
        'calc(2px + var(--y,1px -calc(1px + 1px)))',
      ],
      [
        'max() in a var() fallback',
        'calc(1px + 1px + var(--y,1px ',
        'max(1px,var(--z))',
        '))',
        'calc(2px + var(--y,1px -max(1px,var(--z))))',
      ],
      [
        'calc() in an unknown function',
        'calc(1px + 1px + foo(1px ',
        'calc(1px + 1px)',
        '))',
        'calc(2px + foo(1px -calc(1px + 1px)))',
      ],
      [
        'only the calc() that follows the sign',
        'calc(1px + 1px + var(--y,1px ',
        'calc(1px + 1px)',
        ' calc(2px + 2px)))',
        opts.unwrapSingleValue
          ? 'calc(2px + var(--y,1px -calc(1px + 1px) 4px))'
          : 'calc(2px + var(--y,1px -calc(1px + 1px) calc(4px)))',
      ],
    ]) {
      test(`after "-" inside a calculation, ${name} stays, ${JSON.stringify(opts)}`, () => {
        assert.equal(reducedParts([before, '-', fn, after], opts), expected);
      });
    }
  }
});

// Concatenated `tokenize` results put an EOF token inside the list. It marks
// the end of a tokenized string and is not CSS, so a replacement never carries
// one, and it does not hide the real neighbour from the separator check.
const join = (...parts) => parts.flatMap((css) => tokenize({ css }));
const isEOF = (token) => token[0] === 'EOF-token';

describe('reduceTokens: EOF tokens inside the list', () => {
  test('an opaque range that spans an EOF token does not copy it', () => {
    const tokens = join('max(var(--a, 1px', ' x), calc(1px + 1px))');
    const replacements = reduceTokens(tokens, unwrap);
    assert.equal(replacements.length, 1);
    assert.ok(!replacements[0].tokens.some(isEOF));
    assert.equal(
      raw(applyReplacements(tokens, replacements)),
      reduceCalc('max(var(--a, 1px x), calc(1px + 1px))', unwrap)
    );
  });

  test('an EOF token after the replacement does not hide a fusing neighbour', () => {
    const tokens = join('foo(calc(1px + 1px)', 'b)');
    const [replacement] = reduceTokens(tokens, unwrap);
    assert.deepEqual(
      replacement.tokens.map((token) => token[1]),
      ['2px', ' ']
    );
  });

  test('an EOF token before the replacement does not hide a fusing neighbour', () => {
    const tokens = join('a', 'calc(1px + 1px)');
    const [replacement] = reduceTokens(tokens, unwrap);
    assert.deepEqual(
      replacement.tokens.map((token) => token[1]),
      [' ', '2px']
    );
  });
});

// CSS treats one whitespace character after a hex escape as part of the escape.
// A replacement that ends in an escape therefore needs two spaces before a token
// it would merge with: one to end the escape and one to separate the tokens.
describe('reduceCalc: a hex escape keeps its neighbour apart', () => {
  const escapeCases = [
    [
      'a touching neighbour after an escape',
      String.raw`foo(calc(1\70)b)`,
      String.raw`foo(1\70  b)`,
      unwrap,
    ],
    [
      'an escape already ended by a space',
      String.raw`foo(calc(1\70 )b)`,
      String.raw`foo(1\70  b)`,
      unwrap,
    ],
    [
      'existing whitespace after an escape',
      String.raw`calc(1\70) b`,
      String.raw`1\70  b`,
      unwrap,
    ],
    [
      'an escape before an operator, with default options',
      String.raw`calc(var(--a) + 1\70)`,
      String.raw`calc(1\70  + var(--a))`,
      {},
    ],
    [
      'a six-digit escape',
      String.raw`foo(calc(1\000070)b)`,
      String.raw`foo(1\000070  b)`,
      unwrap,
    ],
    [
      'an escaped backslash before digits is not a hex escape',
      String.raw`foo(calc(1p\\70)b)`,
      String.raw`foo(1p\\70 b)`,
      unwrap,
    ],
  ];
  for (const [name, value, expected, options] of escapeCases) {
    test(name, () => {
      const errors = [];
      const reduce = (css) =>
        reduceCalc(css, { ...options, onParseError: (e) => errors.push(e) });
      assert.equal(reduce(value), expected);
      assert.equal(reduce(expected), expected);
      assert.deepEqual(errors, []);
    });
  }
});

describe('reduceTokens: a replacement after an escape in a joined list', () => {
  test('the escape gets a space of its own, and the replacement two spaces', () => {
    // `\70` is the identifier `p`. The first space only ends the escape, so a
    // second one is needed to keep `2px` a separate token.
    const tokens = join(String.raw`\70`, 'calc(1px + 1px)');
    const [replacement] = reduceTokens(tokens, unwrap);
    assert.deepEqual(
      replacement.tokens.map((token) => token[1]),
      ['  ', '2px']
    );
  });
});

describe('reduceTokens: a joined list gets one separator per fusing side', () => {
  test('a digit before the replacement is separated from it', () => {
    const tokens = join('7', 'calc(1px + 1px)');
    const [replacement] = reduceTokens(tokens, unwrap);
    assert.deepEqual(
      replacement.tokens.map((token) => token[1]),
      [' ', '2px']
    );
  });

  test('a hyphen before the replacement is separated from it', () => {
    const tokens = join('x-', 'calc(1px + 1px)');
    const [replacement] = reduceTokens(tokens, unwrap);
    assert.deepEqual(
      replacement.tokens.map((token) => token[1]),
      [' ', '2px']
    );
  });

  test('a separator on each side when both neighbours would fuse', () => {
    const tokens = join('7', 'calc(1px + 1px)', 'b');
    const [replacement] = reduceTokens(tokens, unwrap);
    assert.deepEqual(
      replacement.tokens.map((token) => token[1]),
      [' ', '2px', ' ']
    );
  });
});

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import postcss from 'postcss';
import reduceCalc from '../../src/reduce.js';
import plugin from '../../src/index.js';

const policies = [
  { name: 'standard', options: {} },
  { name: 'unwrapped', options: { unwrapSingleValue: true } },
];

describe('v12 output policy', () => {
  test('uses standard calculation syntax by default', () => {
    assert.equal(reduceCalc('calc(3px / 2)'), 'calc(1.5px)');
    assert.equal(reduceCalc('calc(3 / 2)'), 'calc(1.5)');
    assert.equal(reduceCalc('min(1px, 2px)'), 'calc(1px)');
  });

  test('unwraps finite scalars when requested, except a non-integer number', () => {
    const expected = {
      standard: ['calc(2px)', 'calc(-2px)', 'calc(.5)', 'calc(-.3)'],
      unwrapped: ['2px', '-2px', 'calc(.5)', 'calc(-.3)'],
    };
    const inputs = [
      'calc(1px + 1px)',
      'calc(1px - 3px)',
      'calc(1 / 2)',
      'calc(-3 / 10)',
    ];
    for (const { name, options } of policies) {
      assert.deepEqual(
        inputs.map((input) => reduceCalc(input, options)),
        expected[name]
      );
    }
  });

  test('keeps edge scalar and unresolved results stable under both policies', () => {
    const expected = {
      standard: [
        'calc(0)',
        'calc(infinity)',
        'calc(infinity * 1px)',
        'calc(NaN)',
        'calc(50%)',
        'calc(1px + var(--x))',
        'SIN(var(--x))',
      ],
      unwrapped: [
        '0',
        'calc(infinity)',
        'calc(infinity * 1px)',
        'calc(NaN)',
        '50%',
        'calc(1px + var(--x))',
        'SIN(var(--x))',
      ],
    };
    const inputs = [
      'calc(-0)',
      'calc(infinity)',
      'calc(1px / 0)',
      'calc(NaN)',
      'calc(50%)',
      'calc(1px + var(--x))',
      'SIN(var(--x))',
    ];
    for (const { name, options } of policies) {
      assert.deepEqual(
        inputs.map((input) => reduceCalc(input, options)),
        expected[name]
      );
    }
  });

  test('keeps the published negative option as an unwrap alias', () => {
    assert.equal(
      reduceCalc('calc(1px + 1px)', { unwrapSingleNegativeNumber: true }),
      '2px'
    );
    assert.equal(
      reduceCalc('calc(1 / 2)', { unwrapSingleNegativeNumber: true }),
      'calc(.5)'
    );
  });

  test('threads unwrapping through opaque function contents', () => {
    const input = 'var(--x, calc(1px + 2px))';
    assert.equal(reduceCalc(input), 'var(--x, calc(3px))');
    assert.equal(
      reduceCalc(input, { unwrapSingleValue: true }),
      'var(--x, 3px)'
    );
  });

  test('preserves named-function spelling while unresolved', () => {
    const inputs = [
      'SIN(var(--x))',
      'SQRT(var(--x))',
      'POW(var(--x), 2)',
      'ROUND(var(--x), 1px)',
      'MIN(1px, var(--size))',
      'min(1px, var(--size))',
    ];
    for (const { options } of policies) {
      for (const input of inputs) {
        assert.equal(reduceCalc(input, options), input);
      }
    }
  });

  test('preserves invalid roots and emits one diagnostic', () => {
    const inputs = [
      'calc(1px + 1s)',
      'pow(1px, 2)',
      'sqrt(1px)',
      'log(1px)',
      'exp(1px)',
      'atan2(1px, 1s)',
      'hypot(1px, 1s)',
      'calc(1px * 2px * var(--x) * 3px)',
      'calc(1px / var(--x) / 1s)',
    ];
    for (const { options } of policies) {
      for (const input of inputs) {
        const errors = [];
        assert.equal(
          reduceCalc(input, {
            ...options,
            onParseError: (error, source) => errors.push([error.name, source]),
          }),
          input
        );
        assert.deepEqual(errors, [['Error', input]]);
      }
    }
  });

  test('accepts numeric trig inputs and strategy-form round()', () => {
    const inputs = ['sin(1)', 'cos(0)', 'tan(0)', 'round(up, 5px, 2px)'];
    for (const { options } of policies) {
      for (const input of inputs) {
        const errors = [];
        const output = reduceCalc(input, {
          ...options,
          onParseError: (error) => errors.push(error),
        });
        assert.notEqual(output, input);
        assert.deepEqual(errors, []);
      }
    }
  });

  test('keeps declaration range-sensitive results inside calc()', async () => {
    const result = await postcss(plugin()).process(
      'a{z-index:calc(1 / 2);width:calc(1px - 2px)}',
      { from: undefined }
    );
    assert.equal(result.css, 'a{z-index:calc(.5);width:calc(-1px)}');
  });

  test('allows declaration results to opt into bare values', async () => {
    const result = await postcss(plugin({ unwrapSingleValue: true })).process(
      'a{z-index:calc(4 / 2);width:calc(1px - 2px)}',
      { from: undefined }
    );
    assert.equal(result.css, 'a{z-index:2;width:-1px}');
  });

  // calc() rounds to the nearest integer where CSS takes only an <integer>,
  // but a bare non-integer makes the declaration invalid there.
  describe('unwrapSingleValue keeps calc() around a non-integer number', () => {
    for (const [input, expected] of [
      ['calc(5 / 2)', 'calc(2.5)'],
      ['max(2.5, 1)', 'calc(2.5)'],
      ['-webkit-calc(5 / 2)', '-webkit-calc(2.5)'],
      ['repeat(calc(5 / 2), 1fr)', 'repeat(calc(2.5), 1fr)'],
      ['var(--x, calc(5 / 2))', 'var(--x, calc(2.5))'],
      // An exponent makes a number a non-integer, whatever its value.
      ['calc(1e10 * 1e15)', 'calc(1e+25)'],
    ]) {
      test(`${input} becomes ${expected}`, () => {
        assert.equal(reduceCalc(input, { unwrapSingleValue: true }), expected);
      });
    }
  });

  test('selectors force bare output', async () => {
    const result = await postcss(plugin({ selectors: true })).process(
      'a:nth-child(calc(1 + 2)){x:calc(1px + 2px)}',
      {
        from: undefined,
      }
    );
    assert.equal(result.css, 'a:nth-child(3){x:calc(3px)}');
  });

  test('preserves vendor calc spelling when a wrapper remains', () => {
    assert.equal(reduceCalc('-webkit-calc(1px + 2px)'), '-webkit-calc(3px)');
    assert.equal(
      reduceCalc('-moz-calc(1px + var(--x))'),
      '-moz-calc(1px + var(--x))'
    );
  });

  test('matches function closers through nested simple blocks', () => {
    const errors = [];
    assert.equal(
      reduceCalc('calc(var(--x, [)] ) + 1px)', {
        onParseError: (error) => errors.push(error),
      }),
      'calc(1px + var(--x, [)] ))'
    );
    assert.deepEqual(errors, []);
  });

  test('bounds nesting and reports the nesting limit', () => {
    for (const count of [1024, 1025]) {
      const input = 'calc('.repeat(count) + '1' + ')'.repeat(count);
      const errors = [];
      const output = reduceCalc(input, {
        onParseError: (error) => errors.push(error),
      });
      if (count === 1024) {
        assert.notEqual(output, input);
        assert.equal(errors.length, 0);
      } else {
        assert.equal(output, input);
        assert.equal(errors.length, 1);
        assert.match(
          errors[0].message,
          /Calculation nesting exceeds the limit of 1024/
        );
      }
    }
  });

  test('ignores deep nesting when math functions only appear inside url()', async () => {
    const input = 'url(calc(1+2)) ' + '('.repeat(2000) + ')'.repeat(2000);
    const errors = [];
    assert.equal(
      reduceCalc(input, { onParseError: (error) => errors.push(error) }),
      input
    );
    const declaration = 'a{x:' + input + '}';
    const result = await postcss(
      plugin({ onParseError: (error) => errors.push(error) })
    ).process(declaration, { from: undefined });
    assert.equal(result.css, declaration);
    assert.deepEqual(errors, []);
  });

  test('applies the nesting limit through the plugin', async () => {
    const count = 1025;
    const input =
      'a{x:' + 'calc('.repeat(count) + '1' + ')'.repeat(count) + '}';
    const errors = [];
    const result = await postcss(
      plugin({ onParseError: (error) => errors.push(error) })
    ).process(input, { from: undefined });
    assert.equal(result.css, input);
    assert.equal(errors.length, 1);
    assert.match(
      errors[0].message,
      /Calculation nesting exceeds the limit of 1024/
    );
  });
});

describe('unwrapSingleValue keeps calc() where a number would need a space next to a sign', () => {
  // A sum needs whitespace on both sides of its sign, so these are invalid.
  // Writing `size + 4px` would make them valid.
  for (const [input, expected] of [
    ['calc-size(auto,size +calc(2px*2))', 'calc-size(auto,size +calc(4px))'],
    ['calc-size(auto,calc(2px*2)- size)', 'calc-size(auto,calc(4px)- size)'],
    ['calc-size(auto,calc(2*2)- size)', 'calc-size(auto,calc(4)- size)'],
    ['calc-size(auto,size +max(2px,3px))', 'calc-size(auto,size +calc(3px))'],
    [
      'calc(1px + 1px + var(--y,1px +calc(1px + 1px)))',
      'calc(2px + var(--y,1px +calc(2px)))',
    ],
    [
      'calc(1px + 1px + var(--y,calc(1px + 1px)- 1px))',
      'calc(2px + var(--y,calc(2px)- 1px))',
    ],
  ]) {
    test(input, () => {
      assert.equal(reduceCalc(input, { unwrapSingleValue: true }), expected);
    });
  }

  test('a sign with a space on both sides does not keep calc()', () => {
    assert.equal(
      reduceCalc('calc-size(auto,calc(1px * 2) - calc(2px * 2) + size)', {
        unwrapSingleValue: true,
      }),
      'calc-size(auto,2px - 4px + size)'
    );
  });
});

describe('unwrapSingleValue next to a sign, with comments or without a space', () => {
  for (const [input, expected] of [
    [
      'calc-size(auto, size +/**/calc(2px * 2))',
      'calc-size(auto, size +/**/4px)',
    ],
    [
      'calc-size(auto, calc(2px * 2)/**/- size)',
      'calc-size(auto, 4px/**/- size)',
    ],
    ['calc-size(auto, calc(2px * 2)+ size)', 'calc-size(auto, 4px+ size)'],
    ['calc-size(auto, calc(2px * 2)-size)', 'calc-size(auto, 4px -size)'],
    // Valid in `:nth-child()`, although the input is not.
    ['2n- calc(1 + 2)', '2n- 3'],
  ]) {
    test(input, () => {
      assert.equal(reduceCalc(input, { unwrapSingleValue: true }), expected);
    });
  }
});

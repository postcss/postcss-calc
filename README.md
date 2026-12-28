# PostCSS Calc [<img src="https://postcss.github.io/postcss/logo.svg" alt="PostCSS" width="90" height="90" align="right">][PostCSS]

[![NPM Version][npm-img]][npm-url]
[![Support Chat][git-img]][git-url]

[PostCSS Calc] is a [PostCSS] plugin that does the math in your CSS at build
time. It simplifies `calc()` and other math functions such as `min()`, `max()`,
`clamp()` and `round()`, and leaves anything only the browser can work out, such
as `var()` or `100% - 2rem`.

```css
/* Input */
.card {
  width: calc(100% / 4);
  padding: calc(1rem + 0.5rem);
  height: calc(100vh - (4rem + 2rem));
  margin-top: calc(2 * var(--gap));
}

/* Output */
.card {
  width: calc(25%);
  padding: calc(1.5rem);
  height: calc(100vh - 6rem);
  margin-top: calc(2 * var(--gap));
}
```

## Installation

```bash
npm install --save-dev postcss postcss-calc
```

## Usage

Add the plugin to your `postcss.config.mjs`:

```js
import calc from 'postcss-calc';

export default {
  plugins: [calc()],
};
```

Or call it from JavaScript:

```js
import postcss from 'postcss';
import calc from 'postcss-calc';

const result = await postcss([calc()]).process(css, { from: 'input.css' });
console.log(result.css);
```

## What to expect

**Why is there still a `calc()` around a single value?** Browsers treat
`calc(-5px)` and `-5px` differently. With `padding: calc(-5px)` the padding
becomes `0`, but `padding: -5px` is invalid and the browser ignores it. Keeping
`calc()` means your styles behave as you wrote them. To get bare values, use
[`unwrapSingleValue`](#unwrapsinglevalue).

**Why was my `calc()` not reduced?** Usually for one of these reasons:

- It mixes units that depend on the page, such as `calc(100% - 2rem)`, or uses
  `var()`.
- The result would have to be rounded. `calc(100% / 3)` stays as it is, because
  `33.33333%` is not quite a third. See [`precision`](#precision).
- It is not valid CSS. `+` and `-` need a space on both sides, so
  `calc(2px+3px)` is left alone and you get a warning.

**Why did the order change?** Plain values are written before variables, so
`calc(var(--gap) + 10px)` becomes `calc(10px + var(--gap))`. The result is the
same.

## Options

Pass options to the plugin:

```js
calc({ precision: 10, mediaQueries: true });
```

| Option                                            | Default | What it does                                  |
| ------------------------------------------------- | ------- | --------------------------------------------- |
| [`precision`](#precision)                         | `5`     | How precisely to write decimal numbers        |
| [`unwrapSingleValue`](#unwrapsinglevalue)         | `false` | Write `32px` instead of `calc(32px)`          |
| [`mediaQueries`](#mediaqueries)                   | `false` | Also reduce math in at-rules such as `@media` |
| [`selectors`](#selectors)                         | `false` | Also reduce math in selectors                 |
| [`warnWhenCannotResolve`](#warnwhencannotresolve) | `false` | Warn when the result is not a single value    |
| [`onParseError`](#onparseerror)                   | –       | Handle invalid expressions yourself           |

### `precision`

The number of decimals to keep. For values below 1, it is the number of
significant digits, so `.0123456px` becomes `.012346px`.

Divisions and unit conversions are only worked out when the result is exact at
this precision. Set it to `false` to turn off rounding and always work them out:

```css
/* Input */
width: calc(100% / 3);

/* Default */
width: calc(100% / 3);

/* precision: false */
width: calc(33.333333333333336%);
```

### `unwrapSingleValue`

Removes `calc()` when the result is a single value:

```css
/* Input */
width: calc(16px * 2);

/* Default */
width: calc(32px);

/* unwrapSingleValue: true */
width: 32px;
```

A unitless result that is not an integer keeps its `calc()`: `calc(5 / 2)`
becomes `calc(2.5)`. Where CSS expects an `<integer>`, such as in `z-index`,
browsers round the result of `calc()`, but a bare `2.5` is invalid.

A result that touches a sign also keeps its `calc()`. A sum needs a space on both
sides of `+` and `-`, so `size +calc(2px * 2)` is invalid. It becomes
`size +calc(4px)`, not `size + 4px`, which would be valid.

Be careful with results that are out of range for a property, such as a negative
`padding`. Browsers correct these inside `calc()`, but ignore them as bare values.

### `mediaQueries`

Reduces math in the conditions of at-rules such as `@media`:

```css
/* Input */
@media (min-width: calc(768px + 1px)) {
}

/* mediaQueries: true */
@media (min-width: calc(769px)) {
}
```

Add `unwrapSingleValue: true` to get `(min-width: 769px)`.

### `selectors`

Reduces math in selectors. Selectors cannot contain `calc()`, so single values
are written without it, as with [`unwrapSingleValue`](#unwrapsinglevalue):

```css
/* Input */
li:nth-child(calc(1 + 2)) {
}

/* selectors: true */
li:nth-child(3) {
}
```

A selector that contains `calc()` is invalid, so this turns invalid selectors
into valid ones on purpose. The rule that `postcss-calc` does not make invalid
CSS valid applies to values, not to selectors. A unitless non-integer result
still keeps its `calc()`.

### `warnWhenCannotResolve`

Adds a PostCSS warning for each value that cannot be reduced to a single value,
such as `calc(100% - var(--gap))`.

### `onParseError`

By default, an expression that cannot be parsed is left unchanged and reported
as a PostCSS warning. Pass a function to handle it yourself, for example to make
the build fail:

```js
calc({
  onParseError(error, input) {
    throw error;
  },
});
```

## Upgrading from version 10

Version 11 follows the [CSS Values 4][css-values-4] specification more closely,
so some output is different:

| Input                          | Output in version 11      | Why                                                              |
| ------------------------------ | ------------------------- | ---------------------------------------------------------------- |
| `calc(2px+3px)`                | unchanged, with a warning | `+` and `-` need spaces around them                              |
| `calc(var(--gap) + 10px)`      | `calc(10px + var(--gap))` | Plain values come first                                          |
| `calc(0.5 * (100vw - 10px))`   | `calc(50vw - 5px)`        | Multiplication is applied inside parentheses                     |
| `calc(43 + pi)`                | `calc(46.14159)`          | `pi` and `e` are replaced by their values                        |
| `calc(2px*var(--x))`           | `calc(2px * var(--x))`    | Operators are written with spaces                                |
| `calc(2PX * 1)`                | `calc(2px)`               | Units are written in lowercase                                   |
| `calc(500px/0)`                | `calc(infinity * 1px)`    | Dividing by zero is valid CSS, not an error                      |
| `calc(100px - (100px - 100%))` | `calc(0px + 100%)`        | The `0px` [keeps the type][wpt-calc-serialization] of the result |

## Use without PostCSS

`postcss-calc/reduce` reduces the math functions in a single CSS value and leaves
the rest of the text alone:

```js
import reduceCalc from 'postcss-calc/reduce';

reduceCalc('calc(1in + 10px)'); // 'calc(106px)'
reduceCalc('0 calc(2 * 4px)', { unwrapSingleValue: true }); // '0 8px'
```

It accepts `precision`, `unwrapSingleValue`, `warnWhenCannotResolve` and
`onParseError`, which work as in the plugin. It never prints warnings itself: to
see problems, pass `onParseError(error, input)`, or `onWarn(message)` together
with `warnWhenCannotResolve`.

`unwrapSingleNegativeNumber` still works as a deprecated alias for
`unwrapSingleValue`.

### Reduce a list of tokens (experimental)

This is for authors of CSS tools that already use `@csstools/css-tokenizer`. The
API may change in a minor release.

`postcss-calc/reduce-tokens` takes a list of tokens and returns the replacements
to make, without changing the list. Apply them from last to first:

```js
import { tokenize } from '@csstools/css-tokenizer';
import reduceTokens, {
  hasPotentialMathFunction,
} from 'postcss-calc/reduce-tokens';

const css = 'calc(1px + 2px) 3px';

// A quick check that avoids tokenizing values with no math functions.
if (hasPotentialMathFunction(css)) {
  const tokens = tokenize({ css });
  const replacements = reduceTokens(tokens);
  for (const { start, end, tokens: next } of replacements.toReversed()) {
    tokens.splice(start, end - start, ...next);
  }
  // tokens now spell 'calc(3px) 3px'
}
```

`reduceTokens(tokens, options, start, end)` takes the same options as
`reduceCalc`, and optionally the part of the list to reduce.

- You can edit the list before passing it. To change a token, replace it with one
  that `tokenize` produced, so that its text and parsed value agree.
- Splice the replacements into the same list you passed. Spaces are added where a
  replacement would otherwise merge with the token next to it: with
  `unwrapSingleValue`, `calc(1px)a` becomes `1px a`, not `1pxa`.
- A space next to `+` or `-` can make an invalid sum valid. A result that
  touches a sign keeps its `calc()`, and a function directly after a `-` token
  is not replaced.
- Positions in the replacement tokens count from the start of each replacement,
  not from the start of your CSS.
- End-of-file tokens are skipped, and never appear in a replacement.

[css-values-4]: https://www.w3.org/TR/css-values-4/
[wpt-calc-serialization]: https://github.com/web-platform-tests/wpt/blob/master/css/css-values/calc-serialization-002.html

## Related PostCSS plugins

To replace the value of CSS custom properties at build time, try [PostCSS Custom Properties].

## Contributing

Work on a branch, install dev-dependencies, respect coding style & run tests
before submitting a bug fix or a feature. See [CONTRIBUTING.md](CONTRIBUTING.md)
for the full guidelines. The project uses [pnpm](https://pnpm.io/).

```bash
git clone git@github.com:postcss/postcss-calc.git
cd postcss-calc
git checkout -b patch-1
pnpm install
pnpm test
pnpm lint
```

The normal test run uses a deterministic structural sample of the harvested
real-world corpus. Run the complete differential corpus before releases or
when changing parsing/simplification behavior:

```bash
pnpm test:corpus:full
```

Check performance changes with the benchmarks described in
[BENCHMARKS.md](BENCHMARKS.md), and read it before interpreting results.

## [Changelog](CHANGELOG.md)

## [License](LICENSE)

[git-img]: https://img.shields.io/badge/support-chat-blue.svg
[git-url]: https://gitter.im/postcss/postcss
[npm-img]: https://img.shields.io/npm/v/postcss-calc.svg
[npm-url]: https://www.npmjs.com/package/postcss-calc
[PostCSS]: https://github.com/postcss
[PostCSS Calc]: https://github.com/postcss/postcss-calc
[PostCSS Custom Properties]: https://github.com/postcss/postcss-custom-properties

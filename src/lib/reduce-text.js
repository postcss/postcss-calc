// Reduces a string of CSS. `reduceCalc` and the PostCSS plugin share this.
import { tokenize as cssTokenize } from '@csstools/css-tokenizer';
import { hasPotentialMathFunction } from './functions.js';
import { resolveOptions } from './options.js';
import { reduceTokenList } from './core.js';

/** @typedef {import('../reduce.js').ReduceCalcOptions} ReduceCalcOptions */
/** @typedef {import('../reduce.js').ReduceDiagnostics} ReduceDiagnostics */

/**
 * @param {string} value
 * @param {ReduceCalcOptions} [opts]
 * @param {boolean} [selector] Whether `value` is a selector. Selectors cannot
 * contain `calc()`, so an unwrapped result that touches a sign gets a space
 * instead of keeping `calc()`.
 * @return {string}
 */
function reduceText(value, opts, selector = false) {
  if (!hasPotentialMathFunction(value)) {
    return value;
  }

  const options = { ...resolveOptions(opts), selector };
  /** @type {ReduceDiagnostics} */
  const diagnostics = {
    onWarn: opts?.onWarn,
    onParseError: opts?.onParseError,
  };
  /** @type {import('@csstools/css-tokenizer').CSSToken[]} */
  let tokens;
  try {
    tokens = cssTokenize({ css: value });
  } catch (error) {
    diagnostics.onParseError?.(
      error instanceof Error ? error : new Error('Error', { cause: error }),
      value
    );
    return value;
  }

  // The tokens are fresh, so their offsets locate each range in `value`.
  let output = '';
  let lastIndex = 0;
  let changed = false;
  reduceTokenList(
    tokens,
    options,
    diagnostics,
    {
      record: false,
      emit: (start, end, printed) => {
        const text = printed.join();
        const from = tokens[start][2];
        const to = tokens[end - 1][3] + 1;
        if (to - from === text.length && value.startsWith(text, from)) return;
        output += value.slice(lastIndex, from) + text;
        lastIndex = to;
        changed = true;
      },
    },
    0,
    tokens.length,
    value
  );
  return changed ? output + value.slice(lastIndex) : value;
}

export { reduceText };

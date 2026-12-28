import { TokenType } from '@csstools/css-tokenizer';

/** @typedef {import('@csstools/css-tokenizer').CSSToken} CSSToken */

/**
 * Maps a token index in `[start, end)` to the offset in the joined raw text of
 * that range where the token starts, or the range's total length past its end.
 * Only diagnostics need offsets, and a fallback can report many of them, so the
 * table is built on the first call and each lookup after that is constant time.
 *
 * @param {CSSToken[]} tokens
 * @param {number} [start]
 * @param {number} [end]
 * @return {(index: number) => number}
 */
function offsetLookup(tokens, start = 0, end = tokens.length) {
  /** @type {Int32Array | undefined} */
  let starts;
  return (index) => {
    if (starts === undefined) {
      starts = new Int32Array(end - start + 1);
      let offset = 0;
      for (let i = start; i < end; i++) {
        starts[i - start] = offset;
        offset += tokens[i][1].length;
      }
      starts[end - start] = offset;
    }
    return starts[Math.min(index, end) - start];
  };
}

/**
 * @param {CSSToken[]} tokens
 * @param {number} start
 * @param {number} end
 * @return {string}
 */
function joinTokens(tokens, start, end) {
  let text = '';
  for (let i = start; i < end; i++) text += tokens[i][1];
  return text;
}

/**
 * Whether `token` is an end-of-file token. It marks the end of a tokenized
 * string, so one inside a list (for example from concatenated `tokenize`
 * results) is not part of the CSS and is skipped.
 *
 * @param {CSSToken | undefined} token
 * @return {boolean}
 */
function isEOF(token) {
  return token?.[0] === TokenType.EOF;
}

/**
 * The raw text of the first non-EOF token in `list[start, end)`.
 *
 * @param {CSSToken[]} list
 * @param {number} start
 * @param {number} end
 * @return {string | undefined}
 */
function firstTextOf(list, start, end) {
  for (let i = start; i < end; i++) {
    if (!isEOF(list[i])) return list[i][1];
  }
  return undefined;
}

/**
 * The raw text of the last non-EOF token in `list[0, end)`.
 *
 * @param {CSSToken[]} list
 * @param {number} end
 * @return {string | undefined}
 */
function lastTextBefore(list, end) {
  for (let i = end - 1; i >= 0; i--) {
    if (!isEOF(list[i])) return list[i][1];
  }
  return undefined;
}

export { firstTextOf, isEOF, joinTokens, lastTextBefore, offsetLookup };

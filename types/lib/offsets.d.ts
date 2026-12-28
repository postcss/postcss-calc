export type CSSToken = import('@csstools/css-tokenizer').CSSToken;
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
declare function offsetLookup(tokens: CSSToken[], start?: number, end?: number): (index: number) => number;
/**
 * @param {CSSToken[]} tokens
 * @param {number} start
 * @param {number} end
 * @return {string}
 */
declare function joinTokens(tokens: CSSToken[], start: number, end: number): string;
/**
 * Whether `token` is an end-of-file token. It marks the end of a tokenized
 * string, so one inside a list (for example from concatenated `tokenize`
 * results) is not part of the CSS and is skipped.
 *
 * @param {CSSToken | undefined} token
 * @return {boolean}
 */
declare function isEOF(token: CSSToken | undefined): boolean;
/**
 * The raw text of the first non-EOF token in `list[start, end)`.
 *
 * @param {CSSToken[]} list
 * @param {number} start
 * @param {number} end
 * @return {string | undefined}
 */
declare function firstTextOf(list: CSSToken[], start: number, end: number): string | undefined;
/**
 * The raw text of the last non-EOF token in `list[0, end)`.
 *
 * @param {CSSToken[]} list
 * @param {number} end
 * @return {string | undefined}
 */
declare function lastTextBefore(list: CSSToken[], end: number): string | undefined;
export { firstTextOf, isEOF, joinTokens, lastTextBefore, offsetLookup };

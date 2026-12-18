export type CSSToken = import('@csstools/css-tokenizer').CSSToken;
export type Spacing = {
    terminator: boolean;
    separator: boolean;
};
/**
 * The spaces needed between two tokens. An open hex escape absorbs the first
 * whitespace character after it, so it needs a terminator before any whitespace.
 *
 * @param {string | undefined} previous Raw text of the token before.
 * @param {string | undefined} next First character of the token after.
 * @return {Spacing}
 */
declare function spacingBetween(previous: string | undefined, next: string | undefined): Spacing;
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
 * The first character of the first non-EOF token in `list[start, end)`.
 *
 * @param {CSSToken[]} list
 * @param {number} start
 * @param {number} end
 * @return {string | undefined}
 */
declare function firstCharOf(list: CSSToken[], start: number, end: number): string | undefined;
/**
 * The raw text of the last non-EOF token in `list[0, end)`.
 *
 * @param {CSSToken[]} list
 * @param {number} end
 * @return {string | undefined}
 */
declare function lastTextBefore(list: CSSToken[], end: number): string | undefined;
export { firstCharOf, isEOF, lastTextBefore, spacingBetween };

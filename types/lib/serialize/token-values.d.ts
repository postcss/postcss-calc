import { TokenType } from '@csstools/css-tokenizer';
export type CSSToken = import('@csstools/css-tokenizer').CSSToken;
/** @typedef {import('@csstools/css-tokenizer').CSSToken} CSSToken */
/**
 * The value of a CSS identifier from its raw text: each escape is replaced by
 * the code point it names, so `c\61 lc` reads `calc`.
 *
 * @param {string} raw
 * @return {string}
 */
declare function decodeIdentifier(raw: string): string;
/**
 * The detail object of a numeric token, as the tokenizer makes it.
 *
 * @param {TokenType} type
 * @param {string} number The signed number text.
 * @param {string} unit
 * @return {object}
 */
declare function numericDetail(type: TokenType, number: string, unit: string): object;
/**
 * A shallow copy is enough: the tokenizer's values contain no nested objects.
 *
 * @param {unknown} detail
 * @return {unknown}
 */
declare function copyDetail(detail: unknown): unknown;
export { copyDetail, decodeIdentifier, numericDetail };

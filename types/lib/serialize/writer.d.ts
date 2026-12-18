import { TokenType } from '@csstools/css-tokenizer';
export type CSSToken = import('@csstools/css-tokenizer').CSSToken;
/** The output for one math function. Token offsets are relative to `text`. */
declare class Writer {
    /** @type {string} */
    text: string;
    /** @type {CSSToken[] | undefined} */
    tokens: CSSToken[] | undefined;
    /** Raw text of the last token written, or of the token before the output. @type {string | undefined} */
    previous: string | undefined;
    /** @type {boolean} */
    started: boolean;
    /** Whether to prefix the next token with `-`. @type {boolean} */
    minusPending: boolean;
    /**
     * @param {string | undefined} before Raw text of the source token before the output.
     * @param {boolean} record Whether to build `tokens` as well as `text`.
     */
    constructor(before: string | undefined, record: boolean);
    /**
     * Add a token without checking whether it needs a space before it.
     *
     * @param {TokenType} type
     * @param {string} raw
     * @param {object | null | undefined} detail
     * @return {void}
     */
    append(type: TokenType, raw: string, detail: object | null | undefined): void;
    /**
     * @return {string}
     */
    join(): string;
    /**
     * End the last token's hex escape. CSS treats the space as part of the escape,
     * so it belongs to that token.
     *
     * @return {void}
     */
    terminate(): void;
    /**
     * Add the whitespace needed before a token that starts with `next`. While the
     * output is empty, the previous token is in the source and cannot be changed,
     * so a space that ends its escape goes into a whitespace token.
     *
     * @param {string | undefined} next
     * @return {void}
     */
    space(next: string | undefined): void;
    /**
     * Add a token, with a space before it if needed.
     *
     * @param {TokenType} type
     * @param {string} raw
     * @param {object | null | undefined} detail
     * @return {void}
     */
    token(type: TokenType, raw: string, detail: object | null | undefined): void;
    /**
     * @return {string}
     */
    takeMinus(): string;
    /**
     * Write a pending `-` on its own, when the next token cannot be prefixed.
     *
     * @return {void}
     */
    flushMinus(): void;
    /** @return {void} */
    open(): void;
    /** @return {void} */
    close(): void;
    /** @return {void} */
    comma(): void;
    /**
     * @param {'+' | '-' | '*' | '/'} operator
     * @return {void}
     */
    op(operator: '+' | '-' | '*' | '/'): void;
    /** @return {void} */
    minus(): void;
    /** @param {string} name @return {void} */
    fn(name: string): void;
    /** @param {string} raw @return {void} */
    ident(raw: string): void;
    /** @param {string} text @return {void} */
    number(text: string): void;
    /**
     * @param {string} text
     * @param {string} unit
     * @return {void}
     */
    dimension(text: string, unit: string): void;
    /**
     * @param {TokenType} type
     * @param {string} text
     * @param {string} unit
     * @return {void}
     */
    numeric(type: TokenType, text: string, unit: string): void;
    /**
     * Copy source tokens that are not parsed, such as `var()`.
     *
     * @param {CSSToken[]} list
     * @param {number} start
     * @param {number} end
     * @return {void}
     */
    source(list: CSSToken[], start: number, end: number): void;
}
export { Writer };

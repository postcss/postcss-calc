// Collects the serializer's output as text and, on request, as tokens, so the
// text does not have to be tokenized again.
import { TokenType } from '@csstools/css-tokenizer';

import { firstTextOf, isEOF } from '../offsets.js';
import { spacingBetween } from './fuse.js';
import { copyDetail, decodeIdentifier, numericDetail } from './token-values.js';

/** @typedef {import('@csstools/css-tokenizer').CSSToken} CSSToken */

/**
 * Written between tokens, and after a hex escape to end it. A space rather than
 * the empty comment CSS Syntax 3 §9 allows, because tools that strip comments
 * (such as minifiers run after this plugin) would fuse the tokens again.
 */
const SEPARATOR = ' ';

/** The output for one math function. Token offsets are relative to `text`. */
class Writer {
  /** @type {string} */
  text = '';
  /** @type {CSSToken[] | undefined} */
  tokens;
  /** Raw text of the last token written, or of the token before the output. @type {string | undefined} */
  previous;
  /** @type {boolean} */
  started = false;
  /** Whether to prefix the next token with `-`. @type {boolean} */
  minusPending = false;

  /**
   * @param {string | undefined} before Raw text of the source token before the output.
   * @param {boolean} record Whether to build `tokens` as well as `text`.
   */
  constructor(before, record) {
    this.previous = before;
    this.tokens = record ? [] : undefined;
  }

  /**
   * Add a token without checking whether it needs a space before it.
   *
   * @param {TokenType} type
   * @param {string} raw
   * @param {object | null | undefined} detail
   * @return {void}
   */
  append(type, raw, detail) {
    if (this.tokens !== undefined) {
      const start = this.text.length;
      this.tokens.push(
        /** @type {CSSToken} */ (
          /** @type {unknown} */ ([
            type,
            raw,
            start,
            start + raw.length - 1,
            detail,
          ])
        )
      );
    }
    this.text += raw;
    this.previous = raw;
    this.started = true;
  }

  /**
   * @return {string}
   */
  join() {
    return this.text;
  }

  /**
   * End the last token's hex escape. CSS treats the space as part of the escape,
   * so it belongs to that token.
   *
   * @return {void}
   */
  terminate() {
    this.text += SEPARATOR;
    this.previous = `${this.previous}${SEPARATOR}`;
    const last = this.tokens?.at(-1);
    if (last !== undefined) {
      last[1] = `${last[1]}${SEPARATOR}`;
      last[3] += SEPARATOR.length;
    }
  }

  /**
   * Add the whitespace needed before a token that starts with `next`. While the
   * output is empty, the previous token is in the source and cannot be changed,
   * so a space that ends its escape goes into a whitespace token.
   *
   * @param {string | undefined} next
   * @return {void}
   */
  space(next) {
    const { terminator, separator } = spacingBetween(this.previous, next);
    let whitespace = separator ? SEPARATOR : '';
    if (terminator) {
      if (this.started) this.terminate();
      else whitespace = SEPARATOR + whitespace;
    }
    if (whitespace !== '')
      this.append(TokenType.Whitespace, whitespace, undefined);
  }

  /**
   * Add a token, with a space before it if needed.
   *
   * @param {TokenType} type
   * @param {string} raw
   * @param {object | null | undefined} detail
   * @return {void}
   */
  token(type, raw, detail) {
    this.space(raw[0]);
    this.append(type, raw, detail);
  }

  /**
   * @return {string}
   */
  takeMinus() {
    const prefix = this.minusPending ? '-' : '';
    this.minusPending = false;
    return prefix;
  }

  /**
   * Write a pending `-` on its own, when the next token cannot be prefixed.
   *
   * @return {void}
   */
  flushMinus() {
    if (this.minusPending) {
      this.minusPending = false;
      this.token(
        TokenType.Delim,
        '-',
        this.tokens === undefined ? undefined : { value: '-' }
      );
    }
  }

  /** @return {void} */
  open() {
    this.flushMinus();
    this.append(TokenType.OpenParen, '(', undefined);
  }

  /** @return {void} */
  close() {
    this.flushMinus();
    this.append(TokenType.CloseParen, ')', undefined);
  }

  /** @return {void} */
  comma() {
    this.flushMinus();
    this.append(TokenType.Comma, ',', undefined);
    this.append(TokenType.Whitespace, SEPARATOR, undefined);
  }

  /**
   * @param {'+' | '-' | '*' | '/'} operator
   * @return {void}
   */
  op(operator) {
    this.flushMinus();
    this.space(SEPARATOR);
    this.append(TokenType.Whitespace, SEPARATOR, undefined);
    this.append(
      TokenType.Delim,
      operator,
      this.tokens === undefined ? undefined : { value: operator }
    );
    this.append(TokenType.Whitespace, SEPARATOR, undefined);
  }

  /** @return {void} */
  minus() {
    this.minusPending = true;
  }

  /** @param {string} name @return {void} */
  fn(name) {
    const raw = `${this.takeMinus()}${name}(`;
    this.token(
      TokenType.Function,
      raw,
      this.tokens === undefined
        ? undefined
        : { value: decodeIdentifier(raw.slice(0, -1)) }
    );
  }

  /** @param {string} raw @return {void} */
  ident(raw) {
    const text = `${this.takeMinus()}${raw}`;
    this.token(
      TokenType.Ident,
      text,
      this.tokens === undefined ? undefined : { value: decodeIdentifier(text) }
    );
  }

  /** @param {string} text @return {void} */
  number(text) {
    this.numeric(TokenType.Number, text, '');
  }

  /**
   * @param {string} text
   * @param {string} unit
   * @return {void}
   */
  dimension(text, unit) {
    this.numeric(
      unit === '%' ? TokenType.Percentage : TokenType.Dimension,
      text,
      unit
    );
  }

  /**
   * @param {TokenType} type
   * @param {string} text
   * @param {string} unit
   * @return {void}
   */
  numeric(type, text, unit) {
    const number = `${this.takeMinus()}${text}`;
    this.token(
      type,
      `${number}${unit}`,
      this.tokens === undefined ? undefined : numericDetail(type, number, unit)
    );
  }

  /**
   * Copy source tokens that are not parsed, such as `var()`.
   *
   * @param {CSSToken[]} list
   * @param {number} start
   * @param {number} end
   * @return {void}
   */
  source(list, start, end) {
    this.flushMinus();
    const first = firstTextOf(list, start, end);
    if (first !== undefined) this.space(first[0]);
    for (let i = start; i < end; i++) {
      const token = list[i];
      if (!isEOF(token)) {
        this.append(
          token[0],
          token[1],
          this.tokens === undefined
            ? undefined
            : /** @type {object | null} */ (copyDetail(token[4]))
        );
      }
    }
  }
}

export { Writer };

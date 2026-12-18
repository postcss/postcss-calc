// Builds the parsed value (`token[4]`) of the tokens that `Writer` creates or
// copies.
import { TokenType } from '@csstools/css-tokenizer';

/** @typedef {import('@csstools/css-tokenizer').CSSToken} CSSToken */

/**
 * The value of a CSS identifier from its raw text: each escape is replaced by
 * the code point it names, so `c\61 lc` reads `calc`.
 *
 * @param {string} raw
 * @return {string}
 */
function decodeIdentifier(raw) {
  if (!raw.includes('\\')) return raw;
  let value = '';
  let i = 0;
  while (i < raw.length) {
    const char = raw[i];
    if (char !== '\\') {
      value += char;
      i++;
      continue;
    }
    // A backslash at the end of the input is a parse error that reads U+FFFD.
    if (i + 1 === raw.length) {
      value += '\ufffd';
      break;
    }
    const hex = /^[0-9a-fA-F]{1,6}/.exec(raw.slice(i + 1, i + 7));
    if (hex === null) {
      value += raw[i + 1];
      i += 2;
      continue;
    }
    const codePoint = Number.parseInt(hex[0], 16);
    const valid =
      codePoint !== 0 &&
      codePoint <= 0x10ffff &&
      (codePoint < 0xd800 || codePoint > 0xdfff);
    value += String.fromCodePoint(valid ? codePoint : 0xfffd);
    i += 1 + hex[0].length;
    // One whitespace after a hex escape belongs to it; CRLF counts as one.
    if (raw.startsWith('\r\n', i)) i += 2;
    else if (/[ \t\n\f\r]/.test(raw[i] ?? '')) i++;
  }
  return value;
}

/**
 * The detail object of a numeric token, as the tokenizer makes it.
 *
 * @param {TokenType} type
 * @param {string} number The signed number text.
 * @param {string} unit
 * @return {object}
 */
function numericDetail(type, number, unit) {
  /** @type {{value: number, signCharacter?: '-', type?: 'integer' | 'number', unit?: string}} */
  // The tokenizer always has the key, `undefined` when the number is unsigned.
  const detail = {
    value: Number(number),
    signCharacter: number.startsWith('-') ? '-' : undefined,
  };
  if (type !== TokenType.Percentage) {
    detail.type = /^[+-]?\d+$/.test(number) ? 'integer' : 'number';
  }
  if (type === TokenType.Dimension) detail.unit = decodeIdentifier(unit);
  return detail;
}

/**
 * A shallow copy is enough: the tokenizer's values contain no nested objects.
 *
 * @param {unknown} detail
 * @return {unknown}
 */
function copyDetail(detail) {
  return detail !== null && typeof detail === 'object' ? { ...detail } : detail;
}

export { copyDetail, decodeIdentifier, numericDetail };

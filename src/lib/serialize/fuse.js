// Decides where the output needs whitespace so that neighbouring tokens do not
// merge when the CSS is read back.

import { TokenType } from '@csstools/css-tokenizer';

/** @typedef {import('@csstools/css-tokenizer').CSSToken} CSSToken */

/**
 * Whether the character can start or continue an identifier, number or
 * dimension. Char codes, not a regex: this is called for every token boundary.
 *
 * @param {string} char A single character.
 * @return {boolean}
 */
function isNameChar(char) {
  const code = char.charCodeAt(0);
  return (
    (code >= 0x30 && code <= 0x39) ||
    (code >= 0x41 && code <= 0x5a) ||
    (code >= 0x61 && code <= 0x7a) ||
    code === 0x5f ||
    code === 0x2d ||
    code === 0x2e ||
    code >= 0x80
  );
}

/**
 * @param {string} char A single character.
 * @return {boolean}
 */
function isDigit(char) {
  const code = char.charCodeAt(0);
  return code >= 0x30 && code <= 0x39;
}

/**
 * @param {number} code
 * @return {boolean}
 */
function isHexCode(code) {
  return (
    (code >= 0x30 && code <= 0x39) ||
    (code >= 0x41 && code <= 0x46) ||
    (code >= 0x61 && code <= 0x66)
  );
}

/**
 * @param {number} code
 * @return {boolean}
 */
function isSpaceCode(code) {
  return (
    code === 0x20 ||
    code === 0x09 ||
    code === 0x0a ||
    code === 0x0c ||
    code === 0x0d
  );
}

/**
 * Stands in for the last character of a hex escape, which is part of a name even
 * when it is a digit: `1\70` followed by `%` does not merge.
 */
const ESCAPE_TAIL = 'a';

/**
 * Whether a token ending in `last` and a token starting with `first` would
 * read back as one token if written without a separator. The check is
 * conservative: it may ask for a separator that is not strictly needed.
 *
 * @param {string | undefined} last
 * @param {string | undefined} first
 * @return {boolean}
 */
function wouldFuse(last, first) {
  if (last === undefined || first === undefined) return false;
  // A digit continues into `%`, and a backslash starts an escape that
  // continues the name or unit before it.
  if (first === '%') return isDigit(last);
  // A `+` sign continues into a following number: `a+` then `50%` reads `+50%`.
  if (last === '+') return isDigit(first) || first === '.';
  return (
    isNameChar(last) && (isNameChar(first) || first === '(' || first === '\\')
  );
}

/**
 * Whether the text before `end` ends in a hex escape. `p\\70` does not: it is an
 * escaped backslash followed by `70`.
 *
 * @param {string} text
 * @param {number} end
 * @return {boolean}
 */
function endsInHexEscape(text, end) {
  let start = end;
  while (start > 0 && isHexCode(text.charCodeAt(start - 1))) start--;
  const digits = end - start;
  if (digits === 0 || digits > 6) return false;
  let backslashes = 0;
  while (
    start - backslashes > 0 &&
    text.charCodeAt(start - backslashes - 1) === 0x5c
  ) {
    backslashes++;
  }
  return backslashes % 2 === 1;
}

/**
 * Whether `text` ends in a hex escape, and whether whitespace already closes it.
 * CSS treats one whitespace character after the digits as part of the escape, so
 * it does not separate the next token.
 *
 * @param {string} text
 * @return {'open' | 'closed' | 'none'}
 */
function escapeEnd(text) {
  const end = text.length;
  if (end === 0) return 'none';
  const code = text.charCodeAt(end - 1);
  if (isHexCode(code)) return endsInHexEscape(text, end) ? 'open' : 'none';
  if (isSpaceCode(code)) {
    // CRLF is one whitespace character.
    const bodyEnd =
      code === 0x0a && end > 1 && text.charCodeAt(end - 2) === 0x0d
        ? end - 2
        : end - 1;
    return endsInHexEscape(text, bodyEnd) ? 'closed' : 'none';
  }
  return 'none';
}

/**
 * The spaces to add between two tokens. `terminator` ends a hex escape and is
 * part of the first token; `separator` is a whitespace token.
 *
 * @typedef {{terminator: boolean, separator: boolean}} Spacing
 */

/** @type {Spacing} */
const NO_SPACING = Object.freeze({ terminator: false, separator: false });
/** @type {Spacing} */
const TERMINATOR = Object.freeze({ terminator: true, separator: false });
/** @type {Spacing} */
const SEPARATOR = Object.freeze({ terminator: false, separator: true });
/** @type {Spacing} */
const TERMINATOR_AND_SEPARATOR = Object.freeze({
  terminator: true,
  separator: true,
});

/**
 * The spaces needed between two tokens. An open hex escape absorbs the first
 * whitespace character after it, so it needs a terminator before any whitespace.
 *
 * @param {string | undefined} previous Raw text of the token before.
 * @param {string | undefined} next First character of the token after.
 * @return {Spacing}
 */
function spacingBetween(previous, next) {
  if (previous === undefined || next === undefined) return NO_SPACING;
  const end = escapeEnd(previous);
  const whitespace = isSpaceCode(next.charCodeAt(0));
  if (end === 'open') {
    if (whitespace) return TERMINATOR;
    return wouldFuse(ESCAPE_TAIL, next) ? TERMINATOR_AND_SEPARATOR : NO_SPACING;
  }
  if (whitespace) return NO_SPACING;
  const last = end === 'closed' ? ESCAPE_TAIL : previous.at(-1);
  return wouldFuse(last, next) ? SEPARATOR : NO_SPACING;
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
 * The first character of the first non-EOF token in `list[start, end)`.
 *
 * @param {CSSToken[]} list
 * @param {number} start
 * @param {number} end
 * @return {string | undefined}
 */
function firstCharOf(list, start, end) {
  for (let i = start; i < end; i++) {
    if (!isEOF(list[i])) return list[i][1][0];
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

export { firstCharOf, isEOF, lastTextBefore, spacingBetween };

// CSS requires whitespace on both sides of `+` and `-` in a sum, so a space
// added next to a sign can make an invalid sum valid.

/**
 * Whether a function must keep its source text. A result directly after a `-`
 * token would merge with it or need a space. Only an edited list has this.
 *
 * @param {string | undefined} previous Raw text of the token before the function.
 * @return {boolean}
 */
function mustKeepSource(previous) {
  return previous === '-';
}

/**
 * Whether a result must keep `calc()`, because a bare number would need a space
 * next to a sign. `mustKeepSource` has already ruled out a `-` before it.
 *
 * @param {string | undefined} previous Raw text of the token before the result.
 * @param {string | undefined} next Raw text of the token after it.
 * @return {boolean}
 */
function mustKeepCalc(previous, next) {
  return previous === '+' || next === '-';
}

export { mustKeepCalc, mustKeepSource };

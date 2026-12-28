/**
 * Whether a function must keep its source text. A result directly after a `-`
 * token would merge with it or need a space. Only an edited list has this.
 *
 * @param {string | undefined} previous Raw text of the token before the function.
 * @return {boolean}
 */
declare function mustKeepSource(previous: string | undefined): boolean;
/**
 * Whether a result must keep `calc()`, because a bare number would need a space
 * next to a sign. `mustKeepSource` has already ruled out a `-` before it.
 *
 * @param {string | undefined} previous Raw text of the token before the result.
 * @param {string | undefined} next Raw text of the token after it.
 * @return {boolean}
 */
declare function mustKeepCalc(previous: string | undefined, next: string | undefined): boolean;
export { mustKeepCalc, mustKeepSource };

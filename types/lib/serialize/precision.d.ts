export type Node = import('../node.js').Node;
export type Num = import('../node.js').Num;
export type Dim = import('../node.js').Dim;
export type SerializeSession = {
    out: import('./writer.js').Writer;
    precision: number | false;
    scalarPolicy: 'standard' | 'unwrap' | 'unwrap-selector';
};
/**
 * @typedef {import('../node.js').Node} Node
 * @typedef {import('../node.js').Num} Num
 * @typedef {import('../node.js').Dim} Dim
 * @typedef {object} SerializeSession
 * @property {import('./writer.js').Writer} out
 * @property {number | false} precision
 * @property {'standard' | 'unwrap' | 'unwrap-selector'} scalarPolicy
 */
declare const NOISE_FLOOR = 1e-12;
/**
 * Divide a decimal digit string by 10^k, rounding half away from zero, and
 * return the resulting integer digit string. `digits` has no leading zeros.
 * @param {string} digits
 * @param {number} k
 * @return {string}
 */
declare function divideByPowerOfTen(digits: string, k: number): string;
/**
 * Round the shortest decimal representation of a non-negative double to `p`
 * fractional digits, half away from zero.
 *
 * `Number(text + 'e' + p)` reads the exact intended decimal (so `1.005` at
 * precision 2 becomes `1.01`), but it is only exact while the shifted value
 * fits in `Number.MAX_SAFE_INTEGER`; beyond that the intermediate double
 * rounds and can move the rounding boundary (e.g. `312834450754803.44` at
 * precision 1 or 6 drifted to `312834450754803.5`). Round the decimal digits
 * directly instead.
 *
 * @param {number} abs
 * @param {number} p
 * @return {number}
 */
declare function roundDecimal(abs: number, p: number): number;
/**
 * @param {number} v
 * @param {number | false} prec
 * @return {number}
 */
declare function round(v: number, prec: number | false): number;
/** @param {number} v @return {boolean} */
declare function isDegenerate(v: number): boolean;
/** @param {number} v @return {string} */
declare function degenerateKeyword(v: number): string;
/** @param {number} v @return {string} */
declare function serializeNumber(v: number): string;
/**
 * Whether a finite value prints as a CSS <integer>, which has neither a
 * fraction nor an exponent.
 *
 * @param {number} v
 * @return {boolean}
 */
declare function printsAsInteger(v: number): boolean;
/**
 * @param {import('../node.js').Num | import('../node.js').Dim} node
 * @param {SerializeSession['out']} out
 * @param {number} value
 * @return {void}
 */
declare function emitRoundedScalar(node: import('../node.js').Num | import('../node.js').Dim, out: SerializeSession['out'], value: number): void;
/**
 * A non-finite value as its keyword. A dimension keeps its unit as `* 1<unit>`
 * so the keyword stays a valid calculation. `wrapper` names the function that
 * wraps the keyword, or is omitted to emit the bare keyword.
 *
 * @param {SerializeSession['out']} out
 * @param {number} value
 * @param {import('../node.js').Num | import('../node.js').Dim} node
 * @param {string} [wrapper]
 * @return {void}
 */
declare function emitDegenerate(out: SerializeSession['out'], value: number, node: import('../node.js').Num | import('../node.js').Dim, wrapper?: string): void;
/**
 * @param {import('../node.js').Num | import('../node.js').Dim} node
 * @param {SerializeSession} session
 * @param {number} [value]
 * @param {boolean} [bare] emit negative zero without its calc() wrapper
 * @return {void}
 */
declare function emitScalar(node: import('../node.js').Num | import('../node.js').Dim, session: SerializeSession, value?: number, bare?: boolean): void;
/**
 * @param {SerializeSession['out']} out
 * @param {import('../node.js').Num | import('../node.js').Dim} node
 * @return {void}
 */
declare function emitSignedZero(out: SerializeSession['out'], node: import('../node.js').Num | import('../node.js').Dim): void;
/**
 * Negative zero as an unwrapped product, valid only where a `<calc-product>`
 * may appear without changing how the surrounding expression parses.
 * @param {SerializeSession['out']} out
 * @param {import('../node.js').Num | import('../node.js').Dim} node
 * @return {void}
 */
declare function emitBareSignedZero(out: SerializeSession['out'], node: import('../node.js').Num | import('../node.js').Dim): void;
/** @param {Node} node @return {node is import('../node.js').Num | import('../node.js').Dim} */
declare function isScalar(node: Node): node is import('../node.js').Num | import('../node.js').Dim;
/** @param {Node} node @return {node is import('../node.js').Num | import('../node.js').Dim} */
declare function isSignedZero(node: Node): node is import('../node.js').Num | import('../node.js').Dim;
export { NOISE_FLOOR, divideByPowerOfTen, roundDecimal, round, isDegenerate, degenerateKeyword, serializeNumber, printsAsInteger, emitDegenerate, emitRoundedScalar, emitScalar, emitSignedZero, emitBareSignedZero, isScalar, isSignedZero, };

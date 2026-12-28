export type ReduceCalcOptions = import('../reduce.js').ReduceCalcOptions;
export type ReduceDiagnostics = import('../reduce.js').ReduceDiagnostics;
/** @typedef {import('../reduce.js').ReduceCalcOptions} ReduceCalcOptions */
/** @typedef {import('../reduce.js').ReduceDiagnostics} ReduceDiagnostics */
/**
 * @param {string} value
 * @param {ReduceCalcOptions} [opts]
 * @param {boolean} [selector] Whether `value` is a selector. Selectors cannot
 * contain `calc()`, so an unwrapped result that touches a sign gets a space
 * instead of keeping `calc()`.
 * @return {string}
 */
declare function reduceText(value: string, opts?: ReduceCalcOptions, selector?: boolean): string;
export { reduceText };

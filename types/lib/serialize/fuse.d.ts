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
export { spacingBetween };

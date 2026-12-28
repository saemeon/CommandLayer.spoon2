declare const _exports: {
    evaluate: typeof evaluate;
    check: typeof check;
    keys: typeof keys;
    viewItems: typeof viewItems;
};
export = _exports;
export type Node = {
    type: string;
    [field: string]: any;
};
/**
 * Says whether a clause holds. No clause holds; a clause that does not parse does not.
 * @param {string | undefined | null} text
 * @param {(key: string) => any} lookup Returns the value of a context key
 * @returns {boolean}
 */
declare function evaluate(text: string | undefined | null, lookup: (key: string) => any): boolean;
/**
 * Returns what is wrong with a clause, or null.
 * @param {string} text
 * @returns {string | null}
 */
declare function check(text: string): string | null;
/**
 * Lists the context keys a clause reads.
 * @param {string | undefined | null} text
 * @returns {string[]}
 */
declare function keys(text: string | undefined | null): string[];
/**
 * Lists the item kinds a clause plainly requires: every alternative of the clause must
 * hold `viewItem == '<kind>'`. Returns null when the clause does not say.
 * @param {string | undefined | null} text
 * @returns {string[] | null}
 */
declare function viewItems(text: string | undefined | null): string[] | null;

declare const _exports: {
    rank: typeof rank;
    textOf: typeof textOf;
};
export = _exports;
/**
 * The text a row is matched by: its label, then its keywords.
 * @param {{ label: string, keywords?: string[] }} row
 * @returns {string}
 */
declare function textOf(row: {
    label: string;
    keywords?: string[];
}): string;
/**
 * Keeps the rows a query matches, best first.
 * @param {any[]} rows
 * @param {string} query
 * @param {(row: any) => number} [frecency] A row's frecency score, 0 for a row never picked
 * @returns {any[]} The rows kept; with an empty query, every row, picked ones first
 */
declare function rank(rows: any[], query: string, frecency?: (row: any) => number): any[];

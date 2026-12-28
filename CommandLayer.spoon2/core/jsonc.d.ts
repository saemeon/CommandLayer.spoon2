declare const _exports: {
    parse: typeof parse;
    strip: typeof strip;
};
export = _exports;
/**
 * Removes comments and trailing commas, keeping every line break so a parse error still
 * names the right line.
 * @param {string} text
 * @returns {string}
 */
declare function strip(text: string): string;
/**
 * Parses JSON with comments.
 * @param {string} text
 * @returns {{ value: any, error: string | null }} The value, or what is wrong with the text
 */
declare function parse(text: string): {
    value: any;
    error: string | null;
};

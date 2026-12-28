declare const _exports: {
    create: typeof create;
};
export = _exports;
/**
 * Creates a store of picks.
 * @param {{ entries?: Record<string, { rank: number, last: number }>, maxAge?: number }} [state]
 *   What `toJSON()` returned earlier; `maxAge` is the sum of ranks above which all ranks shrink
 * @returns {{ add: (key: string, now: number) => void, score: (key: string, now: number) => number,
 *   last: (key: string) => number, remove: (key: string) => void, toJSON: () => object }}
 */
declare function create(state?: {
    entries?: Record<string, {
        rank: number;
        last: number;
    }>;
    maxAge?: number;
}): {
    add: (key: string, now: number) => void;
    score: (key: string, now: number) => number;
    last: (key: string) => number;
    remove: (key: string) => void;
    toJSON: () => object;
};

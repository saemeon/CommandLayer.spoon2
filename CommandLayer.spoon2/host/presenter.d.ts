declare const _exports: {
    create: typeof create;
    imageOf: typeof imageOf;
};
export = _exports;
/**
 * Makes the image for a row's icon.
 * @param {any} icon `{ app: bundleID }`, `{ file: path }`, `{ fileType: uti }`, `{ symbol: name }`
 *   or `{ path: imageFile }`
 * @returns {HSImage | null}
 */
declare function imageOf(icon: any): HSImage | null;
/**
 * Creates the presenter.
 * @param {{ width: number, rows: number }} options The chooser's width as a share of the
 *   screen and its number of visible rows; read on each show
 */
declare function create(options: {
    width: number;
    rows: number;
}): {
    /** @type {((query: string) => void) | null} */
    onQuery: ((query: string) => void) | null;
    /** @type {((index: number, modifiers: string[]) => void) | null} */
    onPick: ((index: number, modifiers: string[]) => void) | null;
    /** @type {((reason: "escape" | "away") => void) | null} */
    onDismiss: ((reason: "escape" | "away") => void) | null;
    show: (view: any) => void;
    update: (view: any) => void;
    hide: () => void;
    highlighted: () => number;
    escape: () => void;
};

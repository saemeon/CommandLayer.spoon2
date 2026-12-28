declare const _exports: {
    create: typeof create;
    template: typeof template;
    rowKey: typeof rowKey;
};
export = _exports;
import settingsFile = require("./settings.js");
export type Row = {
    label: string;
    /**
     * The second line
     */
    description?: string;
    /**
     * What the item is: app, folder, window
     */
    kind?: string;
    /**
     * What tells this item from others of its kind
     */
    id?: string;
    /**
     * The command picking the row runs
     */
    command?: string;
    /**
     * Arguments for that command
     */
    args?: Record<string, any>;
    /**
     * A picker picking the row opens, with the row as its item
     */
    picker?: string;
    /**
     * Matched beside the label
     */
    keywords?: string[];
    /**
     * Kept whatever is typed
     */
    alwaysShow?: boolean;
    /**
     * False for a row that cannot be picked
     */
    enabled?: boolean;
    /**
     * The row is shown only while this clause holds
     */
    when?: string;
    /**
     * Whatever the host draws as the row's image
     */
    icon?: any;
    /**
     * In a question: the answer, in place of the row itself
     */
    value?: any;
    /**
     * What the row's history is kept under; `kind:id` when absent
     */
    key?: string;
    /**
     * Set by the kernel on the row made from typed text
     */
    typed?: boolean;
    /**
     * Set by the kernel on a row that runs a command with the typed text
     */
    textCommand?: boolean;
};
export type PresenterView = {
    placeholder: string;
    query: string;
    rows: {
        label: string;
        description?: string;
        icon?: any;
        enabled: boolean;
    }[];
    selected: number;
};
export type Host = {
    presenter: {
        show: (view: PresenterView) => void;
        update: (view: PresenterView) => void;
        hide: () => void;
        highlighted: () => number;
        onQuery: ((query: string) => void) | null;
        onPick: ((index: number, modifiers: string[]) => void) | null;
        onDismiss: ((reason: "escape" | "away") => void) | null;
    };
    /**
     * Milliseconds since the epoch
     */
    now: () => number;
    alert: (text: string) => void;
    log: (level: string, text: string) => void;
    exec: (command: string, args: string[], options?: object) => Promise<{
        code: number;
        stdout: string;
        stderr: string;
    }>;
    saveState?: (state: object) => void;
    onOpenChange?: (open: boolean) => void;
};
/**
 * Fills `${name}` and `${name.field}` from values.
 * @param {string} text
 * @param {Record<string, any>} values
 * @returns {string}
 */
declare function template(text: string, values: Record<string, any>): string;
/**
 * The key a row's history is kept under.
 * @param {Row} row
 * @returns {string}
 */
declare function rowKey(row: Row): string;
/**
 * Creates a kernel.
 * @param {Host} host
 * @param {{ state?: any }} [options] `state` is what the host last saved
 */
declare function create(host: Host, options?: {
    state?: any;
}): {
    use: (factory: (cl: object) => any) => void;
    start: (files?: {
        settings?: string | null;
        keybindings?: string | null;
    }) => settingsFile.Problem[];
    stop: () => void;
    enter: (args?: {
        picker?: string;
        query?: string;
    }) => Promise<void>;
    hide: () => void;
    press: (key: string) => boolean;
    chords: () => {
        global: string[];
        open: string[];
    };
    invalidate: (name: string) => void;
    executeCommand: (id: string, args?: Record<string, any>) => Promise<any>;
    setting: (key: string) => any;
    isOpen: () => boolean;
    getProblems: () => settingsFile.Problem[];
    getCommands: () => any[];
    getPickers: () => any[];
    getSources: () => any[];
    getKeybindings: () => settingsFile.Keybinding[];
    settingsSchema: () => object;
};

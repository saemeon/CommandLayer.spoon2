declare const _exports: {
    normalizeChord: typeof normalizeChord;
    editsText: typeof editsText;
    readSettings: typeof readSettings;
    resolveSettings: typeof resolveSettings;
    readKeybindings: typeof readKeybindings;
    effectiveKeybindings: typeof effectiveKeybindings;
    settingsSchema: typeof settingsSchema;
};
export = _exports;
export type Problem = {
    source: string;
    message: string;
};
export type SettingDeclaration = {
    type?: string;
    default?: any;
    enum?: any[];
    description?: string;
};
export type Keybinding = {
    /**
     * The chord as written
     */
    key: string;
    /**
     * The chord in one spelling, modifiers in a fixed order
     */
    chord: string;
    command: string;
    args?: any;
    when?: string;
    global?: boolean;
    /**
     * Where the entry was written
     */
    source: string;
};
/**
 * Writes a chord in one spelling: lower case, modifiers as ctrl, alt, shift, cmd in that order.
 * @param {string} key A chord such as `cmd+shift+p` or `hyper+space`
 * @returns {string | null} The chord, or null when it does not read
 */
declare function normalizeChord(key: string): string | null;
/**
 * Says whether a chord is one the search field needs.
 * @param {string} chord A chord from `normalizeChord`
 * @returns {boolean}
 */
declare function editsText(chord: string): boolean;
/**
 * Reads the text of settings.json.
 * @param {string | null} text The file's text; null for no file
 * @param {string} [source] The name problems carry
 * @returns {{ values: Record<string, any>, problems: Problem[] }}
 */
declare function readSettings(text: string | null, source?: string): {
    values: Record<string, any>;
    problems: Problem[];
};
/**
 * Checks settings against what is declared and returns the values that count.
 * @param {Record<string, any>} values What settings.json holds
 * @param {Record<string, SettingDeclaration>} declared Every declared key, as `<plugin>.<key>`
 * @param {string} [source]
 * @returns {{ values: Record<string, any>, problems: Problem[] }} Defaults, with valid values over them
 */
declare function resolveSettings(values: Record<string, any>, declared: Record<string, SettingDeclaration>, source?: string): {
    values: Record<string, any>;
    problems: Problem[];
};
/**
 * Reads keybindings: a list of `{ key, command, args, when, global }`.
 * @param {string | any[] | null} input The text of keybindings.json, or a list already read
 * @param {string} source The name problems and entries carry
 * @returns {{ entries: Keybinding[], problems: Problem[] }}
 */
declare function readKeybindings(input: string | any[] | null, source: string): {
    entries: Keybinding[];
    problems: Problem[];
};
/**
 * Applies removals: an entry whose command starts with `-` removes the entries before it
 * for that command, on its key only when it names one.
 * @param {Keybinding[]} entries Every entry, oldest first
 * @returns {Keybinding[]}
 */
declare function effectiveKeybindings(entries: Keybinding[]): Keybinding[];
/**
 * Builds a JSON Schema for settings.json, for completion in an editor.
 * @param {Record<string, SettingDeclaration>} declared
 * @returns {object}
 */
declare function settingsSchema(declared: Record<string, SettingDeclaration>): object;

/**
 * A keyboard launcher shaped like VS Code's command palette.
 *
 * How to use, configure and extend it is described in the repository's `docs/`.
 *
 * @example
 * hs.spoons.use("CommandLayer", {
 *     start: true,
 * })
 */
declare const _exports: {
    /**
     * The folder with your `settings.json`, `keybindings.json` and `plugins/`.
     * @type {string}
     */
    userDir: string;
    /**
     * Plugins of your own that are written in your `init.js` instead of a file in `plugins/`:
     * each one an object, or a function that gets `cl` and returns it.
     * @type {any[]}
     */
    plugins: any[];
    bindings: {
        /** Opens the launcher, or closes it when it is open. */
        enter: {
            pressed: () => {
                /**
                 * The folder with your `settings.json`, `keybindings.json` and `plugins/`.
                 * @type {string}
                 */
                userDir: string;
                /**
                 * Plugins of your own that are written in your `init.js` instead of a file in `plugins/`:
                 * each one an object, or a function that gets `cl` and returns it.
                 * @type {any[]}
                 */
                plugins: any[];
                bindings: {
                    /** Opens the launcher, or closes it when it is open. */
                    enter: {
                        pressed: () => /*elided*/ any;
                        message: string;
                    };
                };
                /**
                 * Suggested hotkeys for the actions, which `hotkeys: "default"` binds.
                 * @satisfies {Record<string, HSSpoonHotkey>}
                 */
                defaultHotkeys: {
                    enter: [string[], string];
                };
                init: typeof init;
                start: typeof start;
                stop: typeof stop;
                shutdown: typeof shutdown;
                enter: typeof enter;
                isOpen: typeof isOpen;
                executeCommand: typeof executeCommand;
            };
            message: string;
        };
    };
    /**
     * Suggested hotkeys for the actions, which `hotkeys: "default"` binds.
     * @satisfies {Record<string, HSSpoonHotkey>}
     */
    defaultHotkeys: {
        enter: [string[], string];
    };
    init: typeof init;
    start: typeof start;
    stop: typeof stop;
    shutdown: typeof shutdown;
    enter: typeof enter;
    isOpen: typeof isOpen;
    executeCommand: typeof executeCommand;
};
export = _exports;
declare const spoon: {
    /**
     * The folder with your `settings.json`, `keybindings.json` and `plugins/`.
     * @type {string}
     */
    userDir: string;
    /**
     * Plugins of your own that are written in your `init.js` instead of a file in `plugins/`:
     * each one an object, or a function that gets `cl` and returns it.
     * @type {any[]}
     */
    plugins: any[];
    bindings: {
        /** Opens the launcher, or closes it when it is open. */
        enter: {
            pressed: () => /*elided*/ any;
            message: string;
        };
    };
    /**
     * Suggested hotkeys for the actions, which `hotkeys: "default"` binds.
     * @satisfies {Record<string, HSSpoonHotkey>}
     */
    defaultHotkeys: {
        enter: [string[], string];
    };
    init: typeof init;
    start: typeof start;
    stop: typeof stop;
    shutdown: typeof shutdown;
    enter: typeof enter;
    isOpen: typeof isOpen;
    executeCommand: typeof executeCommand;
};
/**
 * Called by Hammerspoon 2 once the Spoon is loaded. Hammerspoon binds the hotkeys and tells the
 * Spoon nothing of them, so the key is noted on the way.
 */
declare function init(): void;
/**
 * Opens the launcher, or closes it when it is open.
 * @returns {typeof spoon} The Spoon, so calls can be chained
 */
declare function enter(): typeof spoon;
/**
 * Whether the launcher is on screen.
 * @returns {boolean} `true` while a picker is open
 */
declare function isOpen(): boolean;
/**
 * Runs a command by id. Arguments that are missing are asked for in the launcher.
 * @param {string} id The command's id, such as `apps.open`
 * @param {Record<string, any>} [args] The command's arguments
 * @returns {Promise<any>} What the command returned
 */
declare function executeCommand(id: string, args?: Record<string, any>): Promise<any>;
/**
 * Starts the launcher: loads the plugins, reads your files and binds the keys of
 * `keybindings.json`. Does nothing if it is already running.
 * @returns {typeof spoon} The Spoon, so calls can be chained
 */
declare function start(): typeof spoon;
/**
 * Stops the launcher and gives its keys back. Does nothing if it is not running.
 * @returns {typeof spoon} The Spoon, so calls can be chained
 */
declare function stop(): typeof spoon;
/**
 * Called by Hammerspoon 2 when your config is reloaded or it quits. Nothing outlasts the
 * config: the keys, the watcher and the tasks end with it.
 * @param {string} reason `"reload"` or `"quit"`
 */
declare function shutdown(reason: string): void;

// Adds CommandLayer to hs.spoons, for configs written in TypeScript. Generated by tools/build.js.
declare global {
    interface HSSpoons { "CommandLayer": HSSpoonOf<typeof _exports> }
    namespace hs.spoons { const CommandLayer: HSSpoons["CommandLayer"] }
}

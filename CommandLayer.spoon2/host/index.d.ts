declare const _exports: {
    create: typeof create;
    exec: typeof exec;
};
export = _exports;
/**
 * Runs a program and resolves with its exit code and output. It never rejects.
 * @param {string} command A full path, or a name looked up on the PATH
 * @param {string[]} [args]
 * @param {{ cwd?: string, input?: string, signal?: AbortSignal, env?: Record<string, string> }} [options]
 *   `signal` ends the program when it aborts
 * @returns {Promise<{ code: number, stdout: string, stderr: string }>}
 */
declare function exec(command: string, args?: string[], options?: {
    cwd?: string;
    input?: string;
    signal?: AbortSignal;
    env?: Record<string, string>;
}): Promise<{
    code: number;
    stdout: string;
    stderr: string;
}>;
/**
 * Creates the host.
 * @param {{ userDir: string, width: number, rows: number }} spoon The Spoon's settings, read when used
 */
declare function create(spoon: {
    userDir: string;
    width: number;
    rows: number;
}): {
    presenter: {
        onQuery: ((query: string) => void) | null;
        onPick: ((index: number, modifiers: string[]) => void) | null;
        onDismiss: ((reason: "escape" | "away") => void) | null;
        show: (view: any) => void;
        update: (view: any) => void;
        hide: () => void;
        highlighted: () => number;
        escape: () => void;
    };
    home: string;
    expand: (path: any) => any;
    exec: typeof exec;
    now: () => number;
    alert(text: any, seconds?: number): void;
    log(level: any, text: any): void;
    userDir: () => any;
    readUserFile: (name: any) => string | null;
    writeUserFile(name: any, text: any): boolean;
    saveState: (state: any) => boolean;
    fs: {
        read: (path: any) => string | null;
        exists: (path: any) => boolean;
        isDirectory: (path: any) => boolean;
        list: (path: any) => string[];
        modified: (path: any) => number;
    };
    open: (target: any, options?: {}) => Promise<{
        code: number;
        stdout: string;
        stderr: string;
    }>;
    clipboard: {
        read: () => string | null;
        write: (text: any) => boolean;
    };
    applications: {
        running: () => ({
            id: string;
            name: string;
            pid: number;
            path: string | null;
            hidden: boolean;
        } | null)[];
        frontmost: () => {
            id: string;
            name: string;
            pid: number;
            path: string | null;
            hidden: boolean;
        } | null;
        launchOrFocus: (id: any) => Promise<boolean>;
        hide: (id: any) => void;
        quit: (id: any) => boolean;
    };
    after: (seconds: any, fn: any) => HSTimer;
};

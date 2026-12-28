// Globals Hammerspoon 2 provides at runtime (with its fetch() library) that
// types/hammerspoon.d.ts does not declare. Only what the Spoon uses.

declare class AbortSignal {
    readonly aborted: boolean;
    addEventListener(type: "abort", listener: () => void): void;
}

declare class AbortController {
    readonly signal: AbortSignal;
    abort(): void;
}

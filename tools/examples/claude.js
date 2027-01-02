// The running sessions of Claude Code, and the app that each runs in.

"use strict"

const SESSIONS = [["Shorten the front page", "website", "waiting"], ["Find the slow test", "launcher", "busy"],
    ["Chapter 2, first draft", "thesis", "waiting"], ["Update the packages", "website", "idle"]]
    .map(([name, folder, status], index) => ({ sessionId: `made-up-${index + 1}`, name, cwd: `/Users/me/Git/${folder}`, status, pid: 101 + index, kind: "interactive", startedAt: 9 - index }))

module.exports = {
    services: { home: "/Users/me", expand: (path) => path.replace(/^~/, "/Users/me"), fs: { exists: () => true } },
    answers: (command) => {
        if (command === "claude") return { stdout: JSON.stringify(SESSIONS) }
        if (command !== "/bin/ps") return undefined
        return { stdout: SESSIONS.map(({ pid }) => `${pid} 1 /Applications/${pid === 103 ? "Claude" : "iTerm"}.app/Contents/MacOS/app`).join("\n") }
    },
}

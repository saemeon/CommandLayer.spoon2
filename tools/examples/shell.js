// A list of papers, as `ls` prints them.

"use strict"

const PAPERS = ["Ada 2024 Bees and flowers", "Ben 2025 The price of honey", "Anna 2026 Bees in the city", "Ben 2026 Rain and harvest"].map((name) => `/Users/me/Papers/${name}.pdf`)

module.exports = {
    settings: { "shell.lists": [{ title: "Papers", cmd: "ls -d ~/Papers/*.pdf", prefix: "papers " }] },
    services: { home: "/Users/me", expand: (path) => path.replace(/^~/, "/Users/me"), fs: { exists: () => true, isDirectory: () => false } },
    answers: (command, args) => command === "/bin/zsh" && args.at(-1).startsWith("ls ") ? { stdout: PAPERS.join("\n") } : undefined,
}

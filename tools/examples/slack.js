// The channels and the people of a made-up workspace.

"use strict"

const ANSWERS = {
    "auth.test": { team_id: "T1" },
    "users.conversations": { channels: ["general", "design", "launch-plan", "data"].map((name) => ({ id: `C-${name}`, name, is_private: name === "launch-plan" })) },
    "users.list": { members: ["Ada", "Anna", "Ben", "Dana"].map((name) => ({ id: `U-${name}`, name: name.toLowerCase(), real_name: name })) },
}

module.exports = {
    services: { secrets: { get: async () => "made-up", keys: () => [] } },
    answers: (command, args, { input = "" } = {}) => command === "/usr/bin/curl" ? { stdout: `${JSON.stringify({ ok: true, ...ANSWERS[/api\/([\w.]+)\?/.exec(input)?.[1]] })}\n200` } : undefined,
}

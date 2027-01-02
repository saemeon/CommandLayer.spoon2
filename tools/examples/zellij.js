// Four sessions, as `zellij` lists them. A terminal shows the first.

"use strict"

const SESSIONS = ["website [Created 2h 5m ago]", "thesis [Created 1day 3h ago]", "backup [Created 6days ago]", "experiments [Created 12days ago] (EXITED - attach to resurrect)"]

module.exports = {
    uses: ["terminal"],
    services: { after: () => {} },
    answers: (command, args) => {
        if (command !== "zellij") return undefined
        return { stdout: args[0] === "list-sessions" ? SESSIONS.join("\n") : `CLIENT_ID ZELLIJ_PANE_ID RUNNING_COMMAND${args[0] === "--session=website" ? "\n1 terminal_0 npm" : ""}` }
    },
}

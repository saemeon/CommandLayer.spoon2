// The names of entries in 1Password, as its tool lists them. There is no secret here.

"use strict"

const ENTRIES = [["GitLab", "API_CREDENTIAL", "Work"], ["GitHub", "LOGIN", "Home", "ada"], ["Wi-Fi at Home", "PASSWORD", "Home"], ["Database for Tests", "DATABASE", "Work"], ["Library", "LOGIN", "Home", "ada@example.com"]]

module.exports = {
    settings: { "secrets.sources": ["onePassword"] },
    answers: (command, args) => command === "op" && args.includes("list")
        ? { stdout: JSON.stringify(ENTRIES.map(([title, category, vault, user], index) => ({ id: `item${index}`, title, category, vault: { id: vault, name: vault }, additional_information: user }))) } : undefined,
}

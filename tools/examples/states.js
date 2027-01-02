// Tailscale is off, and of the programs one is missing.

"use strict"

module.exports = {
    uses: ["tailscale", "docker", "duckdb", "zoxide"],
    services: { after: () => {}, hasProgram: (name) => name !== "duckdb" },
    answers: (command) => command === "tailscale" ? { code: 1 } : undefined,
}

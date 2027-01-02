// Programs that listen on ports, as `lsof` and `ps` give them.

"use strict"

const PROGRAMS = [[501, "/usr/local/bin/node", "127.0.0.1", 3000], [505, "/usr/local/bin/node", "127.0.0.1", 3001], [502, "/opt/homebrew/bin/postgres", "127.0.0.1", 5432], [503, "/opt/homebrew/bin/python3", "*", 8000], [504, "/opt/homebrew/bin/redis-server", "127.0.0.1", 6379]]

module.exports = {
    services: { after: () => {} },
    answers: (command) => command.endsWith("lsof") ? { stdout: PROGRAMS.map(([pid, path, address, port]) => `p${pid}\nc${path.split("/").at(-1)}\nf20\nn${address}:${port}`).join("\n") }
        : command.endsWith("ps") ? { stdout: PROGRAMS.map(([pid, path]) => `${pid} 1.5 0:04.10 65536 ${path}`).join("\n") } : undefined,
}

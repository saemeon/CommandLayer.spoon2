// Two addresses that are kept for examples, so they are nobody's.

"use strict"

module.exports = {
    services: { network: { localAddress: () => "192.0.2.7" } },
    answers: (command) => command === "/usr/bin/curl" ? { stdout: "203.0.113.9\n" } : undefined,
}

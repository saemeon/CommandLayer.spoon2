// The VPN connections that `scutil --nc list` prints.

"use strict"

const CONNECTIONS = [["Connected", "Office", "PPP:L2TP"], ["Disconnected", "University", "IPSec:Cisco"], ["Disconnected", "Home", "PPP:L2TP"]]

module.exports = {
    answers: (command) => command.endsWith("scutil") ? { stdout: CONNECTIONS.map(([state, name, kind], index) => `* (${state})   00000000-0000-0000-0000-00000000000${index} ${kind} "${name}" [${kind}]`).join("\n") } : undefined,
}

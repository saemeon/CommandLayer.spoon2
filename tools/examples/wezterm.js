// Four panes of WezTerm.

"use strict"

const PANES = [["npm run dev", "Git/website"], ["npm test", "Git/website"], ["vim notes.md", "Documents"], ["python", "Git/weather-map"]]
    .map(([title, folder], index) => ({ pane_id: index + 1, title, cwd: `file:///Users/me/${folder}`, tty_name: `/dev/ttys00${index}` }))

module.exports = {
    services: { home: "/Users/me", fs: { exists: () => true }, applications: { running: () => [{ id: "com.github.wez.wezterm", name: "WezTerm" }], frontmost: () => null } },
    answers: (command, args) => command.endsWith("wezterm") && args.includes("list") ? { stdout: JSON.stringify(PANES) } : undefined,
}

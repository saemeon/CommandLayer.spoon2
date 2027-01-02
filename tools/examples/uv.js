// Three tools and two Pythons, as `uv` lists them.

"use strict"

const TOOLS = "ruff v0.14.2\n- ruff\nhttpie v3.2.4\n- http\n- https\nmarimo v0.17.0\n- marimo\n"
const PYTHONS = ["3.14.0", "3.12.11"].map((version) => ({ key: `cpython-${version}`, version, path: `/Users/me/.local/share/uv/python/cpython-${version}/bin/python` }))

module.exports = {
    answers: (command, args) => {
        if (command !== "uv") return undefined
        if (args[0] === "python") return { stdout: JSON.stringify(PYTHONS) }
        return { stdout: args.includes("--outdated") ? "ruff v0.14.2 [latest: 0.14.9]\n- ruff\n" : TOOLS }
    },
}

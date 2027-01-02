// A few pages of tldr, with examples for one, as tealdeer gives them.

"use strict"

const TAR = ["- List the contents of an archive:", "`tar tvf {{path/to/source.tar}}`", "- Create a compressed archive:", "`tar czf {{path/to/target.tar.gz}} {{path/to/file}}`",
    "- Extract an archive into a folder:", "`tar xvf {{path/to/source.tar.gz}} -C {{path/to/folder}}`"].join("\n")

module.exports = { answers: (command, args) => command === "tldr" ? { stdout: args[0] === "--list" ? "curl\nfind\ngit commit\nssh\ntar\nzip\n" : TAR } : undefined }

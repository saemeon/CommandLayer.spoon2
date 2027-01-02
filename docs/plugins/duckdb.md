<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# DuckDB

Shows what is in a CSV, TSV, Parquet or JSON file: each column with its type, smallest and largest value and empty cells, and the first rows. DuckDB reads the file on this Mac.

[Developer Tools](../plugins/README.md#developer-tools) · [Source](../../CommandLayer.spoon2/plugins/duckdb.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=DuckDB%3A%20)

## Before you start

- It needs DuckDB: `brew install duckdb`.

<!-- Written by hand from here on. -->

<!-- Written by hand up to here. -->

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Describe Data… | Shows the columns and the first rows of a data file. | `duckdb.describe` |

## More like this

[Docker](docker.md) · [Editor](editor.md) · [Git](git.md) · [GitHub](github.md) · [Homebrew](brew.md) · [lazygit](lazygit.md) · [Processes](processes.md) · [SSH Hosts](ssh.md) · [Tasks](tasks.md) · [Terminal](terminal.md) · [tldr](tldr.md) · [uv](uv.md) · [VS Code](vscode.md) · [VS Code Bridge](vscodebridge.md) · [WezTerm](wezterm.md) · [Zellij](zellij.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Context keys: `isDataFile` of a row.
- `duckdb.describe` with `{ file }`.

<!-- Written by hand up to here. -->

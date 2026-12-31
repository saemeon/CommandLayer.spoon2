# Plugins and Spoons: an inventory

2026-12-31, version 0.116.0, 83 plugins. The question (owner): do our plugins fit into the ecosystem of Hammerspoon and its Spoons, and how far is a plugin from a Spoon? Two passes that did not know of each other, this one and a second agent's. The groups are a judgement; the counts are from the code.

A core here is a part that is of use without the launcher, such as on a plain hotkey.

| Group | Count | Plugins |
| --- | --- | --- |
| Part of the launcher: no Spoon | 25 | actions, aliases, ambient, chooser, codicons, context, developer, favorites, fm, form, help, keyguide, keypanel, menubar, quicklinks, ranking, rerun, secureinput, settingswindow, spoons, states, urlhandler, voice, welcome, workbench |
| Passes on to a program, an app or a website: the tool is the core | 40 | applescript, apps, brew, browser, calculator, claude, duckdb, editor, files, fortune, git, github, grep, imdb, lazygit, maccy, processes, projects, qrcode, radarr, raycast, say, shell, shortcuts, sites, snippets, sonarr, ssh, systemsettings, tailscale, tasks, terminal, tldr, units, uv, vscode, vscodebridge, wezterm, yabai, zoxide |
| Passes on to Hammerspoon or macOS: `hs` is the core | 13 | appmenus, audio, bluetooth, displays, hammerspoon, layouts, media, selection, share, spaces, system, translate, webview |
| Has some core of its own | 5 | calendar, keepawake, plex, qbittorrent, windows |

## The five with a core
| Plugin | Core | A Spoon? |
| --- | --- | --- |
| keepawake | A timer that survives a reload | The clearest case, but small |
| windows | 14 layouts, and four other tools that can do the move | Only when someone wants it: others have window Spoons |
| calendar | Finds the meeting to join, reads "tomorrow at 9" | Only "join the next meeting" is of use on a key |
| plex, qbittorrent | A small client for each server | No: their value is the list, and they need `lib/curl.js` and `lib/keychain.js` |

WiiM and the listener of voice had the largest cores and are Spoons since 0.115.0 and 0.116.0. After this inventory the owner chose a Spoon for plex, qbittorrent, radarr and sonarr too: MediaStack, since 0.118.0.

## How far
- **Into a Spoon that needs the launcher: near.** 58 plugins load no file of the launcher, and a plugin's file is what `commandLayer` takes. `displays` and `keepawake` loaded so, unchanged, in a test with a fake host. The other 25 need files of `lib/` or `core/`, which a Spoon cannot load.
- **Into a Spoon that is of use alone: only with a core that does not know `cl`.** `cl.host.x` becomes `hs.x`, `cl.alert` a value that is given back, `cl.invalidate` a callback.
- A Spoon whose plugin has the name of a shipped one is refused, so a shipped plugin that moves out is removed here.

## Why they look foreign
- The words `commands`, `configuration` and `when` are VS Code's. That is wanted.
- No shipped plugin calls `hs`; they use `cl.host`, so that the tests run without Hammerspoon. A person's own plugin may call `hs`, but `docs/plugins.md` shows `cl.host` first.
- State and requests stand inside `plugin(cl)` between alerts and settings (keepawake, plex, qbittorrent).

## Ways forward
Nothing is decided. Both passes prefer 1 and 2.
1. Documentation, small: a section "From a plugin to a Spoon" with one example, and `hs` before `cl.host` for a person's own plugin.
2. A habit, small each time: a part that would be of use on a plain hotkey is written as functions without `cl`. Only in new plugins, and in old ones when they are changed.
3. Keep Awake as a Spoon, medium: a second example, but one more thing to install for a basic feature.
4. `hs` in place of `cl.host` in all plugins, large: looks more native, and loses the tests without Hammerspoon.
5. Nothing. The strongest case for it: WiiM and voice were split when it was needed, without a rule.

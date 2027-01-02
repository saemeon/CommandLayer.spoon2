<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# MediaStack

Asks Plex, qBittorrent, Radarr and Sonarr what is there, what is downloading and what comes next.

Version 0.2.0 · by Simon Niederberger · [Web](../plugins/README.md#web) · [Source and documentation](https://github.com/saemeon/Spoons2#mediastack)

## Before you start

- This is a [Spoon of its own](../configuration.md#other-spoons). Load it in your `init.js`, and reload Hammerspoon:

    ```js
    hs.spoons.use("MediaStack", { source: "saemeon/Spoons2" })
    ```

<!-- Written by hand from here on. -->

Set the address of each service that you have, such as `"plex.address": "http://localhost:32400"`. For the key of a service, run its command Set Token… or Set API Key…: it is kept in the macOS Keychain.

| You type | What you get |
| --- | --- |
| `watch ` and a title | Its page in Plex, for a series that of the next episode |
| `plex ` | What is playing on your server |
| `qbittorrent ` | The downloads with their speed. Pick one to pause or resume it |
| `radarr `, `sonarr ` | What is downloading, what comes next and what is missing. Type a title to see whether you have it, or to add it |

On an IMDb page, `cmd+.` finds the title in Radarr or Sonarr.

<!-- Written by hand up to here. -->

## Plex

Finds a series or film on your Plex server and opens it in the browser, a series at its next episode. It also shows what is playing. It needs the address of your server and a token.

### Commands

| Command | Id |
| --- | --- |
| Plex: Now Playing | `plex.session` |
| Set Token… | `plex.setToken` |
| Watch… | `plex.watch` |

### Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Plex: Now Playing | `plex ` | What is playing on your Plex server, for whom and on which device. | `plex` |

### Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `plex.address` |  | Where your Plex is, such as http://localhost:32400. The Token is not kept here but in the macOS Keychain, by the command Set Token…. |

## qBittorrent

Lists the torrents of qBittorrent with progress and speed. Pick one to pause or resume it. Needs its web interface (version 5), and an API key if that asks for a sign-in.

### Commands

| Command | Id |
| --- | --- |
| Copy Magnet Link | `qbittorrent.copyMagnet` |
| Open the Web Interface | `qbittorrent.open` |
| qBittorrent | `qbittorrent.pauseOrResume` |
| Set API Key… | `qbittorrent.setApiKey` |
| Show | `qbittorrent.show` |

### Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| qBittorrent | `qbittorrent ` | The active downloads with their progress and speed, read again every two seconds. | `qbittorrent` |

### Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `qbittorrent.address` |  | Where your qBittorrent is, such as http://localhost:8080. The API Key is not kept here but in the macOS Keychain, by the command Set API Key…. |

## Radarr

Searches Radarr for a film and says whether it is there already, adds a new one, and shows what is downloading, what comes next and what is missing. It needs the address of your Radarr and its API key.

### Commands

| Command | Id |
| --- | --- |
| Add to Radarr… | `radarr.add` |
| Find This IMDb Page in Radarr | `radarr.searchPage` |
| Open on IMDb | `radarr.openImdb` |
| Radarr | `radarr.downloadingEntry` |
| Radarr | `radarr.upcomingEntry` |
| Radarr | `radarr.missingEntry` |
| Radarr | `radarr.health` |
| Radarr | `radarr.open` |
| Search for… | `radarr.search` |
| Set API Key… | `radarr.setApiKey` |

### Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Radarr | `radarr ` | Search for a film, and see what is downloading, what comes next and what is missing. | `radarr` |

### Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `radarr.address` |  | Where your Radarr is, such as http://localhost:7878. The API Key is not kept here but in the macOS Keychain, by the command Set API Key…. |

## Sonarr

Searches Sonarr for a series and says whether it is there already, adds a new one, and shows what is downloading, what comes next and what is missing. It needs the address of your Sonarr and its API key.

### Commands

| Command | Id |
| --- | --- |
| Add to Sonarr… | `sonarr.add` |
| Find This IMDb Page in Sonarr | `sonarr.searchPage` |
| Open on IMDb | `sonarr.openImdb` |
| Search for… | `sonarr.search` |
| Set API Key… | `sonarr.setApiKey` |
| Sonarr | `sonarr.downloadingEntry` |
| Sonarr | `sonarr.upcomingEntry` |
| Sonarr | `sonarr.missingEntry` |
| Sonarr | `sonarr.health` |
| Sonarr | `sonarr.open` |

### Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Sonarr | `sonarr ` | Search for a series, and see what is downloading, what comes next and what is missing. | `sonarr` |

### Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `sonarr.address` |  | Where your Sonarr is, such as http://localhost:8989. The API Key is not kept here but in the macOS Keychain, by the command Set API Key…. |

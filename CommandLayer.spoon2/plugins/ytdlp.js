/**
 * ```launcher
 * # The video of a tab can be downloaded, or only its sound
 * type rose
 * press cmd+k
 * type download
 * ```
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): Also takes rows of other plugins that count as a link.
 *
 * ## For keys and plugins of your own
 *
 * - Context keys: `ytdlpInstalled`.
 * - `ytdlp.downloadVideo` and `ytdlp.downloadAudio` with `{ page }`, in the terminal.
 */

// Downloads the video of a page, or only its sound, with yt-dlp in the terminal, where its
// progress and its mistakes can be seen and ctrl+c stops it.

"use strict"

// macOS allows 255 bytes for a name, and some sites give a whole post as the title.
const LONGEST_NAME = "120"

module.exports = (cl) => {
    const download = (title, options) => ({ page }) => {
        const url = page?.url ?? page
        if (!/^https?:\/\//.test(url)) { cl.alert("This is no web page"); return undefined }
        return cl.executeCommand("terminal.run", {
            cmd: ["yt-dlp", "--no-playlist", "--trim-filenames", LONGEST_NAME, ...options(), "--paths", cl.host.expand(cl.setting("folder")), "--", url], title,
        })
    }
    const page = { kind: "url", pick: ["browser.tabs", "browser.bookmarks"], current: "activeTab", preferCurrent: true, placeholder: "Which page" }

    return {
        name: "ytdlp", displayName: "yt-dlp", version: "0.1.1",
        description: "Downloads the video of the page in front, or only its sound. yt-dlp does it in the terminal and knows thousands of sites. Your own yt-dlp settings apply too.",
        categories: ["Web"],
        privacy: "yt-dlp asks the website of the video.",
        links: { "yt-dlp": "https://github.com/yt-dlp/yt-dlp" },
        requires: ["ytdlpInstalled"],
        configuration: {
            folder: { type: "string", default: "~/Downloads", description: "The folder for videos and sounds." },
            audioFormat: { type: "string", default: "m4a", enum: ["m4a", "mp3", "opus", "flac", "wav"], description: "The format of a sound." },
        },
        commands: [
            {
                id: "ytdlp.downloadVideo", title: "Download Video", category: "yt-dlp", keywords: ["youtube", "save"], icon: { symbol: "arrow.down.circle" }, args: { page },
                // yt-dlp's own choice of what every Mac plays: H.264 and AAC in an MP4 where the site has them.
                run: download("Download Video", () => ["--preset-alias", "mp4"]),
            },
            {
                id: "ytdlp.downloadAudio", title: "Download Audio of Video", category: "yt-dlp", keywords: ["youtube", "sound", "music", "mp3"], icon: { symbol: "music.note" }, args: { page },
                run: download("Download Audio", () => ["--format", "ba/b", "--extract-audio", "--audio-format", cl.setting("audioFormat")]),
            },
        ],
        context: { ytdlpInstalled: { title: "yt-dlp and ffmpeg", instant: true, get: () => cl.host.hasProgram("yt-dlp") && cl.host.hasProgram("ffmpeg"), hint: "brew install yt-dlp ffmpeg" } },
    }
}

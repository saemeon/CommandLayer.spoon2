// A web server that only this Mac can reach. What a request may do is decided by who answers it.

"use strict"

module.exports = () => ({
    localServer: {
        /**
         * @param {{ port: number, maxBody: number, answer: (request: { method: string, path: string, headers: Record<string, string>, body: string }) => Promise<{ status: number, headers: Record<string, string>, body: string }> }} options
         *   `maxBody` is in bytes
         * @returns {{ isListening: () => boolean, stop: () => void }}
         */
        start({ port, maxBody, answer }) {
            const server = hs.httpserver.create()
            // Without the interface every computer on the network could connect.
            server.setInterface("localhost").setBonjour(false).setPort(port).setMaxBodySize(maxBody)
                .setCallback((method, path, headers, body) => answer({ method, path, headers: { ...headers }, body }))
                .start()
            return {
                isListening: () => server.getPort() !== 0,
                stop() {
                    server.stop()
                    server.destroy()
                },
            }
        },
    },
})

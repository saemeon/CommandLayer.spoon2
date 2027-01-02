// Four containers, as `docker ps` gives them.

"use strict"

const CONTAINERS = [
    { ID: "a1", Names: "website", Image: "nginx:alpine", State: "running", Status: "Up 2 hours", Ports: "0.0.0.0:8080->80/tcp" },
    { ID: "b2", Names: "database", Image: "postgres:17", State: "running", Status: "Up 2 hours", Ports: "5432/tcp" },
    { ID: "c3", Names: "cache", Image: "redis:8", State: "running", Status: "Up 3 days", Ports: "" },
    { ID: "d4", Names: "old-website", Image: "nginx:1.27", State: "exited", Status: "Exited (0) 2 weeks ago", Ports: "" },
]

module.exports = { uses: ["terminal"], answers: (command) => command === "docker" ? { stdout: CONTAINERS.map((each) => JSON.stringify(each)).join("\n") } : undefined }

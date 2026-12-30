# Seven Seas

A real-time multiplayer pirate card game for the browser, built with Phaser 4 and the Blood and Brine (Gilded) card scans. Works on desktop and mobile with touch, mouse and keyboard controls.

## Play

- **Practice with bots** — a four-captain guided table against computer opponents.
- **Create multiplayer room** — the host produces a WebRTC invite offer; each captain returns an answer code. No game server or account is needed.
- **Join with invite code** — paste the host's offer, send back the answer, and the host sets sail.

## Controls

| Action | Touch / mouse | Keyboard |
| --- | --- | --- |
| Draw a card / pull again | Draw button | `Space` |
| Bow out and bury loot | Bow Out button | `B` |
| Fire at a rival / steal loot | Tap their card | — (tap or click) |
| Start the next round | Next Sea button | `N` |
| Rules | Book button | `Esc` or `P` |
| Leave the table | Exit button | `R` after game over |

## Run locally

Serve the project root with any static file server over HTTPS or localhost. There is no build step and no package installation; Phaser 4 is vendored in `vendor/`.

## Deploy on Railway

The repository includes a `Dockerfile` that serves the static site with nginx on Railway's injected `PORT`, and a `railway.json` with a `/healthz` healthcheck.

1. Push this repository to GitHub.
2. In Railway, choose **New Project → Deploy from GitHub repo** and select the repository.
3. Railway detects the Dockerfile and builds automatically. No environment variables are required.
4. Under the service's **Settings → Networking**, click **Generate Domain**.
5. Open the generated `https://…up.railway.app` domain to play.

The container also exposes `/healthz` for Railway's healthcheck.

## Multiplayer notes

Rooms are direct WebRTC data channels using public STUN servers. The host is authoritative and resolves flips, steals and duels; invite and answer codes are exchanged manually, so no signalling backend is required. Some restrictive mobile or corporate networks block direct WebRTC connections; a TURN relay would be needed for those networks.

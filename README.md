# scratchpad

A shared text pad in the browser. Everyone who opens the same path sees each other's typing live.

## Screenshots

**Light**

![Scratchpad in light theme](docs/light.png)

**Dark**

![Scratchpad in dark theme](docs/dark.png)

**Mobile**

<img src="docs/mobile.png" alt="Scratchpad on a phone-sized screen" width="300">

## Run

Needs a recent version of Node.js.

```bash
git clone https://github.com/YashKumarVerma/scratchpad.git
cd scratchpad
npm install
npm start
```

`npm start` builds the client, then starts the server. Open `http://localhost:3000/any-slug`. The server also prints the URL for other devices on your network.

Each path is a separate pad, created when someone opens it. To use another port:

```bash
PORT=8080 npm start
```

## How it works

| File | Role |
| --- | --- |
| `server.js` | Serves the page and syncs edits over WebSockets |
| `src/App.jsx` | The page, built with React and [shadcn/ui](https://ui.shadcn.com) |
| `src/sync.js` | Client side of the sync |
| `ot.js` | Diffs and merges edits, shared by server and client |

The client sends only what changed, not the whole text. The server adjusts each edit for any it hadn't seen yet, then broadcasts it, so people can type at the same time without overwriting each other. Clients reconnect automatically if the connection drops.

## Limits

- **Memory only.** Restarting the server wipes every pad, including in open tabs.
- **No login.** Anyone who can reach the port can read and edit any pad. Use it on a trusted network, not the open internet.
- **Undo** may not work properly after someone else's edit arrives.

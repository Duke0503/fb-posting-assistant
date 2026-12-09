# PostMate — Facebook Posting Assistant

A local web application for drafting, previewing, attaching images, selecting an audience, and publishing posts directly to Facebook using a dedicated local Chromium session.

## 1. Requirements

- Windows 10/11, macOS, or Linux
- Node.js 20 LTS or later (Node.js 22 LTS recommended)
- GNU Make (`make`) — optional, you can also run the underlying `npm` commands directly
- Internet connection on first setup to install dependencies and Chromium

Verify Node and npm in your terminal:

```bash
node -v
npm -v
```

## 2. First-Time Setup

```bash
make setup
```

Or without `make`:

```bash
npm install
npm run setup
```

`npm run setup` downloads the Chromium binary managed by Playwright.

## 3. Running the App

```bash
make dev
```

Or without `make`:

```bash
npm run dev
```

Open `http://127.0.0.1:5173` in your browser. Press `Ctrl + C` in the terminal to stop both servers.

### Useful Make Targets

- `make setup` — install dependencies and Playwright Chromium
- `make dev` — start both frontend (`127.0.0.1:5173`) and backend (`127.0.0.1:3001`)
- `make build` — type-check and build the frontend
- `make start` — start the backend server only
- `make check` — run server syntax checks and frontend build

## 4. First-Time Facebook Sign-In

1. In PostMate, click **Open Facebook**.
2. A dedicated Chromium window will open.
3. Sign in to Facebook manually inside that window.
4. On future runs, Chromium reuses the saved profile in `browser-data` (unless Facebook asks you to sign in again).

Do not delete `browser-data` if you want to stay signed in, and never share or commit it to GitHub because it contains local session data.

## 5. Publishing Workflow

1. Write your post content in PostMate.
2. Select or drag-and-drop images (optional).
3. Choose the target audience (**Public**, **Friends**, or **Only me**).
4. Click **Post to Facebook** (or **Copy text** if you prefer manual pasting).
5. The local helper opens the Facebook composer in Chromium, enters the text, attaches the images, sets the audience, and clicks **Post**.

## Notes & Limitations

- If you are not signed in to Facebook or Facebook prompts for verification/checkpoint, publishing stops so you can complete it manually in Chromium.
- If **Only me** is selected and the audience cannot be verified on Facebook's composer, publishing stops automatically before clicking **Post** to prevent unintended visibility.
- Facebook's web DOM can change at any time (depending on account or language settings), which may require updating selectors in `server/src/browser.js`.
- Post content and images are only sent to the local helper (`127.0.0.1:3001`) on your machine so Playwright can attach them in Chromium; temporary image files are deleted immediately afterward.

## Troubleshooting

- **`npm` or `node` is not recognized:** install Node.js LTS, reopen your terminal, and verify `node -v` and `npm -v`.
- **Chromium fails to launch / missing executable:** run `make setup` (or `npm run setup`) in the project root.
- **Port `5173` or `3001` is already in use:** close the conflicting process and restart.
- **Sign out or reset profile:** sign out directly inside the Facebook Chromium window, or stop the app and delete `browser-data`.

## Project Structure

```text
fb-posting-assistant/
├── client/          # React + TypeScript + Vite
├── server/          # Express + Playwright
├── browser-data/    # Auto-generated Chromium profile (gitignored)
├── LICENSE          # MIT License
├── Makefile
├── package.json
└── README.md
```

The backend binds strictly to `127.0.0.1` so the local helper is never exposed to your LAN.

## License

MIT License — see [LICENSE](LICENSE).

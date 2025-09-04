# Flappy Bat

A lightweight Flappy Bird–style game featuring a black bat, written in vanilla HTML/CSS/JS and rendered on `<canvas>`.

## Features
- Sky‑blue background with parallax clouds
- Smooth bat physics and wing animation
- Randomized pipes, collisions, scoring, and best score persistence
- Mobile/desktop input: tap, click, or press Space/Up/W

## Project Structure
- `index.html` — Canvas, overlay UI, HUD
- `styles.css` — Layout and visuals
- `main.js` — Game loop, rendering, physics, pipes, input

## Run Locally
- Option 1: Double‑click `index.html` to open in a browser.
- Option 2: Serve the folder (for consistent behavior across browsers):
  - `npx serve .` (or any static server)
  - Open the printed `http://localhost:3000` link

## Deploy to Vercel (recommended)
You can deploy either via the Vercel Dashboard (from Git) or the CLI.

### Option A — Dashboard (from Git)
1. Push this folder to a GitHub/GitLab/Bitbucket repo.
2. Go to https://vercel.com/new and import the repo.
3. Framework preset: “Other”.
4. Build & Output settings:
   - Build Command: `None`
   - Output Directory: `.` (root)
5. Deploy. After a minute, you’ll get a URL like `https://<project>.vercel.app/`.

### Option B — Vercel CLI
1. Install the CLI: `npm i -g vercel`
2. From the project folder, run: `vercel`
   - When prompted:
     - “Link to existing project?” → No
     - “Which scope?” → Choose your team/user
     - “Link folder …?” → Yes
     - “Framework preset” → Other
     - “Build command” → Leave empty
     - “Output directory” → `.`
3. Promote to production: `vercel --prod`
4. Your production URL will be printed (e.g., `https://<project>.vercel.app`).

## Customization
- Difficulty: edit `SCROLL_SPEED`, `PIPE_GAP_MIN`, `PIPE_GAP_MAX` in `main.js`.
- Canvas size: change the `width`/`height` attributes in `index.html` and the CSS sizing for `canvas#game`.

## License
MIT


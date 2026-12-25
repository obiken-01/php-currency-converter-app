# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Home page (`/`)

`src/components/home/` is a dashboard over the other tools. Each tile reads what its tool already
keeps in the browser, and refreshes rates and the forecast when online. The Work tile loads hours
and tasks only when signed in. The note tile shows the note pinned on `/notes`, or the last edited.

## Everyday tools

The home page opens five public tools that have no tab of their own. Each loads when first opened and keeps its data in the
browser; no sign-in and no change to the API.

| Page | Folder | Notes |
| --- | --- | --- |
| `/weather` | `src/components/weather/` | Forecast from [Open-Meteo](https://open-meteo.com/), free for non-commercial use, no key. Sends a position rounded to about 1 km. The map to pin a place uses `leaflet` with OpenStreetMap's tiles. The name of a pin or of the current location comes from [OpenStreetMap's Nominatim](https://operations.osmfoundation.org/policies/nominatim/), once per pick. The last forecast is kept for offline use. |
| `/notes` | `src/components/notes/` | Notes and checklists in `localStorage`. |
| `/qr` | `src/components/qr/` | Makes codes with `uqr`, reads them with `jsqr`. |
| `/pdf` | `src/components/scan/` | Straightens photos and writes a PDF on the device. Nothing is uploaded or kept. |
| `/units` | `src/components/units/` | Unit tables and conversion. |

To add a tool, give it a route in `src/App.jsx`, a way in on the home page, and add its path to
`HOME_TOOLS` in `src/components/common/TopMenu.jsx`.

## Studio (`/work/studio`)

Studio is a private page in the Work area that turns clips, photos and one song into a
beat-synced video. The page uploads the files, asks for a draft cut, and has it rendered by a
separate service, [studio-render](https://github.com/obiken-01/studio-render), which holds the
API reference.

A switch at the top picks the mode. **Music edit** has four steps:

1. **Upload.** Files go up in chunks and resume after a dropped connection or a reload.
2. **Options.** Aspect (9:16, 16:9, 4:5), pace, length, music or silent, and an optional template.
3. **Draft.** A cut on the beat. Reshuffle for another one, swap a clip, skip a slot, or save the
   timings as a template (kept in this browser's `localStorage`).
4. **Render.** Best quality or a smaller file (about half the size), progress, then Download. The server deletes the video 15 minutes after a download
   and the uploads after the service's time limit.

**Join clips** needs no song: upload one or more videos, arrange or untick them, and render. Every
video plays in full with its own sound (or muted), and the outro plays over the last 6 seconds or,
if chosen, after the video ends.
The shape follows the first video, and videos of another shape get black bars instead of a crop.
It needs a render service that knows `audioMode: "clips"`, so deploy studio-render first.
The smaller file needs one that knows `quality`; it has the same place in both modes.

### Who sees it

The Studio tab only appears for Work users the render service allows
(`STUDIO_ALLOWED_USER_IDS` on that service). Everyone else sees no tab, and opening the URL
directly shows "Studio is private." If the service cannot be reached, the page says so and offers
Try again; a browser that was allowed before keeps the tab meanwhile.

### Configuration

| Variable | Purpose |
| --- | --- |
| `VITE_STUDIO_URL` | Base URL of the render service, for example `https://studio.example.com`. Baked in at build time. |

In a production build without `VITE_STUDIO_URL`, Studio is switched off: no request is sent and
the tab never shows. In development it falls back to `http://localhost:8000`.

For the deployed site, `VITE_STUDIO_URL` is set in Netlify (Site configuration, Environment
variables). It is read at build time, so a change needs a new deploy. The render service's
`CORS_ALLOWED_ORIGINS` must contain `https://tools.ralphalcaide.com`, or the browser blocks every
Studio request.

### Running it locally

1. Start the render service (see its README) with `CORS_ALLOWED_ORIGINS=http://localhost:5173`,
   the same `JWT_*` values as the API you sign in against, and your Work user id in
   `STUDIO_ALLOWED_USER_IDS`.
2. `npm run dev`, sign in at `/work/login`, and open `/work/studio`.

### Code

Everything lives in `src/work/studio/`. The page itself (the steps, the uploader, the state) is
loaded only when it is opened. The small HTTP client and the access check (`studioApi.js`,
`useStudioSession.js`) are in the main bundle, because the Work navigation asks whether to show
the tab.

| File | What it does |
| --- | --- |
| `studioApi.js` | HTTP client for the render service; shares the Work login token and its refresh. |
| `useStudioSession.js` | Asks the service whether this user may use Studio. |
| `upload/chunks.js` | Chunked, resumable uploader. |
| `upload/uploadQueue.js` | Runs at most two file uploads at a time. |
| `studioState.js` | The page's state and rules, as a pure reducer. |
| `clips.js` | Join clips: the order of the videos and the edit list they make. |
| `templates.js`, `slotEdits.js` | Templates and slot-by-slot edits of a draft. |
| `useStudio.js`, `StudioPage.jsx`, `components/` | Side effects and the step components. |

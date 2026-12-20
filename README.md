# Aadhityaa · portfolio and freelance site

A plain static website: no build step, no installs. Open `index.html` in a browser to see it.

## Folders
- `index.html` – the page and its section text
- `js/content.js` – email, Instagram ids, photo and sketch lists, commission services and steps. **Edit this first.**
- `js/main.js` – the 3D scroll effect, galleries, image viewer and contact form
- `css/style.css` – colours, fonts and layout
- `img/photo`, `img/captures` – your full-size drop folders (not uploaded to GitHub). The site uses resized copies in `img/web/photo` and `img/web/captures`.
- `img/charcoal` – sketches.
- `js/captures.js` – the Captures timeline list, newest first, built from the dated file names (`2018.09.27-2.jpg` shows as 27 Sep 2018).
- `movies/` – the movie collection page (its tab is hidden for now: remove `hidden` from the movies section in `index.html` to bring it back). Each movie website can live in its own folder here, e.g. `movies/my-movie/`, so everything stays under one domain.

## Add photos
Drop full-size files into `img/photo` or `img/captures` (dated names), then ask Claude to refresh the images. Sketches go in `img/charcoal` with a line in `js/content.js`.

## How the 3D scroll works
Each section is a full-screen layer placed deeper and deeper in 3D space. Scrolling moves the camera forward, so the current section zooms past you and the next one zooms in. Visitors who turn on "reduce motion" get a normal stacked page instead.

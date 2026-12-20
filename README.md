# Aadhityaa · portfolio and freelance site

A plain static website: no build step, no installs. Open `index.html` in a browser to see it.

## Folders
- `index.html` – the page and its section text
- `js/content.js` – email, Instagram ids, sketch list, commission services and steps. **Edit this first.**
- `js/photos.js`, `js/captures.js` – photo and Captures lists, made by `update-site.bat` (don't edit by hand)
- `js/main.js` – the 3D scroll effect, galleries, image viewer and contact form
- `css/style.css` – colours, fonts and layout
- `img/photo`, `img/captures` – your full-size drop folders (not uploaded to GitHub). The site uses resized copies in `img/web/photo` and `img/web/captures`.
- `img/charcoal` – sketches.
- `movies/` – the movie collection page (its tab is hidden for now: remove `hidden` from the movies section in `index.html` to bring it back). Each movie website can live in its own folder here, e.g. `movies/my-movie/`, so everything stays under one domain.

## Add photos
1. Drop full-size JPG or PNG files into `img/photo`, or into `img/captures` named by date (`2024.05.18.jpg`, `2024.05.18-2.jpg`).
2. Double-click `update-site.bat`. It makes web-size copies and updates the lists.
3. In GitHub Desktop: write a summary, click **Commit to main**, then **Push origin**.

To remove a photo, delete it from `img/web/photo` or `img/web/captures` (and from the drop folder), then run `update-site.bat` again. Sketches go in `img/charcoal` with a line in `js/content.js`.

## How the 3D scroll works
Each section is a full-screen layer placed deeper and deeper in 3D space. Scrolling moves the camera forward, so the current section zooms past you and the next one zooms in. Visitors who turn on "reduce motion" get a normal stacked page instead.

## The Movies Hub
`movies/hub/` is the movie collection page (the "The Movies Hub" tab). Its list comes from your movies spreadsheet (`Movies List for website*.ods` in this folder, which stays on your computer):
1. Update the spreadsheet as usual. Only rows with "Nokio Update?" = Done are shown.
2. Double-click `update-movies.bat`. It reads the spreadsheet (never changes it), fetches posters for new titles from Nokio and rewrites `movies/hub/movies.js`.
3. In GitHub Desktop: **Commit to main**, then **Push origin**.

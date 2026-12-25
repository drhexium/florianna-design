# Florianna Nikolopoulou, website: the render version

The sketch version with AI-edited architectural images. It is complete on its own.

Plain HTML, CSS and JavaScript. There is nothing to build: upload the folder to any web host. To look at it on your computer, run `python -m http.server` in this folder and open http://localhost:8000.

- `content.js`: all text in English and Greek, plus the project list. Edit this to change words, add projects or swap photos.
- `assets/img/`: each photo as `name.webp` (large pictures and the opening) and `name-s.webp` (thumbnails, small cards and phones).
- `assets/draw/`: the line drawing of each photo, as `name.svg`. The main outlines are listed in `tools/lines.txt`.
- `sketch.js`: draws the lines, then lets the photo soak in, each time a picture comes into view.
- `app.js`: the opening, the projects and the contact message.

## Adding a photo

1. Save it as `assets/img/name.webp` (1250 px or more on the long side) and `assets/img/name-s.webp` (720 px).
2. List its main lines in `tools/lines.txt` (15 to 40 is plenty: walls, openings, beams, counters), then run `python tools/draw.py name`. The tool moves each line onto the real edge. It needs `pip install numpy opencv-contrib-python-headless pillow`. Add `--check folder` to see the lines on top of the photo.
3. In `content.js`, add the name to a project's `photos` and its width / height to `RATIO`.

Fonts load from Google Fonts. Host the font files with the site if you want no third-party requests.

## Photos and logo

All 25 images were edited with AI from the original photographs to simplify styling and balance lighting. Some views were extended for the opening sequence. Architectural details, furniture and exterior views can differ from the originals in the other two versions of the site.

The photos, the logo and the project names belong to Florianna Nikolopoulou and their respective owners. They are not licensed for reuse.

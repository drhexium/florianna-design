# Florianna Nikolopoulou, website: the render version

The sketch version with pictures rebuilt in 3D. It is complete on its own: nothing here is shared with the other version.

Plain HTML, CSS and JavaScript. There is nothing to build: upload the folder to any web host. To look at it on your computer, run `python -m http.server` in this folder and open http://localhost:8000.

- `content.js`: all text in English and Greek, plus the project list. Edit this to change words, add projects or swap photos.
- `assets/img/`: each photo as `name.webp` (large) and `name-s.webp` (small).
- `assets/draw/`: the line drawing of each photo, as `name.svg`. Only the main architectural lines, listed by hand in `tools/lines.txt`.
- `sketch.js`: draws the lines, then lets the photo soak in.
- `app.js`: the opening, the projects and the contact message.

## Adding a photo

1. Save it as `assets/img/name.webp` (about 1900 px on the long side) and `assets/img/name-s.webp` (720 px).
2. List its main lines in `tools/lines.txt` (15 to 40 is plenty: walls, openings, beams, counters), then run `python tools/draw.py name`. The tool moves each line onto the real edge. It needs `pip install numpy opencv-contrib-python-headless pillow`. Add `--check folder` to see the lines on top of the photo.
3. In `content.js`, add the name to a project's `photos` and its width / height to `RATIO`.

Fonts load from Google Fonts. Host the font files with the site if you want no third-party requests.

## Photos and logo

All 25 pictures are 3D recreations made in Blender from the original photos: the same rooms and signature pieces, without the clutter. Views through windows and small objects are invented. The original photos are in the other two versions of the site.

The photos, the logo and the project names belong to Florianna Nikolopoulou and their respective owners. They are not licensed for reuse.

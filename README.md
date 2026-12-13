# Long Tran — Portfolio

Personal portfolio hosted at [https://longtm101898.github.io/](https://longtm101898.github.io/).

## Files

- `index.html`: the classic portfolio, including its styles and the theme toggle script.
- `explore/`: Long Station, the optional interactive portfolio. Its HTML and poster work without JavaScript or WebGL.
- `Long-Tran-CV.pdf`: the downloadable CV linked from the page.
- `fonts/`: the self-hosted Atkinson Hyperlegible Next font (latin subset) and its OFL licence.
- `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`: site icons.
- `og-image.png`: the 1200x630 preview image used when the link is shared.
- `404.html`: the page GitHub Pages shows for any address that does not exist.
- `robots.txt`, `sitemap.xml`: tell search engines the site can be indexed and list the classic portfolio.
- `.nojekyll`: serves the files directly without Jekyll processing.

## Local preview

Run `python3 -m http.server 8000` from this directory. Open <http://localhost:8000/> for the classic portfolio, or <http://localhost:8000/explore/> for Long Station. There is no build step.

Long Station keeps its station content in HTML. The module adds the 3D view and camera poses for the station links; the classic portfolio does not load the module. The renderer is [vendored locally](explore/THIRD_PARTY_NOTICES.md). Keep the two Three.js files on the same release when updating them.

Before publishing an update to Long Station, check:

- The classic home page, case and CV links still work and make no requests to `/explore/` until selected.
- All three routes work by click, touch and keyboard, including a direct URL and browser Back/Forward.
- List view, JavaScript disabled, unavailable WebGL and reduced motion all leave the station links and CV accessible.
- The 3D scene draws on a phone and desktop, with no horizontal overflow and no extra network origin.

## Deployment

GitHub Pages publishes the root directory (`/`) of the `main` branch.
In repository **Settings → Pages**, the source is **Deploy from a branch**, with **main** and **/(root)** selected.

Open a PR targeting `main` for review. A merge to `main` updates the live portfolio automatically; check [Actions](https://github.com/longtm101898/longtm101898.github.io/actions) and smoke-test both the home page and `/explore/`.

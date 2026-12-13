# Long Tran — Portfolio

Personal portfolio hosted at [https://longtm101898.github.io/](https://longtm101898.github.io/).

## Files

- `index.html`: the classic portfolio, including its styles and the theme toggle script.
- `explore/`: **A Ride with Long**, a short interactive introduction to Long's life and interests. The train uses CSS 3D; there is no WebGL, build step, or third-party script.
- `Long-Tran-CV.pdf`: the downloadable CV linked from the page.
- `fonts/`: the self-hosted Atkinson Hyperlegible Next font (latin subset) and its OFL licence.
- `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`: site icons.
- `og-image.png`: the 1200x630 preview image used when the link is shared.
- `404.html`: the page GitHub Pages shows for any address that does not exist.
- `robots.txt`, `sitemap.xml`: tell search engines the site can be indexed and list the classic portfolio.
- `.nojekyll`: serves the files directly without Jekyll processing.

## Local preview

Run `python3 -m http.server 8000` from this directory. Open <http://localhost:8000/> for the classic portfolio, or <http://localhost:8000/explore/> for the ride. There is no build step.

The route links advance the CSS 3D train and reveal a short story immediately. A stop can be selected any time; new scenery blends from the current frame around the midpoint of the train's travel, and the arrival light follows when it stops. A reserved scrollbar gutter keeps the scene steady where supported. Nothing animates while waiting at a platform. Read all stops hides the train and remembers that tab's preference. All four stories and their native links remain available with JavaScript disabled.

Before publishing a ride update, check:

- The classic home page, case, CV and Contact links still work and do not fetch the ride until visitors follow its link.
- All four stops work by pointer and keyboard, and direct links plus Back/Forward restore the right stop. Older links to #overview, #work, #lab and #outside-work still resolve.
- The reading view and no-JavaScript view leave all four stories readable. Reduce Motion and unsupported animation APIs switch without motion.
- The scene draws with its same-origin atlas on a phone and desktop, without horizontal overflow or external runtime requests.

## Deployment

GitHub Pages publishes the root directory (`/`) of the `main` branch.
In repository **Settings → Pages**, the source is **Deploy from a branch**, with **main** and **/(root)** selected.

Open a PR targeting `main` for review. A merge to `main` updates the live portfolio automatically; check [Actions](https://github.com/longtm101898/longtm101898.github.io/actions) and smoke-test both the home page and `/explore/`.

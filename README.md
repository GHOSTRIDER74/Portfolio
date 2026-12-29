# Portfolio

Plain HTML, CSS and JavaScript. Open `index.html` to view it. There is nothing to install or build.

## Run it on your computer

Double-click `start-website.bat`, then go to http://localhost:5500. Keep the window open while you use the site. This needs Python.

## Change the colours

Open `settings.js` and set `theme` to `"orange"`, `"green"`, `"orange-on-black"` or `"green-on-black"`. To add a theme, copy a line under `themes` and change its two colours. The layout and text colours adjust on their own. To preview a theme first, add `?theme=green` to the page address.

The same file holds your photo, email, LinkedIn, GitHub, LeetCode, Codeforces and resume links.

## Change the text

Edit `index.html`. The cursors build any element with a `data-by` attribute.

## Put it online

Every push to `main` publishes the site to https://ghostrider74.github.io/Portfolio/ through GitHub Actions (`.github/workflows/deploy.yml`). In the repository, Settings, Pages, Source must be set to GitHub Actions.

Keep any resume that shows your phone number in `private/`, which is never uploaded.

## Credits

Fonts: Anybody and Atkinson Hyperlegible Next (SIL Open Font License, in `fonts/`). Coffee photo: Rachel Michetti (CC0). Digit training data: MNIST. Dish data: the Twiggy Genie contest dataset, which is made up.

# Homepage of Junjie Shen

A small static site built with [Hugo](https://gohugo.io/) and nothing else: no theme, no Node.
Templates, styles and scripts are all in this folder.

## Look at it, build it

    hugo server          # preview at http://localhost:1313, reloads on every change
    hugo                 # writes the finished site to public/

Hugo 0.162 (extended) is what it was written with.

## Change the content

| To change | Edit |
|---|---|
| Name, role, affiliations, bio, interests, e-mail | `data/me.yaml` |
| Portrait | `assets/media/me.jpeg` |
| Headings of the home page's blocks, the text over the model | `content/_index.md` |
| A research project | `content/research/<name>/index.md` |
| A publication | `content/publications/<name>/index.md` |
| Menu bar | `menus` in `hugo.yaml` |
| Footer line | `layouts/_partials/footer.html`, name in `hugo.yaml` |

**A new research project**: copy one of the folders in `content/research/`, edit `index.md`,
replace `featured.png`. The card shows `title`, `summary`, `card_tags` (filled tags),
`results` (pale chips) and `links`; cards are ordered by `date`, newest first. The cover is a
3:2 picture; the card shows the middle 74 % of its height under a dark gradient.

**A new publication**: copy the folder in `content/publications/`, edit `index.md`, replace
`featured.jpg` and `cite.bib`. Papers are numbered by date, [1] being the oldest, so a new
paper gets the next number and the old numbers stay. References to a paper name its folder
(`model.cite.paper` in `content/_index.md`, `paper:` under `results` of a research page) and
show its number by themselves.

## Where things are

    hugo.yaml                 site address, title, menu
    data/me.yaml              the profile
    content/                  the pages, in Markdown
    layouts/                  templates
      baseof.html             the shell of every page
      home.html               the home page: the four blocks of _partials/home/
      page.html               a research project's page
      publications/page.html  a publication's page
      _partials/              menu bar, footer, card, publication row, icons, ...
    assets/css/base.css       colours, type, menu bar, footer, the pages that are not the home page
    assets/css/site.css       the home page's blocks, the glass look, one block per screen
    assets/css/foil-predictor.css   the model
    assets/js/site.js         light / dark, folded menu, cite dialog
    assets/js/paging.js       one block per screen: wheel, keys, drag, glide
    assets/js/foil-*.js       the model: coefficients (generated), model, interface
    tools/                    scripts that made the generated files and pictures

## The typeface

Noto Serif, served from the site itself: the font files are in `static/fonts/` (with their
licence, `OFL.txt`) and are declared at the top of `assets/css/base.css`. No font is loaded
from another site.

## The colours

The swatches are variables at the top of `assets/css/base.css`, with the night colours right
under them. The background picture exists twice, by day and by night; both come from
`tools/make_kh_background.js`.

## Publishing

`.github/workflows/pages.yml` builds and publishes the site on GitHub Pages at every push to
`main`. `baseURL` in `hugo.yaml` is the site's address.

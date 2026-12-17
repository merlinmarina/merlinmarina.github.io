# Merlin Marina

Quality Care For Every Fin And Feather — a static landing page for Merlin Marina, your trusted source for premium aquarium essentials, vibrant fishes, love birds, parrots, and accessories.

Built with HTML, CSS, and JavaScript. Ready for GitHub Pages.

## Quick Start

```bash
make serve
```

Open http://localhost:8000

## GitHub Pages Deployment

1. Push to GitHub
2. In repo Settings > Pages, deploy from `main` branch `/` root
3. Site will be at `https://<username>.github.io/merlinmarina/`

## Structure

```
├── index.html         # Main landing page
├── products.html      # Public product catalog (reads data/products.json)
├── css/               # style.css, catalog.css
├── js/                # main.js, catalog.js
├── data/products.json # Product database
└── assets/            # Images (product images in assets/products/)
```


## Products and WhatsApp catalog come from the shop admin

The shop admin (https://admin.merlinmarina.workers.dev, linked in the footer)
is the only place to change products, prices and stock. `scripts/sync_from_admin.mjs`
reads what is online there and writes `data/products.json` (this website),
`whatsapp_feed.csv` and `whatsapp/img/` (the WhatsApp catalog, read daily by Meta).
The GitHub Action in `.github/workflows/pages.yml` runs it on every push, every
30 minutes, and on demand (Actions → "Sync from shop admin and deploy" → Run workflow).
Don't edit `data/products.json` or the feed by hand – the next sync overwrites them.

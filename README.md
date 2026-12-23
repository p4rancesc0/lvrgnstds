# lvrgnstds

Playful learning tools for kids who learn their own way.

Small browser games that turn reading and maths practice into something closer to an old-school arcade.
The games are in Italian. They target iPad, Android Chrome and Windows Chrome.

## Games

| Game | Folder | What it trains |
|---|---|---|
| Reading (4 visual themes) | `games/reading/` | A word appears, disappears, and the player writes or says it |
| Il Giro delle Tabelline | `games/times-tables/` | Times tables on a dice-and-castle board, 1 or 2 players |

The landing page asks for the player's name and the games greet the player with it.
The name is stored only in the browser (`shared/player.js`). There are no accounts and no tracking.

## Run it locally

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000/>.

## Publish it

Plain static files, no build step. All links are relative, so the site works from a domain root and from a sub-path.

- **Netlify:** connect the repo. `netlify.toml` already sets the publish folder.
- **GitHub Pages:** Settings, Pages, Deploy from a branch, `main`, `/ (root)`.

## Tests

```bash
cd tests
npm install
npx playwright install chromium
npm test
```

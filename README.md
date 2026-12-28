# lvrgnstds

Playful learning tools for kids who learn their own way.

Small browser games that make kids want to practise reading and maths.
The site is in Italian and in English. It targets iPad, Android Chrome and Windows Chrome.

**[▶ Play](https://p4rancesc0.github.io/lvrgnstds/)**: free, no ads, no accounts, nothing to install.

## How it works

The player writes a name and picks a game and one of four worlds. In the reading game a word flashes, disappears, and the player says it or writes it:

| 1. Choose | 2. Look | 3. Say it | or write it | 4. See how it went |
|---|---|---|---|---|
| <img src="docs/1-choose.webp" width="180" alt="The settings: how to answer, how many words, level, category and time on the screen"> | <img src="docs/2-look.webp" width="180" alt="The word SUN on the screen, with a bar that shows the time left"> | <img src="docs/3-say.webp" width="180" alt="Three empty boxes, and a green microphone that listens"> | <img src="docs/4-write.webp" width="180" alt="Three boxes, two of them filled with S and U, and a drawn keyboard"> | <img src="docs/5-result.webp" width="180" alt="The final screen: 10 out of 10, a trophy and five stars"> |
| Voice or keyboard, level, and a time from 5 seconds to a tenth of a second | The word is there for exactly that time | The microphone listens, the game shows what it understood | Letter by letter, on the screen or on a real keyboard | Score, stars and a song that fits the result |

The other games, and the page for grown-ups:

| Letters and syllables | Times Table Trail | The page for grown-ups |
|---|---|---|
| <img src="lang/en/about/syllables.webp" width="280" alt="Four empty boxes and a keyboard with six letters: C H I P S Z"> | <img src="lang/en/about/tables.webp" width="280" alt="A path of 64 squares up to a castle, and a multiplication to answer"> | <img src="lang/en/about/grown.webp" width="280" alt="Charts with the right words day by day, with invented data"> |
| SHIP or CHIP? Letters and syllables that are easy to mix up | Roll the die, answer and race to the castle | Which words and sounds are hard, and how they go over time ([example](https://p4rancesc0.github.io/lvrgnstds/grown-ups/?example)) |

<details><summary>The page where a player picks a game</summary><br><img src="docs/landing.webp" width="480" alt="The landing page with the three games and the four worlds"></details>

## Games

| Game | Folder | What it trains |
|---|---|---|
| Reading (4 visual themes) | `games/reading/` | A word appears, disappears, and the player writes or says it |
| Letters and syllables | `games/syllables/` | Vowels and syllables that look or sound alike (CHI, CI, GHI, GI, in English SHIP, CHIP). They flash and disappear, then the player says them or writes them with a mini keyboard of six letters. Same four worlds and same code as the reading game: `tools/syllable_pages.py` makes the pages. `mic-test.html` shows what the microphone of a device understands |
| Il Giro delle Tabelline (Times Table Trail) | `games/times-tables/` | Times tables on a dice-and-castle board, 1 or 2 players |

The landing page asks for the player's name and favourite cheer, and the games use both.
They are stored only in the browser (`shared/player.js`). There are no accounts and no tracking.

## The microphone

The voice is the heart of the reading game and of the syllables: the player reads the word and says it, and the device has to understand it.

| It listens | It shows what it understood |
|---|---|
| <img src="docs/3-say.webp" width="380" alt="Three empty boxes, a green microphone and the text: SPEAK!"> | <img src="docs/mic-heard.webp" width="380" alt="The boxes filled with S, U and N, and the text: I heard SUN, tap CONFIRM or try again"> |

- The word disappears, the player taps the microphone and says it. The button turns green only when the browser says that it is really listening, never before.
- Then the game shows the word it understood. The player confirms it or says it again. When nothing was understood, the player just tries again: that is not a mistake.
- The recognition is the one of the browser, in the language of the site (`shared/mic.js`). It gives up to five guesses, and the answer is right when one of them is the word. Words that sound the same count too (SEE for SEA), and syllables are compared by their sound (`games/syllables/hear.js`).
- "TRY THE MICROPHONE" in the settings finds problems before the game. When a permission is missing, it says where to switch it on.
- While answering, a button switches between microphone and keyboard, for the same word. Without speech recognition in the browser, the keyboard is still there.
- The device never talks to the player.
- Where the voice may go: see [Privacy](#privacy). Known problem: Chrome on a computer misses some very short English words ([#70](https://github.com/p4rancesc0/lvrgnstds/issues/70)).

## The page for grown-ups

`grown-ups/` shows how the reading game and the syllables go, one at a time: the words that go wrong most often and what was written instead, the kinds of mistakes, which syllables are mixed up,
keyboard and microphone apart, right answers by exposure time and by syllables per second. It opens from the landing page with a press of 3 seconds.

- The reading game shows a word for exactly the chosen time and measures it (`games/reading/flash.js`). Every answer is written to a database inside the browser (`shared/results.js`).
- The game uses these answers to choose the next words (`games/reading/choose.js`): a few difficult ones, more when it goes well, always with random and easy ones.
- Nothing leaves the device by itself. A grown-up can send the results as a file and open it on another device. The games of both are merged, and none counts twice.
- The numbers help to see progress. They are not a clinical test.

### See it with data in it

Add `?example` to the address, or tap "Guarda un esempio" at the top of the page:

- live: <https://p4rancesc0.github.io/lvrgnstds/grown-ups/?example>
- on your computer: <http://localhost:8000/grown-ups/?example> (see "Run it locally")

The page fills with 100 invented games (60 with words, 40 with syllables) of a player called ESEMPIO, played on two devices in the last 80 days (`grown-ups/example.js`).
A note at the top says that it is an example. The real games of the browser are neither read nor changed, and nothing is saved:
sending, merging and deleting are switched off. "Torna alle partite vere" goes back.

## Languages

The language is chosen on the landing page, for the whole site: an English page always comes with English words and an English microphone.
The first visit takes the language of the browser. Every saved game says its language, and the results of two languages are never mixed.

Everything that depends on the language is in one folder per language: `lang/it/` is Italian, `lang/en/` English.

| File in the folder | What it holds |
|---|---|
| `shared.js`, `microphone.js` | Cheers, and what the pages say about the microphone |
| `landing.js`, `reading.js`, `times-tables.js`, `grown-ups.js` | The texts of each part |
| `words.js` | The words of the reading game, by category and level |
| `syllables.js` | The letters and syllables, how they sound, and the texts that differ from the reading game |
| `rules.js` | How words are divided into syllables, which sounds are hard, and which letters are easily mixed up |
| `example.js` | The words and mistakes of the invented player |

`shared/lang.js` explains how a page asks for a text. `node tests/lang_review.js` finds texts that are missing, that nobody uses, or that were written into a page or a script.

A new language gets its own words, not translated ones: a word that is easy to read in one language can be hard in another.
The English levels are three letters (CAT), one syllable (SHIP), and longer words or silent letters (RABBIT, KNIGHT).
The same goes for the syllables: an open syllable such as BA has no single sound in English, so the English ones are short words that sound like they are written (BAD, SHIP, STRAP).

To add a language: copy `lang/en/`, translate the texts, choose the words, write the rules, and load the new files next to the English ones in the pages.

## Privacy

- No accounts, no cookies, no advertising, no statistics about visitors.
- The player's name and the results are kept in the browser of the device, and nowhere else. They leave it only when a grown-up saves or sends the file on the page for grown-ups.
- No page loads anything from another site. The fonts, Press Start 2P and Nunito, are in `shared/font/` and `games/times-tables/font/` with their licenses (SIL Open Font License 1.1).
- The microphone opens only after a tap, and closes after every word. The site does not record or keep the voice (in Chrome on a computer it waits in the memory of the page for a few tenths of a second, see `shared/mic-start.js`), but it needs the speech recognition of the browser (`shared/mic.js`),
  and depending on the device the browser may send the voice to Apple or Google. The games say so in the settings, below the choice of the voice. With the keyboard nothing is sent.
- The name is not in the titles of the pages, because a browser may copy its history to an account. Automatic translation is switched off: it would send the page to a translation service, and change the words of the games.
- The site is on GitHub Pages. Like every web server, it sees the IP address of who opens a page, and GitHub keeps it for security.

`tests/privacy_review.js` checks these promises.

## Pictures

The pictures of this page (`docs/`) and of the landing page (`lang/<language>/about/`) are taken from the real pages, with an invented player:
`node tests/pictures.js` takes them again when a game looks different. A new language gets its own ones.

## Run it locally

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000/>.

## Publish it

Plain static files, no build step. All links are relative, so the site works from a domain root and from a sub-path.

- **Netlify:** connect the repo. `netlify.toml` already sets the publish folder.
- **GitHub Pages:** Settings, Pages, Deploy from a branch, `main`, `/ (root)`.

## Versions and releases

The landing page and each game have their own `x.y.z` version, shown on their pages:
`x` is a big change in how it plays, `y` is something new, `z` is a fix.
`CHANGELOG.md` lists what changed. Each version has a git tag such as `reading-v1.2.0`.

```bash
python3 tools/release.py bump reading 1.3.0   # then describe it in CHANGELOG.md and commit
python3 tools/release.py                      # check that everything matches
python3 tools/release.py publish              # tag, create the GitHub release, then push main
```

A file in `shared/` or `lang/` belongs to every part that uses it, so changing it means a new version for each of them.

To go back to an older version of a game:

```bash
git checkout reading-v1.9.3 -- games/reading shared lang
```

Versions before 1.9.3 have no `lang` folder. Then give it a new version and publish it.

## How a change goes online

1. Open an issue that says what is wrong or what is missing.
2. Work on a branch that starts with the issue number, such as `12-louder-jingle`.
3. Give the changed parts a new version, describe it in `CHANGELOG.md`, and run the tests.
4. Push the branch and open a pull request with `Closes #12` in its text.
5. Bring the branch into `main` and publish:

```bash
git switch main
git merge --ff-only 12-louder-jingle
python3 tools/release.py publish
```

`publish` refuses a change without an open pull request. When `main` arrives on GitHub, the pull request
becomes merged and the issue closes. Do not use the merge button: it would go online without the tag and the release.

## Tests

```bash
cd tests
npm install
npx playwright install chromium
npm test
```

iPad browsers all use WebKit. To run the reading checks in that engine too:

```bash
npx playwright install webkit
BROWSER=webkit npm run test:reading
SITE_LANG=en npm run test:reading      # layout and word lists in English
```

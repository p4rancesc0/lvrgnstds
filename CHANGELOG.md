# Changelog

Each part has its own version. The git tag is `<part>-v<version>`.

## landing 1.7.0 (2026-12-29)
- Drawn icons instead of emoji: the little alien, the fox, the die, the castle, the lock and the pencil look the same on every device.

## reading 1.11.0 (2026-12-29)
- Drawn icons, in the look of each world, now also for the ways to answer, the titles of the settings, the time, the home button, the first screen, the messages of the game and of the final screen. Until now every device drew them differently.
- The keyboard on the screen has a new icon: a finger that taps.
- The game itself has not changed.

## syllables 1.2.0 (2026-12-29)
- The same drawn icons as in the reading game.

## times-tables 2.3.0 (2026-12-29)
- Drawn icons instead of emoji in the rules, the hints and the messages. The rules of the game have not changed.

## landing 1.6.0 (2026-12-29)
- A link to the site shows a picture in a chat or an email: a word of the reading game and the green microphone.

## landing 1.5.0 (2026-12-28)
- Parents and teachers find an explanation below the first screen: what the site is, the three games, the microphone and the page for grown-ups with a picture of each, what it costs, where it works and what happens to the data. In Italian and in English.
- Who already has a name still goes straight to the games.

## reading 1.10.2 (2026-12-28)
- Chrome on a computer understands short words such as PAD and SAD much better. It closed the microphone too early when the player waited a moment before speaking: now every word reaches it at the right time.
- Nothing changes on phones and on the iPad.

## syllables 1.1.2 (2026-12-28)
- The same change as in the reading game, also on the page to test the microphone.

## landing 1.4.2 (2026-12-28)
- The first page says exactly what stays on this device: the name and the results.
- The fonts are part of the site now: no page asks Google or any other site for something. It looks the same as before.
- The browser no longer offers to translate the page: that would send it to a translation service, and change the words of the games.

## reading 1.10.1 (2026-12-28)
- Who chooses the voice reads in the settings that the browser may send it to Apple or Google to understand it.
- The name of the player is no longer in the title of the browser tab, because a browser may copy its history to an account. It is still on the screen and below the icon on the home screen.
- The fonts are part of the site now: no page asks Google or any other site for something. It looks the same as before.
- The browser no longer offers to translate the page: that would send it to a translation service, and change the words of the games.

## syllables 1.1.1 (2026-12-28)
- The same changes as in the reading game, also on the page to test the microphone.

## grown-ups 1.7.2 (2026-12-28)
- The browser no longer offers to translate the page: that would send it to a translation service, and change the words of the games.

## times-tables 2.2.1 (2026-12-28)
- The browser no longer offers to translate the page: that would send it to a translation service, and change the words of the games.

## landing 1.4.1 (2026-12-28)
- Two worlds have a new name: GBOY and SNS. They are the same worlds as before.

## grown-ups 1.7.1 (2026-12-28)
- The new names of the two worlds, GBOY and SNS, also for the games of the past and in the table for Excel.

## landing 1.4.0 (2026-12-27)
- The whole site in English too. Two buttons at the bottom, Italiano and English, change everything at once: texts, words and microphone. The choice is remembered.
- The first visit takes the language of the browser. Who already plays stays in Italian.
- English has its own cheers: Awesome, Well done, You rock.

## reading 1.10.0 (2026-12-27)
- In English: 394 English words with their own three levels, and the microphone listens in English. Words that sound the same count as right: a microphone writes SEE for SEA.
- The choice of the words never mixes two languages, not even PIZZA.
- On small phones the button for the microphone no longer sticks out of its card.

## grown-ups 1.7.0 (2026-12-27)
- In English, with English rules for syllables, sounds and mistakes, and an example with English words and syllables.
- The page shows the games in its own language. When there are games in another one, a button leads to them. A saved file always holds all of them.

## times-tables 2.2.0 (2026-12-27)
- In English: Times Table Trail.

## syllables 1.1.0 (2026-12-27)
- In English too: 225 vowels and syllables of its own, in six categories and three levels. They are short words that sound like they are written: BAD and PAD, HAT and HOT, SHIP and CHIP, CRAB and GRAB, STRAP and TRAP.
- As in Italian, syllables that can be mistaken for each other have the same letters on the mini keyboard.
- The microphone listens in English and the sound counts: KNOT is a good answer for NOT.
- The page to test the microphone is in English too.

## landing 1.3.1 (2026-12-27)
- Nothing new to see: the Italian texts are in `lang/it/` now, so that other languages can follow.

## reading 1.9.3 (2026-12-27)
- Nothing new to see: texts, words and rules of the language are in `lang/it/` now.

## syllables 1.0.2 (2026-12-27)
- Nothing new to see: texts and syllables are in `lang/it/` now.

## grown-ups 1.6.1 (2026-12-27)
- Nothing new to see: texts, and the rules for syllables and mistakes, are in `lang/it/` now.

## times-tables 2.1.1 (2026-12-27)
- Nothing new to see: the texts are in `lang/it/` now.

## times-tables 2.1.0 (2026-12-27)
- The castle asks a last question. Only a right answer wins, for the player and for the computer. After a wrong one: back to the square before, and a new question at the next arrival.
- Fixed: when the computer is wrong, the screen shows its wrong number first, and then the right result for 3 seconds.

## times-tables 2.0.1 (2026-12-27)
- The rule after a mistake is the old one again, the same for the player and the computer: back to the square before. The right result is shown for 3 seconds first.
- Fixed: a wrong answer after a golden square goes back to the golden square, not somewhere else.

## times-tables 2.0.0 (2026-12-27)
- Works without internet once the page is open, and starts at once: no libraries and no font from other sites any more.
- After a mistake nobody goes back. The right result is shown, the player writes it and stays on the square. Only the computer still goes back.
- Fits on the screen without scrolling. On an iPad the whole board, the question and the keys are visible together. On a phone the board follows the pawn.
- Answers with a real keyboard too: digits, Backspace and Enter. Enter or the space bar rolls the die.
- Drawn players (fox, frog, robot) and die, the same on every device. The pawns have the colours of their players and walk square by square.
- Fixed: the squares that take you 3 forward were not the golden ones, except number 39. Now they are the golden ones: 8, 22, 39 and 51.
- An icon in the browser tab.

## reading 1.9.2 (2026-12-27)
- An icon in the browser tab.

## syllables 1.0.1 (2026-12-27)
- An icon in the browser tab.

## landing 1.3.0 (2026-12-27)
- A card for the new game with letters and syllables.

## landing 1.2.1 (2026-12-27)
- New names for the four worlds: COSMO, ARCADE, GAMEBOY and SNES.

## landing 1.2.0 (2026-12-25)
- "Per i grandi" at the bottom opens the page for grown-ups with a press of 3 seconds. A short tap only explains how.

## landing 1.1.1 (2026-12-23)
- Show the version number at the bottom of the page.

## landing 1.1.0 (2026-12-23)
- The player picks a cheer: GRANDE, BRAVO or BRAVA.

## landing 1.0.0 (2026-12-23)
- First version: asks the player's name and opens the games.

## grown-ups 1.6.0 (2026-12-27)
- The game with letters and syllables is here too. "Gioco" chooses between the words and the syllables, and their numbers are never mixed.
- "Che cosa si scambia" shows what takes the place of what (CH → C, D → T), with keyboard and microphone apart.
- For the syllables an answer of the microphone is "incerta" by its sound, not by its spelling.
- The table for Excel has one more column, the game. The example has syllables too.

## grown-ups 1.5.1 (2026-12-27)
- The list of games and the table for Excel use the new names of the four worlds. The recorded games do not change.

## grown-ups 1.5.0 (2026-12-27)
- "Guarda un esempio" shows the page full of invented games, also with `?example` at the end of the address. The real games are neither read nor changed.
- Buttons that cannot be used now look switched off.

## grown-ups 1.4.0 (2026-12-25)
- An answer confirmed with empty boxes has a kind of its own, "Nessuna risposta": the word was not seen, or the player did not know what to say.

## grown-ups 1.3.0 (2026-12-25)
- "Parole conquistate": the words that went wrong before and were right the last two times, one list for writing and one for saying them.
- Sounds and letter groups (GN, GLI, SCI, CH, QU, doubles, groups with R and S), the hardest first.
- How many words the microphone understood at the first try.
- The notes now treat a word understood by the microphone as a success of its own.

## grown-ups 1.2.0 (2026-12-25)
- The reading speed and the graphs about speed, time, length and difficulty use only the words chosen at random. The words chosen on purpose (reading 1.7.0) would change the measure.
- "Recuperate": how many words that were wrong at least once were right the last two times.
- The details of a game and the table for Excel say why a word was there: at random, to practise, or easy on purpose.

## grown-ups 1.1.0 (2026-12-25)
- Merge the results of several devices, with the steps on the page. After opening a file the page tells how many games there are now and from which devices.
- Look at all devices together or at one of them.
- The same name written in another way is the same player. Two different names can be joined, and separated again. The recorded games do not change.

## grown-ups 1.0.1 (2026-12-25)
- A word and its syllables no longer stick together in the table of words.
- The page now says how many microphone answers were unsure: the recognizer offers up to 5 guesses, the game accepts the word if one of them is right, and here it was not the first one.

## grown-ups 1.0.0 (2026-12-25)
- First version of the page for grown-ups: the words that go wrong most often with what was written instead, and the kinds of mistakes.
- Right answers by day, by time on screen, by syllables per second, by length and by difficulty. Keyboard and microphone are never mixed.
- An estimate of the reading speed: up to how many syllables per second 8 words out of 10 are right. It needs at least 30 words, and it says so when there are fewer.
- Send the results as a file, for example by mail, and open it on another device. Opening the same file twice counts nothing twice.
- A table for Excel, every answer of every game, and buttons to delete.

## reading 1.9.1 (2026-12-27)
- Nothing changes for the player. The game with letters and syllables now runs on the same code.

## reading 1.9.0 (2026-12-25)
- "Parola conquistata!": when a word that was wrong the last time is right, its letters light up one after the other with rising notes, then a trophy, a short fanfare and a rain of stars. Writing a word and saying it are celebrated apart.
- CONFERMA works with empty boxes too. It counts as a wrong answer, the word is shown, and the game goes on. Not while the microphone is listening, and not in the first second, so that a stray tap is not an answer.
- New word: GNOMO, medium.

## reading 1.8.0 (2026-12-25)
- Writing a word and saying it are now followed as two skills. A game with the microphone brings back the words that were not understood, even when they are written well. Before, those were ignored.
- A word that was said, not understood, and then written with the keyboard still has to be won with the voice.
- When a sound is hard (GN, GLI, CH, doubles and others), the game also proposes new words with the same sound, the gentlest first. The same words keep coming back too. The limits for difficult words stay as they were.

## reading 1.7.0 (2026-12-25)
- The game now chooses the words by how well they go. The first 30 are random, as before. After that it knows which words are always wrong, sometimes wrong and always right.
- Out of 10 words, 1 to 4 are difficult ones: more when the last 20 answers went well, fewer when they did not. At least 3 are always random, the others are easy.
- No frustration: easy words at the start and at the end, difficult ones never side by side, and an easy one after two mistakes in a row or after a mistake with a difficult word.
- It practises six difficult words at a time. A word that is wrong four times in a row rests for a while.
- A mistake does not count when the word was shown much faster than now, or when only the microphone failed with a word that the keyboard got right. Results from another device count too, once they are merged.
- The player sees no difference on the screen.

## reading 1.6.0 (2026-12-25)
- Every answer is now written down inside the browser, for a page for grown-ups that comes next. The player sees nothing of it.
- For each word: the chosen and the measured time, the answer key by key with its times, keyboard and microphone kept apart, and everything the recognizer understood.
- A game left halfway is kept too. Nothing leaves the device.

## reading 1.5.1 (2026-12-25)
- The word now stays on screen for exactly the chosen time. Before, it faded in and out: with 0.1 s chosen it was visible for about 0.2 s, and the first word of a game never reached full strength.
- The word appears and disappears on a refresh of the screen, and the game measures how long it was really visible.
- The first word waits until the screen is still, so it is as easy to find as the others.

## reading 1.5.0 (2026-12-23)
- Ten new songs for the final screen, played live by a small synthesizer in the style of the old consoles. The three old songs are still there.
- 10 out of 10: metal, trance, hardcore and speedcore, 80s rock. From 7 to 9: space synth, punk, 90s dance. From 1 to 6: two sad songs with some hope at the end. 0: a funny disaster.
- Every song of a group plays once before one comes back.

## reading 1.4.0 (2026-12-23)
- Drawn icons in place of the big emoji: coin, star, strong arm, cup, medals and difficulty. Each theme has its own look, and the Game Boy theme uses only four greens.
- The category no longer gives the word away: for CASA, CIBO, CORPO, SCUOLA, ANIMALE and VIAGGIO the label shows "???".

## reading 1.3.4 (2026-12-23)
- CONFERMA and the red delete button are much bigger and easy to touch, with more space between them.

## reading 1.3.3 (2026-12-23)
- 3, 2 and 1 appear in their own area at the top. The word box stays empty and still, so the player can look at the place of the word and listen.
- The microphone button has room around it: its green waves no longer reach the letter boxes or the text below.
- The word category is a label, exactly in the middle above the word.
- Neon theme: the sun is dim while playing, so the instructions over it are easy to read.

## reading 1.3.2 (2026-12-23)
- The sounds come back after the microphone: countdown, jingles and final music were silent on iPad.
- 3, 2 and 1 now play three different notes that climb, and VIA! closes the chord. Before, 3 and 2 were the same.
- The microphone test in the settings ends with a jingle, so you can hear that the sound works too.

## reading 1.3.1 (2026-12-23)
- No more flicker after an answer: confetti and stars are drawn on one surface, the background stands still, and the message fades out in one piece.
- Neon no longer flashes from purple to black after every answer.
- All the settings fit on an iPad without scrolling. On a phone they scroll without a scrollbar, and the edge fades where there is more.

## reading 1.3.0 (2026-12-23)
- The device no longer talks when the microphone is tapped, and the microphone opens at once.
- The microphone button shows the truth: dashed while it opens, green with PARLA! only while it really listens.
- A short 3, 2, 1 before every word, in the place where the word will appear.
- With the microphone, a button switches to the keyboard and back at any time.

## reading 1.2.1 (2026-12-23)
- Show the version number on the start and settings screens.
- A new version always loads its own files, never old ones kept by the browser.

## reading 1.2.0 (2026-12-23)
- 613 words instead of 171, with two new categories: AVVENTURA and VIAGGI.
- The easy level only has words made of two plain syllables.

## reading 1.1.0 (2026-12-23)
- Work around the iPadOS 27 bug that makes the microphone hear only the first word.
- Add a microphone test in the settings and a keyboard button when the microphone fails.
- Cheer with the word the player picked.
- Fix word lists that mixed levels, Enter restarting the game, the hidden start button, small text and weak contrast.

## reading 1.0.0 (2026-12-23)
- First version: four themes that greet the player by name.

## syllables 1.0.0 (2026-12-27)
- The game: 180 vowels and syllables that look or sound alike, in six categories and three levels. They flash and disappear like the words of the reading game, in the same four worlds.
- A mini keyboard with five or six big letters. Syllables that can be mistaken for each other have the same letters, so the keyboard never gives the answer away.
- With the microphone the sound counts, not the spelling: "c'è" is CE and "ski" is SCHI.
- The answers go into the same archive as the words, with their own name. Mistakes with syllables bring back syllables, and mistakes with words bring back words.

## syllables 0.1.1 (2026-12-27)
- The microphone test leaves the same pause between two syllables as the reading game, with 3, 2, 1, and uses the same sound engine. On an iPad the microphone fell asleep after every letter.
- "It heard a voice but wrote nothing" is now told apart from "the microphone was asleep". Both are written down, and after two times the test goes on.
- The text to send has the times of everything the browser did.

## syllables 0.1.0 (2026-12-27)
- A test page for the microphone, before the game itself: it shows vowels and syllables one by one and writes down everything the speech recognition makes of them.

## times-tables 1.1.1 (2026-12-23)
- Show the version number on the title screen.

## times-tables 1.1.0 (2026-12-23)
- Cheer with the word the player picked.

## times-tables 1.0.0 (2026-12-23)
- First version: one or two players, greeting the player by name.

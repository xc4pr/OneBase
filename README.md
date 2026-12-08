# OneBase

Landing page for OneBase, a fictional company from a school project. OneBase sells tailor-made AI ERP systems with Swiss hosting to businesses that handle personal or sensitive data. The company and its product are fictional, and every name and number in the sample data is made up.

**Live:** https://xc4pr.github.io/OneBase/

## Two ways to read the page

The page shows the same content in two modes.

- **Game mode ("Datenschutz-Quest")** is the default when JavaScript runs and the device does not ask for reduced motion. The page becomes a short mission in five levels, one per section, and every section keeps its original text in place. There is one exception: in game mode the level 4 caption reads "Vorschau mit Beispieldaten …" without "Statische", because the preview is interactive there.
  1. *Datenlecks* (problem): catch data packets before they reach a leak (lanes KI-Tool, Cloud im Ausland and Tabellen). The start panel offers "Los geht’s" (12 packets, about 12 seconds) and "Ohne Zeitdruck spielen" (6 packets that wait to be caught). Each problem card also plays a short scene in a small made-up app window (a chat, a cloud upload, a spreadsheet with copies sent by mail). The windows use generic names and fictional data. Each window's title bar carries a "Beispieldaten" tag and stays on screen while any part of that window is visible.
  2. *Systemumbau* (solution): flip three switches (Swiss hosting, access only for authorised people, one system instead of five).
  3. *Wer braucht Schutz?* (audience): match four data cards to the four audiences.
  4. *Rollen-Check* (product preview): switch roles in the sample dashboard and open the payroll data as HR. Before the player starts and while they are idle, three cursors labelled only with roles (Mandatsleitung, HR, Empfang) try to open areas of the dashboard. Each cursor label sits on the icon corner of the tile it tries, and below 40em wide only one cursor shows at a time. Each attempt is allowed or denied by the level's role rules and written to the access log; it never changes the score. Demo entries stop for good once the player changes the role or opens an area, and a second denial for the same role and area within one second is ignored. The access log uses a made-up clock that starts at 09:12 and adds one minute per entry. Four feature chips (Rollen, Protokoll, KI-Hinweis, Schweizer Hosting) highlight parts of the dashboard and show one sentence quoted word for word from the page.
  5. *Bussen-Meter* (data protection law): three questions on the law section. Every legal sentence the game shows is quoted word for word from that section, and the only amount in the quiz is the section's CHF 250’000. After an answer the feedback stays on screen and "Nächste Frage" opens the next question.

  The end station shows the claim with the score, the badges and a rank. A bar under the school-project notice shows the level, the points and the badges; with large text it wraps onto a second line, so its buttons always stay on screen.
- **Reading page**: the plain page with every sentence and no game controls apart from "Als Spiel erleben". It is what visitors get without JavaScript and, by default, when their device asks for reduced motion.

"Ohne Spiel lesen" in the game bar switches to the reading page at any time and keeps the current section on screen, with the focus on its heading. "Als Spiel erleben" at the top of the reading page switches back to the section where the game was left and puts the focus on its heading.

## Controls

- **Touch:** single taps on targets of at least 44 px. There is no drag, swipe or long press, and the page scrolls normally.
- **Keyboard:** Tab, Enter and Space reach and operate everything. In level 1 the keys 1, 2 and 3 catch a packet in their lane while a run is active and the focus is in the game area; a click or tap on the field keeps the focus there. Escape closes the Levels menu and returns the focus to "Levels" if it was in the menu.
- **Every level** has "Level überspringen". When a level is finished or skipped, the focus moves to the result title, and "Weiter" and "Nochmals" respond only after about 0.7 seconds, so a tap or key press meant for the game cannot skip the result. "Weiter" moves to the next level and puts the focus on its heading, and "Nochmals" replays it.
- **Levels menu:** follows "Levels" in the tab order, jumps to any level, shows each level's status, and has three toggles: "Ohne Zeitdruck spielen" (untimed level 1), "Animation" (decorative motion) and "Ton" (sound). While it is open, an opaque layer covers the page below the game bar (a tap on it closes the menu) and the timed level 1 run pauses. It closes when the focus leaves it, and before a level jump or a switch to "Ohne Zeitdruck spielen".
- **Live elements:** "Animation" switches all decorative motion off and on: the moving floor and the logo glow on the start and end screens, the level 1 scenes (they then show their final frame) and the level 4 cursor demo. The same setting appears in the Levels menu, in level 1 and in level 4. The demo also stops as soon as the player clicks or tabs to a control in level 4, and resumes after 12 seconds without input.

## Fallbacks and accessibility

- **Without JavaScript** the reading page is shown. The game elements are hidden by CSS, and the page needs no script to be read.
- **Reduced motion** opens the reading page. "Als Spiel erleben" starts a calm game mode: nothing moves on its own, level 1 waits for each packet, and there is no smooth scrolling, shaking or animated backdrop. The level 1 scenes show a still final frame, and the "Animation" toggles are hidden. Instead of moving cursors, level 4 offers "Nächster Zugriff", which plays one attempt as an instant change, writes it to the access log and announces it. Only the latest cursor stays on screen.
- The scenes, cursors, moving floor and logo glow are decorative and hidden from screen readers. Every cursor attempt is also written as text to the access log. They pause when they are off-screen or the tab is hidden, and the scenes also pause during the level 1 run. They use only transform and opacity animations.
- The timed level 1 run pauses while the Levels menu is open, the tab is hidden or less than 90 % of the game area (field and buttons) is visible. It resumes about 0.8 seconds after the game area is back in view; packets cannot be caught while it is paused.
- If the game script fails to load, the page falls back to the reading page.
- The school-project notice stays at the top of the screen in both modes.
- The sample dashboard has a full-width "Beispieldaten" strip along its top edge. It takes its own row, so at rest it covers nothing, and it stays on screen like a header while any part of the dashboard is visible, in both modes.
- In level 3 the bar of data cards stays at the top of the screen only while it takes at most a third of the height below the game bar; with large text or on short screens it scrolls with the page. A focused control in level 3 is always scrolled clear of it.
- A polite live region announces what happens in the game. Messages that happen at the same moment are announced together, in order.
- Sound is off by default. It is synthesised with the Web Audio API only after the "Ton" toggle is pressed; the repository contains no audio files.
- The game keeps its state in memory only. A reload starts a new mission.

## Contents

| Path | Purpose |
|---|---|
| `index.html` | The page: hero, problem, solution, audience, product preview, data protection law, claim, footer, plus the game layer (bar, level panels, end summary) |
| `assets/css/style.css` | Styles of the page, mobile first |
| `assets/css/quest.css` | Styles of the game mode; game elements are hidden unless the page is in game mode |
| `assets/js/boot.js` | Runs before the first paint and picks game mode or the reading page |
| `assets/js/quest.js` | The game: levels, score, Levels menu, live region, optional sound |
| `assets/js/main.js` | Fade-in on scroll; skipped with reduced motion |
| `assets/fonts/exo2-latin-wght.woff2` | Exo 2 variable font, Latin subset, self-hosted |
| `assets/img/` | Logo (WebP with PNG fallback), favicons, Open Graph image |

## Privacy

- No cookies, no tracking, no analytics, no forms, and no browser storage (no localStorage, sessionStorage or IndexedDB).
- A robots meta tag (`noindex, nofollow, noarchive, nosnippet, noimageindex`) asks search engines not to index the page.
- No third-party requests: fonts, icons and images come from this repository, and a Content Security Policy only allows resources from the page's own origin.
- The page is hosted on GitHub Pages, so GitHub processes connection data such as IP addresses.

## Local preview

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000/.

## Deployment

GitHub Pages deploys the `main` branch from the repository root. `.nojekyll` turns off the Jekyll build.

## Font license

Exo 2 is Copyright 2013 The Exo 2 Project Authors (https://github.com/googlefonts/Exo-2.0) and is licensed under the SIL Open Font License, Version 1.1. The file in `assets/fonts/` is a subset of the original font. Its copyright and license notices are kept in the font's name table.

<details>
<summary>SIL Open Font License, Version 1.1</summary>

```text
Copyright 2013 The Exo 2 Project Authors (https://github.com/googlefonts/Exo-2.0)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
https://openfontlicense.org


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded, 
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
```

</details>

# OneBase

Landing page for OneBase, a fictional company from a school project. OneBase sells tailor-made AI ERP systems with Swiss hosting to businesses that handle personal or sensitive data. The company and its product are fictional, and every name and number in the sample data is made up.

**Live:** https://xc4pr.github.io/OneBase/

This URL is printed as a hand-drawn QR code on our poster, so it must never change: the repository keeps its name, there is no custom domain or CNAME file, GitHub Pages serves `main` from the root, `index.html` stays in the root and every path is relative.

## Three ways to see the page

- **3D experience** (default when JavaScript, WebGL 2 and import maps are available and the device does not ask for reduced motion). A fixed WebGL scene sits behind the page and the camera flies through one continuous world while you scroll. Every text stays in the HTML above the scene.
- **Reading page**: the plain page with every sentence. Visitors get it without JavaScript, without WebGL 2, when their device asks for reduced motion, or when the 3D scene fails to load. "Ohne 3D lesen" at the top of the 3D view switches to it at any time; "3D erleben" at the top of the reading page switches back.
- **Datenschutz-Quest** (bonus): the earlier game, unchanged. It never starts on its own, only with "Quest starten" in the bonus area under the footer.

## The 3D experience

The scene is built in code when the page loads: no models, textures or sound files.

| Station | Scroll range (1440 x 900) | Scene | Text on screen |
|---|---|---|---|
| Loading screen | before scrolling | Light lines draw the OneBase "1" as a wireframe, a counter runs to 100 %, then "Eintreten" | Loader caption, "Sound: Off / On", "Ohne 3D lesen" |
| Hero | 0 to 12 % | Night alpine ridge with mist and stars; the OneBase monolith (the "1" of the logo on its base plate) made of ice blocks with edges glowing from cyan to violet; the camera circles slowly | Logo top left, "Manifest" with the headline top right, scroll hint and sound bottom left, school-project note bottom right |
| Problem | 12 to 32 % (3 beats) | The monolith breaks into four blocks (Kunden, Rechnungen, Buchhaltung, Personal) and data particles flow away in three streams (KI-Tool, Cloud im Ausland, Excel) | Problem heading, one problem card per stream |
| Solution | 32 to 47 % | The streams turn back, the blocks snap into place, the monolith lights up, a neon ring opens and the camera flies through it into the vault | Solution heading |
| Vault hall | 47 to 81 % (8 beats) | Round pedestal with a particle sculpture that morphs: shield, key, AI chip, stethoscope, calculator, scales, ID card, paragraph sign | Section heading and one short statement per topic; "Thema" opens the full section text |
| Preview | 81 to 90 % | The camera pulls back; the sample dashboard appears as a hologram panel over the scene, with its "Beispieldaten" strip | Preview heading, lead, dashboard, caption |
| Closing | 90 to 100 % | The camera rises through the ceiling, the particles form a ring in the night sky | Claim, then the footer and the bonus area |

On a phone the preview takes a little longer because the dashboard stacks (about 78 to 89 %). The scroll pace is one CSS variable, `--x3d-pace` in `assets/css/x3d.css` (2 now): higher values mean more scrolling per station, the ratios stay the same.

How it works:

- `index.html` marks every scroll step with `data-x3d-beat`. Sections with `data-x3d-layer` become fixed layers over the scene; the timeline (`assets/js/x3d/timeline.js`) adds an empty spacer per beat to give it scroll length (heights in `assets/css/x3d.css`, `.x3d-spacer`). The beat under the middle of the screen is active: it and its layer get `.is-on`, which fades its text in. The preview scrolls normally over the scene. In 3D mode the law section is moved in front of the preview so that keyboard order matches what you see; the reading page and the quest keep the original order.
- The native scroll bar stays and nothing hijacks scrolling. The camera follows the scroll position like a damped spring with a speed limit (0.8 beats per second, `MAX_SPEED` in `assets/js/x3d/engine.js`): a fast flick becomes a calm flight through the stations, and the texts change when the camera arrives, not when the finger does. Jumps by keyboard focus move the camera at once.
- Postprocessing: bloom, film grain, vignette, and chromatic aberration only during fast transitions and the two flashes (into the hall and out of it).
- Quality adapts to the device: pixel ratio at most 1.5 (1.25 or 1 on phones), fewer particles and no bloom on weak devices. If frames stay slow, the page lowers the resolution, then turns bloom off, then draws fewer particles. Rendering pauses while the tab is hidden.
- Sound is off by default. "Sound: On" synthesises a quiet ambient bed and short cues with the Web Audio API after a click; there are no audio files.
- Keyboard: Tab reaches every control; in the hall Arrow Left and Arrow Right switch topics; Escape closes an open topic. When the focus lands on text that belongs to another beat, the page scrolls there.

## Where the texts live

Every visible text is written once, in `index.html`. Scripts and the 3D scene read what they need from the DOM and contain no copies, so texts can be replaced in the HTML alone, with any length.

| Text | Where in `index.html` |
|---|---|
| Hero headline, lead, "Manifest", scroll hint | `header#start` (`.hero__copy`, `.x3d-kicker`, `.x3d-hint`) |
| Problem heading and the three cards | `section#problem` (`.lvl__head`, `.problem-item`) |
| Solution heading and the three solution topics | `section#loesung` (`.x3d-head`, `.card`; the long sentence of each card is marked `data-x3d-long`) |
| Audience heading and the four audience topics | `section#fuer-wen` (`.x3d-head`, `.audience-item`; the description is `data-x3d-long`) |
| Data protection law | `section#dsg` (heading and amount are shown in the hall, the paragraphs marked `data-x3d-long` open with "Thema") |
| Product preview and dashboard | `section#vorschau` |
| Claim | `section#ende` (`.claim__text`) |
| Footer and bonus | `footer` (`.footer__inner`, `.bonus`) |
| Labels next to the 3D objects (KI-Tool, Cloud im Ausland, Excel, Kunden, Rechnungen, Buchhaltung, Personal) | `.x3d-tags`; each label's `data-x3d-anchor` names the 3D point it follows |
| Loading screen, "Eintreten", "Sound: Off / On", "Ohne 3D lesen", "Thema", "Schliessen", school-project note | `.x3d-loader` and `.x3d-hud` near the top of `<body>` |
| School-project notice, page title, meta descriptions | `.notice` and `<head>` |

The order of the hall sculptures follows the topics in the HTML (`data-x3d-topic` names the icon). Decorative HUD marks (square brackets, slashes) come from CSS. The quest keeps its game messages in `assets/js/quest.js`, as before.

## Datenschutz-Quest (bonus)

"Quest starten" leaves the 3D view and turns the page into a short mission in five levels, one per section; every section keeps its original text in place. There is one exception: in game mode the level 4 caption reads "Vorschau mit Beispieldaten …" without "Statische", because the preview is interactive there.

  1. *Datenlecks* (problem): catch data packets before they reach a leak (lanes KI-Tool, Cloud im Ausland and Tabellen). The start panel offers "Los geht’s" (12 packets, about 12 seconds) and "Ohne Zeitdruck spielen" (6 packets that wait to be caught). Each problem card also plays a short scene in a small made-up app window (a chat, a cloud upload, a spreadsheet with copies sent by mail). The windows use generic names and fictional data. Each window's title bar carries a "Beispieldaten" tag and stays on screen while any part of that window is visible.
  2. *Systemumbau* (solution): flip three switches (Swiss hosting, access only for authorised people, one system instead of five).
  3. *Wer braucht Schutz?* (audience): match four data cards to the four audiences.
  4. *Rollen-Check* (product preview): switch roles in the sample dashboard and open the payroll data as HR. Before the player starts and while they are idle, three cursors labelled only with roles (Mandatsleitung, HR, Empfang) try to open areas of the dashboard. Each cursor label sits on the icon corner of the tile it tries, and below 40em wide only one cursor shows at a time. Each attempt is allowed or denied by the level's role rules and written to the access log; it never changes the score. Demo entries stop for good once the player changes the role or opens an area, and a second denial for the same role and area within one second is ignored. The access log uses a made-up clock that starts at 09:12 and adds one minute per entry. Four feature chips (Rollen, Protokoll, KI-Hinweis, Schweizer Hosting) highlight parts of the dashboard and show one sentence quoted word for word from the page.
  5. *Bussen-Meter* (data protection law): three questions on the law section. Every legal sentence the game shows is quoted word for word from that section, and the only amount in the quiz is the section's CHF 250’000. After an answer the feedback stays on screen and "Nächste Frage" opens the next question.

  The end station shows the claim with the score, the badges and a rank. A bar under the school-project notice shows the level, the points and the badges; with large text it wraps onto a second line, so its buttons always stay on screen.
"Ohne Spiel lesen" in the game bar switches to the reading page at any time and keeps the current section on screen, with the focus on its heading. The bonus area under the footer starts the mission again.

### Quest controls

- **Touch:** single taps on targets of at least 44 px. There is no drag, swipe or long press, and the page scrolls normally.
- **Keyboard:** Tab, Enter and Space reach and operate everything. In level 1 the keys 1, 2 and 3 catch a packet in their lane while a run is active and the focus is in the game area; a click or tap on the field keeps the focus there. Escape closes the Levels menu and returns the focus to "Levels" if it was in the menu.
- **Every level** has "Level überspringen". When a level is finished or skipped, the focus moves to the result title, and "Weiter" and "Nochmals" respond only after about 0.7 seconds, so a tap or key press meant for the game cannot skip the result. "Weiter" moves to the next level and puts the focus on its heading, and "Nochmals" replays it.
- **Levels menu:** follows "Levels" in the tab order, jumps to any level, shows each level's status, and has three toggles: "Ohne Zeitdruck spielen" (untimed level 1), "Animation" (decorative motion) and "Ton" (sound). While it is open, an opaque layer covers the page below the game bar (a tap on it closes the menu) and the timed level 1 run pauses. It closes when the focus leaves it, and before a level jump or a switch to "Ohne Zeitdruck spielen".
- **Live elements:** "Animation" switches all decorative motion off and on: the moving floor and the logo glow on the start and end screens, the level 1 scenes (they then show their final frame) and the level 4 cursor demo. The same setting appears in the Levels menu, in level 1 and in level 4. The demo also stops as soon as the player clicks or tabs to a control in level 4, and resumes after 12 seconds without input.

## Fallbacks and accessibility

- **Without JavaScript** the reading page is shown; 3D and game elements are hidden by CSS and the page needs no script to be read. The bonus area is hidden too, because the quest needs JavaScript.
- **Reduced motion** opens the reading page. "3D erleben" still offers the 3D view; it then has no idle camera motion, no text scramble and no smoothing. "Quest starten" starts a calm game mode: nothing moves on its own, level 1 waits for each packet, and there is no smooth scrolling, shaking or animated backdrop. The level 1 scenes show a still final frame, and the "Animation" toggles are hidden. Instead of moving cursors, level 4 offers "Nächster Zugriff", which plays one attempt as an instant change, writes it to the access log and announces it. Only the latest cursor stays on screen.
- **Without WebGL 2 or import maps** (older browsers), or if the 3D scripts fail or the WebGL context is lost, the page falls back to the reading page. If the game script fails to load, the bonus area disappears.
- In 3D every text stays in the DOM in reading order; screen readers read it like the reading page. Long texts of the hall topics are visually hidden until "Thema" opens them, but always available to screen readers.
- The school-project notice stays at the top of the screen on the reading page and in the quest; in 3D a short note stays in the bottom right corner on every station.
- The scenes, cursors, moving floor and logo glow of the quest are decorative and hidden from screen readers. Every cursor attempt is also written as text to the access log. They pause when they are off-screen or the tab is hidden, and the scenes also pause during the level 1 run. They use only transform and opacity animations.
- The timed level 1 run pauses while the Levels menu is open, the tab is hidden or less than 90 % of the game area (field and buttons) is visible. It resumes about 0.8 seconds after the game area is back in view; packets cannot be caught while it is paused.
- The sample dashboard has a full-width "Beispieldaten" strip along its top edge. It stays on screen like a header while any part of the dashboard is visible, in every mode.
- In level 3 the bar of data cards stays at the top of the screen only while it takes at most a third of the height below the game bar; with large text or on short screens it scrolls with the page. A focused control in level 3 is always scrolled clear of it.
- A polite live region announces what happens in the game. Messages that happen at the same moment are announced together, in order.
- The game keeps its state in memory only. A reload starts a new mission.

## Contents

| Path | Purpose |
|---|---|
| `index.html` | All texts and markup: loading screen, HUD, hero, problem, solution, audience, product preview, data protection law, claim, footer, bonus, plus the game layer |
| `assets/css/style.css` | Reading page, mobile first |
| `assets/css/quest.css` | Game mode; game elements are hidden unless the page is in game mode |
| `assets/css/x3d.css` | 3D mode: loading screen, HUD frame, fixed layers, scroll spacers, text panels |
| `assets/css/x3d-hud.css` | 3D mode: labels on 3D objects, hall navigation, topic overlay, text scramble |
| `assets/css/x3d-holo.css` | 3D mode: the dashboard as a hologram panel |
| `assets/js/boot.js` | Runs before the first paint and picks the 3D experience or the reading page |
| `assets/js/main.js` | Fade-in on scroll on the reading page; skipped with reduced motion |
| `assets/js/quest.js` | The game: levels, score, Levels menu, live region, optional sound |
| `assets/js/x3d/main.js` | Entry of the 3D mode: loading screen, switching to and from the reading page, sound and HUD wiring |
| `assets/js/x3d/timeline.js` | Beats, scroll spacers, active state and keyboard focus following |
| `assets/js/x3d/bus.js` | Events between timeline, scene, HUD and sound |
| `assets/js/x3d/engine.js` | Renderer, quality levels, render loop |
| `assets/js/x3d/world.js` | The scene and the camera path per station |
| `assets/js/x3d/terrain.js`, `sky.js`, `monolith.js`, `streams.js`, `portal.js`, `hall.js`, `particles.js` | Parts of the scene |
| `assets/js/x3d/post.js`, `glsl.js` | Postprocessing and shared shader code |
| `assets/js/x3d/icons.js` | Outlines of the hall icons (filled versions of the line icons in `index.html`) |
| `assets/js/x3d/hud.js` | Text scramble, labels on 3D objects, hall navigation and topic overlay |
| `assets/js/x3d/audio.js` | Optional sound, synthesised with the Web Audio API |
| `assets/vendor/three/` | three.js r187 and the addons in use, minified; `LICENSE` is the three.js license |
| `assets/fonts/` | Exo 2 and JetBrains Mono variable fonts, Latin subsets, self-hosted |
| `assets/img/` | Logo (WebP with PNG fallback), favicons, Open Graph image |

## Privacy

- No cookies, no tracking, no analytics, no forms, and no browser storage (no localStorage, sessionStorage or IndexedDB).
- A robots meta tag (`noindex, nofollow, noarchive, nosnippet, noimageindex`) asks search engines not to index the page. The separate repository xc4pr/xc4pr.github.io serves a `robots.txt` at the domain root that disallows `/OneBase`.
- No third-party requests: fonts, scripts and images come from this repository, and a Content Security Policy only allows resources from the page's own origin. The only inline script is the import map; the policy allows it by its SHA-256 hash. If the import map changes, update the hash in the policy:

  ```sh
  printf '%s' '{"imports":{"three":"./assets/vendor/three/three.module.js","three/addons/":"./assets/vendor/three/addons/"}}' | openssl dgst -sha256 -binary | base64
  ```

- The page is hosted on GitHub Pages, so GitHub processes connection data such as IP addresses.

## Local preview

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000/. To try it on a phone in the same Wi-Fi, start the server with `--bind 0.0.0.0` and open `http://<IP of the computer>:8000/` on the phone.

There is no build step: the page uses native ES modules and an import map that points to the files in `assets/vendor/three/`.

## Updating three.js

The vendored files are the npm package `three` (r187), minified once with esbuild and committed as they are; license comments are kept. From the unpacked package, with `build/three.core.js`, `build/three.module.js` and the needed files from `examples/jsm/` copied into one folder with the same layout as `assets/vendor/three/`:

```sh
npx --yes esbuild@0.25 $(find . -name '*.js' | sort) --minify --legal-comments=inline --outbase=. --outdir=<repo>/assets/vendor/three --banner:js="/* three.js r187 (MIT, https://github.com/mrdoob/three.js), minified with esbuild */"
```

## Deployment

GitHub Pages deploys the `main` branch from the repository root. `.nojekyll` turns off the Jekyll build.

## Licenses

### Fonts

Exo 2 is Copyright 2013 The Exo 2 Project Authors (https://github.com/googlefonts/Exo-2.0) and is licensed under the SIL Open Font License, Version 1.1.

JetBrains Mono is Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono) and is licensed under the SIL Open Font License, Version 1.1. The file in `assets/fonts/` is a subset of version 2.304 with the weight axis limited to 400 to 700 and without ligatures.

Both files in `assets/fonts/` are subsets of the original fonts. Their copyright and license notices are kept in the fonts' name tables. The license text below applies to both.

<details>
<summary>SIL Open Font License, Version 1.1</summary>

```text
Copyright 2013 The Exo 2 Project Authors (https://github.com/googlefonts/Exo-2.0)
Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono)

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

### three.js

three.js (https://github.com/mrdoob/three.js) is licensed under the MIT License. The files in `assets/vendor/three/` are minified copies of release r187; the license is also in `assets/vendor/three/LICENSE`.

<details>
<summary>MIT License (three.js)</summary>

```text
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

</details>

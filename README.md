# OneBase

Landing page for OneBase, a fictional company from a school project. OneBase sells tailor-made AI ERP systems with Swiss hosting to businesses that handle personal or sensitive data. The company, its product and every name and number on the page are made up.

**Live:** https://xc4pr.github.io/OneBase/

## Contents

| Path | Purpose |
|---|---|
| `index.html` | The page: hero, problem, solution, audience, product preview, data protection law, claim, footer |
| `assets/css/style.css` | Styles, mobile first |
| `assets/js/main.js` | Fade-in on scroll; skipped with reduced motion, and the page works without it |
| `assets/fonts/exo2-latin-wght.woff2` | Exo 2 variable font, Latin subset, self-hosted |
| `assets/img/` | Logo (WebP with PNG fallback), favicons, Open Graph image |

## Privacy

- No cookies, no tracking, no analytics, no forms.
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

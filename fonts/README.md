# 🔤 Gutenberg Fonts

This directory vendors the unmodified upstream font files used by the default
Gutenberg stylesheet. Keeping them in the module makes PDF rendering
deterministic and offline-safe. `src/fonts.mts` turns the local stylesheets into
data URLs and injects them into each rendered document.

## 📚 Font Families

| Family                          | Files                                                                 | Source                                                                           | Licence                                                         |
| :------------------------------ | :-------------------------------------------------------------------- | :------------------------------------------------------------------------------- | :-------------------------------------------------------------- |
| Literata                        | `literata/` (4 WOFF2 subsets: Latin, Latin-ext, Greek, Greek-ext)     | Google Fonts CSS2, `family=Literata`, retrieved 2026-12-30                       | [literata-OFL.txt](licenses/literata-OFL.txt)                   |
| Plus Jakarta Sans 600/700       | `plus-jakarta-sans/` (2 WOFF2 subsets: Latin, Latin-ext)              | Google Fonts CSS2, `family=Plus+Jakarta+Sans:wght@600;700`, retrieved 2026-12-30 | [plus-jakarta-sans-OFL.txt](licenses/plus-jakarta-sans-OFL.txt) |
| Cascadia Code 400               | `cascadia-code/` (4 WOFF2 subsets: Latin, Latin-ext, Greek, symbols2) | Google Fonts CSS2, `family=Cascadia+Code`, retrieved 2026-12-30                  | [cascadia-code-OFL.txt](licenses/cascadia-code-OFL.txt)         |
| Noto Color Emoji 400            | `noto-color-emoji/` (11 WOFF2 subsets)                                | Google Fonts CSS2, `family=Noto+Color+Emoji`, retrieved 2026-12-30               | [noto-color-emoji-OFL.txt](licenses/noto-color-emoji-OFL.txt)   |
| Euler-Math 0.77 (alias `Euler`) | `euler-math/medium.otf`                                               | [CTAN euler-math](https://ctan.org/pkg/euler-math), retrieved 2026-12-30         | [euler-math-OFL.txt](licenses/euler-math-OFL.txt)               |

All listed fonts are distributed under the SIL Open Font License 1.1. The
font files are kept in their upstream form, with descriptive local filenames
inside each family directory, such as `literata/latin.woff2`,
`noto-color-emoji/subset-3.woff2` and `euler-math/medium.otf`; the local CSS
files preserve the upstream family names, weights and Unicode subset ranges.
Euler-Math is exposed to the stylesheet through the `Euler` family alias that
the original stylesheet already used. The retained text subsets cover English,
Spanish and Greek prose; other script subsets are omitted.

When updating fonts, replace the files and their stylesheet from upstream,
refresh the licence text if it changed, and regenerate the PDF smoke fixture.

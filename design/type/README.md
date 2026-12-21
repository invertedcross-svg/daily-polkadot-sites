# Type library

`library.json` lists every font a build may use. `systems.md` shows twelve ways to use them. Copying a system's structure is fine; reusing its display face is not.

## License classes

| Class | What it covers | What you may do |
| --- | --- | --- |
| 1 | OFL, Apache | Commit, subset, convert. Keep the license file next to a committed font: it is not covered by the repo's license. |
| 1, `rfn: true` | OFL with a reserved name | Use the file as shipped. Subsetting or converting it means renaming it. |
| 2 | Fontshare (ITF Free Font License 2.0) | Fetch in CI only. Never commit, subset or convert it, or offer it in a font picker. |

Class 2 is on. Its license allows your own servers and forbids passing the font on through "publicly accessible servers". The owner decided on 22 December 2026 that these builds may use it: they are demos on a test network, not for production or commercial use, and the fonts are served to the page, not offered for download. The rules in the table still hold. To turn it off, take 2 out of `policy.classes_enabled`.

## Getting fonts into a build

1. `node tools/fonts/fetch.mjs --check apps/<dir>` validates `direction.json`. No network.
2. `node tools/fonts/fetch.mjs apps/<dir>` runs before the build. It downloads `url` and `fontshare` fonts to `public/fonts/` and writes `src/fonts.gen.css`. Import that file only when the app has such a font.
3. npm fonts: `npm install --package-lock-only -E <npm>@<version>` in the app folder, then import the package's CSS, or the file named in `get.css`. That command writes `package.json` and `package-lock.json` and downloads no package code, so it is allowed on the cloud computer.
4. Keep `public/fonts/` and `src/fonts.gen.css` out of git, and do not upload a build holding class 2 fonts as a downloadable artifact (a zip on GitHub, a release). The deployed site serves them, which is the use the owner accepted.

Fontshare's kit download works without a key: one redirect, then a zip of WOFF2 files, CSS and license text. Tested with Gambarino on 21 December 2026. The license promises no uptime, so a build can fail there.

## Fields worth knowing

- `features`: read from the regular Latin file. For npm variable packages that is the static file of the same family; the variable file was not opened. `"features_checked": false` means nobody looked.
- `weight_kb`: the one Latin upright file. `null` means not measured.
- `tier: "default"`: text only. The check refuses it as a display face.
- `used_by`: add `"<app dir>:<role>"` when a site ships. The check refuses a display face with any entry from another site. System stacks are exempt.

## Adding a font

1. Open the license link inside the font file and in its own repository. Registry labels can be wrong: Martian Grotesk is tagged OFL on npm and is a paid font.
2. Prefer npm with a pinned version. Use `url` with a commit hash and `sha256` when npm lacks the file or drops features you need: npm Latin subsets lose small caps and old-style figures.
3. Fill every field, then run `--check` on an app that names it.

## Parked: do not use, do not research again

| Font or foundry | Reason |
| --- | --- |
| Pangram Pangram: Neue Montreal, Editorial New, Migra, Mori, Monument Extended, Right Grotesk, Fragment, Hatton, Agrandir, Neue Machina | Free for personal use; the EULA wants a paid web license per domain |
| Bureau Brut: Brut Grotesque, Boogy Brut, Ostia Antica, Droulers Clarendon, Round Condensed | Test fonts are for school and non-commercial work; web use is a paid module |
| exljbris: Fontin, Fontin Sans, Delicious, Diavlo | No redistribution, and no download URL a build could use was verified |
| Martian Grotesk; atipo; Lost Type | Paid license; no web font conversion; no web embedding |
| Grilli Type, Klim, TypeType, General Type Studio, NaN, 205TF, Blaze Type trials | Terms bar published or public-facing use |
| Production Type, F37, Schick Toikka, Displaay, OH no Type, Newlyn trials | Terms bar live, web, commercial or published use |
| Extraset, Dalton Maag, Type Department, Occupant Fonts trials | Testing, pitching or evaluation only |
| Dinamo, Sharp Type | Trial terms could not be read (not verified) |
| Daubenton; M PLUS Rounded 1c | File says "All rights reserved"; no license file in its Google Fonts folder |
| Unbounded | Open license, banned by the owner |

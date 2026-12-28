# Asset provenance and redistribution notes

This inventory is for SHADOW DUEL, an original browser game. No commercial game map, character, mesh, recording, soundtrack, logo, or texture pack was imported. Runtime assets are served locally with the build; the client does not contact a font CDN or an audio service.

| Asset | Source and authorship | License / attribution for this build |
| --- | --- | --- |
| Industrial level, buildings and props, vegetation, surface maps and signage | Project-created geometry and procedural art; `shared/world-layout.js`, `client/world.js`, and `assets/world/` (including the reproducible `generate.py`). Painted lettering is an original design, rasterized from the system fonts noted below. | Independently created for this project; may be used, modified and redistributed with the project. No third-party art pack credit. |
| Characters, uniforms, equipment silhouettes, animations, viewmodels and effects | Project-created meshes, materials, animated rigs and visual effects in `client/actors.js`. | Independently created for this project; may be used, modified and redistributed with the project. No imported model or animation license. |
| Identity and interface | Project-created inline/vector art, marks, icons, menus, screen graphics and layouts, including `assets/sd-mark.svg`, `assets/fieldprint.svg` and `client/ui-art.js`. Menu lettering uses an installed system font stack; no font binary is bundled. | Independently created for this project; may be used, modified and redistributed with the project. No external icon pack. |
| RELAY sound bank and spatial effects | Project-created original procedural Foley: `assets/sounds/foley.js`, `build-bank.mjs`, `relay.ogg` and `client/audio.js`. All waveforms originate in the project's code. A normal build uses the bundled Ogg; the same code synthesizes equivalent PCM if decoding fails. | Independently created for this project; may be used, modified and redistributed with the project. No downloaded samples, spoken material, songs, or third-party audio attribution. |
| Rasterized lettering on facility placards | DejaVu Sans Condensed Bold or DejaVu Sans Bold, and DejaVu Sans Mono, installed on the artwork build machine. The package contains raster lettering only, not the fonts. Upstream: https://dejavu-fonts.github.io/ | DejaVu changes are public domain. The typefaces derive from Bitstream Vera; notice below for attribution. Anyone redistributing *font files* separately should include the installed font's full license (and respect its naming terms). |
| Three.js r180 (`three@0.180.0`) | three.js authors, https://threejs.org/ . Library / renderer; not a visual-asset pack. | MIT, attribution and permission notice required when redistributing the library. Your install includes `node_modules/three/LICENSE`. Full notice below. |
| ws (`ws@8.18.3`) | Einar Otto Stangvik, Arnout Kazemier, Luigi Pinca and contributors, https://github.com/websockets/ws . Server-side WebSocket implementation. | MIT, attribution and permission notice required when redistributing the library. Your install includes `node_modules/ws/LICENSE`. Full notice below. |

Optional asset-build tools (Node, Python, Pillow, NumPy, SciPy, ffmpeg and the Vorbis encoder) are not embedded into the sound, art, or game executable by the rendering process. They are separate tools governed by their own distributions. The supplied images and Ogg play without installing asset-build tools.

## Bitstream / DejaVu attribution

Copyright (c) 2003 by Bitstream, Inc. All Rights Reserved. Bitstream Vera is a trademark of Bitstream, Inc. DejaVu changes are in public domain. The system UI font selected by a player's own browser or OS is not redistributed.

## Three.js license notice

```
The MIT License

Copyright © 2010-2025 three.js authors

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

## ws license notice

```
Copyright (c) 2011 Einar Otto Stangvik <einaros@gmail.com>
Copyright (c) 2013 Arnout Kazemier and contributors
Copyright (c) 2016 Luigi Pinca and contributors

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

```

## Development-only integration test dependency

Linkedom 0.18.12 is used only in the Node CPU-integration test, not the browser game or the production server. It and transitive dependencies are supplied under their package-stated licenses; their original license texts, notices, and package metadata are retained in the source/test archive. See package-lock.json and individual dependency directories.

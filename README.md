# Launch Profiles

![Made with AI](https://raw.githubusercontent.com/ajsem1337/ajsem1337/main/assets/made-with-ai.svg)
[![CI](https://github.com/ajsem1337/launch-profiles/actions/workflows/ci.yml/badge.svg)](https://github.com/ajsem1337/launch-profiles/actions/workflows/ci.yml)
[![CodeQL](https://github.com/ajsem1337/launch-profiles/actions/workflows/codeql.yml/badge.svg)](https://github.com/ajsem1337/launch-profiles/actions/workflows/codeql.yml)

A Millennium plugin for choosing additional launch arguments per title inside Steam.

## Installation and usage

1. Download `com.ajsem1337.launch-profiles.star` from a validated [release](https://github.com/ajsem1337/launch-profiles/releases), or build it with `npm ci && npm run build`.
2. Place the `.star` file in the Millennium plugins directory (typically `~/.local/share/millennium/plugins` on Linux), then enable Launch Profiles in Millennium's plugin list.
3. Open its settings in Steam, enter the title's numeric AppID, and save one or more named profiles. Use **Make default** to preselect a profile next time.
4. Choose a profile when pressing **Play** in Steam. **Cancel** returns to the library without starting anything.

The plugin leaves Steam's configured launch options, executable, working directory, and AppID intact. Steam appends the title's saved options after the additional arguments. The picker targets Play actions routed through Steam's `RunGame` UI method. Other launch paths may bypass it. Per-launch executable and working directory overrides are a future enhancement.

## Development

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```

## Releases

Versions use [Semantic Versioning](https://semver.org/). Document user-facing changes in [CHANGELOG.md](CHANGELOG.md). After validation, push a matching `vMAJOR.MINOR.PATCH` tag to run the release workflow and create a draft with the verified plugin archive.

MIT licensed.

<p align="center"><sub>Built by <a href="https://github.com/ajsem1337">ajsem</a> with AI assistance.</sub></p>

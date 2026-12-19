# Launch Profiles

![Made with AI](https://raw.githubusercontent.com/ajsem1337/ajsem1337/main/assets/made-with-ai.svg)
[![CI](https://github.com/ajsem1337/launch-profiles/actions/workflows/ci.yml/badge.svg)](https://github.com/ajsem1337/launch-profiles/actions/workflows/ci.yml)
[![CodeQL](https://github.com/ajsem1337/launch-profiles/actions/workflows/codeql.yml/badge.svg)](https://github.com/ajsem1337/launch-profiles/actions/workflows/codeql.yml)

Give any title in your Steam library several launch options, including non-Steam shortcuts.

Press **Play** and Steam asks which one to start, in the same dialog it uses for games that ship with several launch options. **Always use this option** remembers the answer. Change it later under **Properties → Selected Launch Option**.

## Installation

Requires [Millennium](https://steambrew.app) 3.7 or newer.

1. Download `com.ajsem1337.launch-profiles.star` from the [latest release](https://github.com/ajsem1337/launch-profiles/releases/latest).
2. Put it in Millennium's plugins directory (on Linux `~/.local/share/millennium/plugins`).
3. Enable **Launch Profiles** in Millennium's plugin list and restart Steam.

## Usage

1. Open the plugin's panel in Steam and enter the title's AppID.
2. Add profiles: a name and its launch arguments. The first profile is preselected.
3. Press **Play** on the title.

A profile's arguments are added to the title's saved launch options. A profile that contains `%command%` replaces them. The plugin sets the options for the start and then puts the saved ones back, also after a Steam crash. The AppID, play time, artwork and executable stay as they are, and titles without profiles are not touched.

Only starts from the Steam interface ask for a profile. Desktop shortcuts and `steam://` links start the title with its saved options. A different executable or working directory per profile is [not supported yet](https://github.com/ajsem1337/launch-profiles/issues/6).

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

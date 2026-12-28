<p align="center">
  <img src="https://raw.githubusercontent.com/ajsem1337/ajsem1337/main/assets/projects/launch-profiles.svg" alt="Launch Profiles" width="100%" />
</p>

![Made with AI](https://raw.githubusercontent.com/ajsem1337/ajsem1337/main/assets/made-with-ai.svg)
[![CI](https://img.shields.io/github/actions/workflow/status/ajsem1337/launch-profiles/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=F2C9DC&label=CI&labelColor=161B22)](https://github.com/ajsem1337/launch-profiles/actions/workflows/ci.yml)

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

A profile's arguments are added to the title's saved launch options. A profile that contains `%command%` replaces them. The saved options are put back after the start, also after a Steam crash.

Only starts from the Steam interface ask for a profile. Desktop shortcuts and `steam://` links start the title with its saved options. A different executable or working directory per profile is [not supported yet](https://github.com/ajsem1337/launch-profiles/issues/6).

## License

MIT: [LICENSE](LICENSE).

---

<p align="center"><sub>Built by <a href="https://github.com/ajsem1337">ajsem</a> with AI assistance.</sub></p>

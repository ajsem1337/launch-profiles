export interface Profile {
  name: string;
  args: string;
}

/** Profiles by AppID, in the order the picker shows them. */
export type Settings = Record<string, Profile[]>;

export function appId(value: string): string | undefined {
  if (!/^[0-9]{1,20}$/.test(value)) return;
  let id = BigInt(value);
  // A shortcut's 64-bit game ID carries its AppID in the upper half.
  if (id > 0xffffffffn && id <= 0xffffffffffffffffn && (id & 0xffffffffn) === 0x02000000n) {
    id >>= 32n;
  }
  if (id > 0n && id <= 0xffffffffn) return id.toString();
}

export function readSettings(value: unknown): Settings {
  if (value == null) return {};
  if (typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Launch Profiles settings');
  const settings: Settings = {};
  for (const [id, profiles] of Object.entries(value)) {
    if (appId(id) !== id || !Array.isArray(profiles)) throw new Error('Invalid title profiles');
    if (!profiles.length) continue;
    settings[id] = profiles.map((profile: Partial<Profile> | null) => {
      if (typeof profile?.name !== 'string' || !profile.name.trim() || typeof profile.args !== 'string') {
        throw new Error('Invalid launch profile');
      }
      return { name: profile.name, args: profile.args };
    });
  }
  return settings;
}

/** A profile with its own %command% replaces the saved options; any other is added to them. */
export function combineOptions(saved: string, args: string): string {
  return args.includes('%command%') ? args : [saved, args].filter(Boolean).join(' ');
}

export interface SteamOptions {
  get(id: string): Promise<string>;
  /** Resolves once Steam reports the new value. */
  set(id: string, options: string): Promise<void>;
}

/** The saved options of titles being started, kept on disk in case Steam exits before they are put back. */
export interface Journal {
  read(): Promise<Record<string, { saved: string; used: string }>>;
  write(entries: Record<string, { saved: string; used: string }>): Promise<void>;
}

async function restore(steam: SteamOptions, journal: Journal, id: string): Promise<void> {
  const { [id]: entry, ...rest } = await journal.read();
  if (!entry) return;
  // Options edited in the meantime belong to the user.
  if (await steam.get(id) === entry.used) await steam.set(id, entry.saved);
  await journal.write(rest);
}

export async function restoreAll(steam: SteamOptions, journal: Journal): Promise<void> {
  for (const id of Object.keys(await journal.read())) await restore(steam, journal, id);
}

/** Starts a title with a profile's arguments in its launch options, then puts the saved options back. */
export async function launchWith(
  steam: SteamOptions,
  journal: Journal,
  id: string,
  args: string,
  start: () => Promise<void>,
): Promise<void> {
  await restore(steam, journal, id);
  const saved = await steam.get(id);
  const used = combineOptions(saved, args);
  if (used === saved) return start();
  await journal.write({ ...await journal.read(), [id]: { saved, used } });
  try {
    await steam.set(id, used);
    await start();
  } finally {
    await restore(steam, journal, id);
  }
}

export type RunGame<Source> = (gameId: string, args: string, option: number, source: Source) => void;

export function installLaunchHook<Source>(
  apps: { RunGame: RunGame<Source> },
  profilesFor: (id: string) => Profile[] | undefined,
  choose: (id: string, profiles: Profile[]) => Promise<Profile | undefined>,
  launch: (id: string, profile: Profile, run: () => void) => Promise<void>,
  reportError: (error: unknown) => void,
): () => void {
  const original = apps.RunGame;
  let active = true;
  const pending = new Set<string>();

  const run: RunGame<Source> = function (this: typeof apps, gameId, args, option, source) {
    const start = () => original.call(this, gameId, args, option, source);
    const id = appId(String(gameId));
    const profiles = active && id ? profilesFor(id) : undefined;
    if (!id || !profiles?.length) return start();
    if (pending.has(id)) return;

    pending.add(id);
    void Promise.resolve().then(() => choose(id, profiles)).then(profile => {
      if (active && profile) return launch(id, profile, start);
    }).catch(reportError).finally(() => pending.delete(id));
  };
  apps.RunGame = run;
  if (apps.RunGame !== run) throw new Error('This Steam build does not expose a writable Play action');
  return () => {
    active = false;
    if (apps.RunGame === run) apps.RunGame = original;
  };
}

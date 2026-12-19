export interface Profile {
  id: string;
  name: string;
  args: string;
}

export interface TitleProfiles {
  defaultId: string;
  profiles: Profile[];
}

export type Settings = Record<string, TitleProfiles>;

export const storageKey = 'profilesV1';

export function appId(value: string): string | undefined {
  if (!/^[0-9]{1,20}$/.test(value)) return;
  let id = BigInt(value);
  if (id > 0xffffffffn && id <= 0xffffffffffffffffn && (id & 0xffffffffn) === 0x02000000n) {
    id >>= 32n;
  }
  if (id > 0n && id <= 0xffffffffn) return id.toString();
}

export function readSettings(value: unknown): Settings {
  if (value == null) return {};
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid Launch Profiles settings');
  }
  const settings: Settings = {};
  for (const [id, entry] of Object.entries(value)) {
    if (appId(id) !== id || !entry || !Array.isArray(entry.profiles)) {
      throw new Error('Invalid title profiles');
    }
    const profiles: Profile[] = entry.profiles.map((profile: Partial<Profile> | null) => {
      if (!profile || typeof profile.id !== 'string' || !profile.id ||
          typeof profile.name !== 'string' || !profile.name.trim() || typeof profile.args !== 'string') {
        throw new Error('Invalid launch profile');
      }
      return { id: profile.id, name: profile.name, args: profile.args };
    });
    if (new Set(profiles.map(profile => profile.id)).size !== profiles.length) {
      throw new Error('Duplicate launch profile IDs');
    }
    if (profiles.length) {
      settings[id] = {
        profiles,
        defaultId: profiles.find(profile => profile.id === entry.defaultId)?.id ?? profiles[0].id,
      };
    }
  }
  return settings;
}

export function extraArguments(original: string, profile: string): string {
  return [original, profile].filter(Boolean).join(' ');
}

export type RunGame<Source> = (gameId: string, args: string, option: number, source: Source) => void;

export function installLaunchHook<Source>(
  apps: { RunGame: RunGame<Source> },
  lookup: (id: string) => TitleProfiles | undefined,
  choose: (title: TitleProfiles) => Promise<Profile | undefined>,
  reportError: (error: unknown) => void,
): () => void {
  const original = apps.RunGame;
  let active = true;
  const pending = new Set<string>();

  const run: RunGame<Source> = function (this: typeof apps, gameId, args, option, source) {
    const id = appId(String(gameId));
    const title = active && id ? lookup(id) : undefined;
    if (!id || !title?.profiles.length) return original.call(this, gameId, args, option, source);
    if (pending.has(id)) return;

    pending.add(id);
    void Promise.resolve().then(() => choose(title)).then(profile => {
      if (active && profile) original.call(this, gameId, extraArguments(args, profile.args), option, source);
    }).catch(reportError).finally(() => pending.delete(id));
  };
  apps.RunGame = run;
  if (apps.RunGame !== run) throw new Error('This Steam build does not expose a writable Play action');
  return () => {
    active = false;
    if (apps.RunGame === run) apps.RunGame = original;
  };
}

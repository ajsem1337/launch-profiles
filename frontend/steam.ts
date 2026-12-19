import { pluginConfig, Router } from 'millennium';
import type { Journal, Profile, SteamOptions } from './profiles';

interface LaunchOption {
  nIndex: number;
  strDescription: string;
  strGameName: string;
  eType: number;
  bIsVRLaunchOption: boolean;
  bIsLaunchOptionTypeExemptFromGameTheater: boolean;
}

declare global {
  interface Window {
    /** Steam's own launch option dialog, exposed by a patch in backend/main.lua. */
    launchProfilesDialog?: (request: {
      appid: number;
      continue: (index: number) => void;
      onCancel: () => void;
      ownerWindow?: Window;
    }, options: LaunchOption[]) => Promise<void>;
  }
}

interface Overview {
  display_name: string;
  BIsShortcut(): boolean;
  GetGameID(): string;
}

const overview = (id: string) =>
  window.appStore.GetAppOverviewByAppID(Number(id)) as unknown as Overview | null;

export const titleName = (id: string): string | undefined => overview(id)?.display_name;

/** Steam remembers "Always use this option" by AppID and a hash of this list. */
export function launchOptions(id: string, profiles: Profile[]): LaunchOption[] {
  return profiles.map((profile, nIndex) => ({
    nIndex,
    strDescription: profile.name,
    strGameName: titleName(id) ?? '',
    eType: 0,
    bIsVRLaunchOption: false,
    bIsLaunchOptionTypeExemptFromGameTheater: false,
  }));
}

export function activeWindow(): Window {
  return window.SteamUIStore?.GetFocusedWindowInstance()?.BrowserWindow ??
    Router?.WindowStore?.SteamUIWindows[0]?.BrowserWindow ?? window;
}

/** Resolves with the details once they satisfy the condition. */
function launchOptionsOf(id: string, accept: (options: string) => boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      registration.unregister();
      reject(new Error(`Steam did not confirm the launch options of ${id}`));
    }, 5000);
    const registration = SteamClient.Apps.RegisterForAppDetails(Number(id), details => {
      const options = details?.strLaunchOptions ?? '';
      if (!details || !accept(options)) return;
      clearTimeout(timer);
      // Steam can call back before it returns the registration.
      queueMicrotask(() => registration.unregister());
      resolve(options);
    });
  });
}

export const steamOptions: SteamOptions = {
  get: id => launchOptionsOf(id, () => true),
  async set(id, options) {
    if (overview(id)?.BIsShortcut()) SteamClient.Apps.SetShortcutLaunchOptions(Number(id), options);
    else SteamClient.Apps.SetAppLaunchOptions(Number(id), options);
    await launchOptionsOf(id, current => current === options);
  },
};

const journalKey = 'restore';

export const journal: Journal = {
  read: async () => await pluginConfig.get(journalKey) ?? {},
  // @ts-expect-error The SDK types the value of this overload as a string; it takes any JSON value.
  write: entries => pluginConfig.set(journalKey, entries),
};

/** Runs a title and resolves when Steam has finished starting it, or did not begin to. */
export function startAndWait(id: string, run: () => void): Promise<void> {
  return new Promise(resolve => {
    let action: number | undefined;
    const done = () => {
      clearTimeout(timer);
      started.unregister();
      ended.unregister();
      resolve();
    };
    const started = SteamClient.Apps.RegisterForGameActionStart((gameAction, gameId) => {
      if (action !== undefined || String(gameId) !== String(overview(id)?.GetGameID())) return;
      action = gameAction;
      clearTimeout(timer);
    });
    const ended = SteamClient.Apps.RegisterForGameActionEnd(gameAction => {
      if (gameAction === action) done();
    });
    const timer = setTimeout(done, 10000);
    run();
  });
}

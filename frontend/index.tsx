import { ButtonItem, ConfirmModal, definePlugin, DropdownItem, pluginConfig, showModal, TextField } from 'millennium';
import { useState } from 'react';
import { appId, installLaunchHook, launchWith, readSettings, restoreAll } from './profiles';
import type { Profile, Settings } from './profiles';
import { activeWindow, journal, launchOptions, startAndWait, steamOptions, titleName } from './steam';

const settingsKey = 'profiles';
let settings: Settings = {};

/**
 * Called by the patched selector on a title's Properties page.
 * @ffi
 */
export const launchProfiles = {
  options: async (id: number) => launchOptions(String(id), settings[id] ?? []),
};

/** Only for Steam builds where the patch that exposes Steam's dialog no longer applies. */
function FallbackPicker({ id, profiles, select, closeModal }: {
  id: string;
  profiles: Profile[];
  select: (profile?: Profile) => void;
  closeModal?: () => void;
}) {
  const [selected, setSelected] = useState(0);
  return <ConfirmModal
    strTitle={titleName(id)}
    strOKButtonText="Play"
    closeModal={closeModal}
    onOK={() => select(profiles[selected])}
    onCancel={() => select()}
    strDescription={<DropdownItem
      label="Launch option"
      selectedOption={selected}
      rgOptions={profiles.map((profile, data) => ({ data, label: profile.name }))}
      onChange={option => setSelected(option.data)}
    />}
  />;
}

function choose(id: string, profiles: Profile[]): Promise<Profile | undefined> {
  return new Promise((resolve, reject) => {
    const dialog = window.launchProfilesDialog;
    if (!dialog) {
      showModal(<FallbackPicker id={id} profiles={profiles} select={resolve} />, activeWindow(),
        { fnOnClose: () => resolve(undefined) });
      return;
    }
    dialog({
      appid: Number(id),
      continue: index => resolve(profiles[index]),
      onCancel: () => resolve(undefined),
      ownerWindow: activeWindow(),
    }, launchOptions(id, profiles)).catch(reject);
  });
}

function reportError(error: unknown) {
  console.error(String(error));
  showModal(<ConfirmModal strTitle="Launch Profiles" strDescription={String(error)} bAlertDialog />, activeWindow());
}

async function save(next: Settings) {
  // @ts-expect-error The SDK types the value of this overload as a string; it takes any JSON value.
  await pluginConfig.set(settingsKey, next);
  settings = next;
}

function Editor() {
  const [input, setInput] = useState('');
  const [selected, setSelected] = useState(-1);
  const [name, setName] = useState('');
  const [args, setArgs] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const id = appId(input.trim());
  const profiles = (id && settings[id]) || [];

  function edit(index: number) {
    setSelected(index);
    setName(profiles[index]?.name ?? '');
    setArgs(profiles[index]?.args ?? '');
  }

  function open(value: string) {
    setInput(value);
    setSelected(-1);
    setName('');
    setArgs('');
    setMessage('');
  }

  async function commit(next: Profile[], index: number) {
    if (!id) return;
    setSaving(true);
    try {
      const others = { ...settings };
      delete others[id];
      await save(next.length ? { ...others, [id]: next } : others);
      setSelected(index);
      if (index < 0) {
        setName('');
        setArgs('');
      }
      setMessage('Saved.');
    } catch (error) {
      setMessage(String(error));
    } finally {
      setSaving(false);
    }
  }

  return <>
    <DropdownItem label="Configured titles" selectedOption={id ?? ''} disabled={saving} rgOptions={[
      { data: '', label: 'Other title' },
      ...Object.keys(settings).map(data => ({ data, label: titleName(data) ?? data })),
    ]} onChange={option => open(option.data)} />
    <TextField label="AppID" description={id && (titleName(id) ?? 'Not in this library')} value={input}
      disabled={saving} onChange={event => open(event.currentTarget.value)} />
    <DropdownItem label="Profile" selectedOption={selected} disabled={saving || !id} rgOptions={[
      { data: -1, label: 'New profile' },
      ...profiles.map((profile, data) => ({ data, label: profile.name })),
    ]} onChange={option => edit(option.data)} />
    <TextField label="Name" value={name} disabled={saving} onChange={event => setName(event.currentTarget.value)} />
    <TextField label="Launch arguments" value={args} disabled={saving} onChange={event => setArgs(event.currentTarget.value)} />
    <ButtonItem disabled={saving || !id || !name.trim()} onClick={() => {
      const profile = { name: name.trim(), args: args.trim() };
      if (selected < 0) void commit([...profiles, profile], profiles.length);
      else void commit(profiles.with(selected, profile), selected);
    }}>Save profile</ButtonItem>
    <ButtonItem disabled={saving || selected < 1} onClick={() => {
      void commit([profiles[selected], ...profiles.toSpliced(selected, 1)], 0);
    }}>Move to top</ButtonItem>
    <ButtonItem disabled={saving || selected < 0} onClick={() => {
      void commit(profiles.toSpliced(selected, 1), -1);
    }}>Delete profile</ButtonItem>
    <p role="status">{message}</p>
  </>;
}

export default definePlugin(async () => {
  const icon = <span aria-hidden="true">▶</span>;
  try {
    settings = readSettings(await pluginConfig.get<unknown>(settingsKey));
    const onDismount = installLaunchHook(SteamClient.Apps, id => settings[id], choose,
      (id, profile, run) => launchWith(steamOptions, journal, id, profile.args, () => startAndWait(id, run)),
      reportError);
    restoreAll(steamOptions, journal).catch(error => console.error(String(error)));
    console.log(`Ready. Steam's dialog: ${window.launchProfilesDialog ? 'available' : 'missing'}.`);
    return { icon, content: <Editor />, onDismount };
  } catch (error) {
    console.error(String(error));
    return { icon, content: <p>{`Launch Profiles is inactive: ${String(error)}`}</p> };
  }
});

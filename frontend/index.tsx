import { ButtonItem, ConfirmModal, definePlugin, DropdownItem, pluginConfig, showModal, TextField } from 'millennium';
import { useState } from 'react';
import { appId, installLaunchHook, readSettings, storageKey } from './profiles';
import type { Profile, Settings, TitleProfiles } from './profiles';

function Picker({ title, select }: { title: TitleProfiles; select: (profile?: Profile) => void }) {
  const [selected, setSelected] = useState(title.defaultId);
  return <ConfirmModal
    strTitle="Launch Profiles"
    strOKButtonText="Play"
    onCancel={() => select()}
    onEscKeypress={() => select()}
    strDescription={<DropdownItem
      label="Profile"
      selectedOption={selected}
      rgOptions={title.profiles.map(profile => ({ data: profile.id, label: profile.name }))}
      onChange={option => setSelected(String(option.data))}
    />}
    onOK={() => {
      const profile = title.profiles.find(candidate => candidate.id === selected);
      if (profile) select(profile);
    }}
  />;
}

function choose(title: TitleProfiles): Promise<Profile | undefined> {
  return new Promise(resolve => {
    let closed = false;
    const modal = showModal(<Picker title={title} select={profile => {
      if (closed) return;
      closed = true;
      resolve(profile);
      modal.Close();
    }} />, undefined, { fnOnClose: () => {
      closed = true;
      resolve(undefined);
    } });
  });
}

function Editor({ load, save, status }: {
  load: () => Settings;
  save: (settings: Settings) => Promise<void>;
  status: string;
}) {
  const [input, setInput] = useState('');
  const [name, setName] = useState('');
  const [args, setArgs] = useState('');
  const [selected, setSelected] = useState('');
  const [message, setMessage] = useState('');
  const id = appId(input.trim());
  const [settings, setSettings] = useState(load);
  const [saving, setSaving] = useState(false);
  const title = id ? settings[id] : undefined;
  const profiles = title?.profiles ?? [];

  async function commit(next: Settings) {
    if (saving) return false;
    setSaving(true);
    try {
      await save(next);
      setSettings(next);
      setMessage('Saved.');
      return true;
    } catch (error) {
      setMessage(String(error));
      return false;
    } finally {
      setSaving(false);
    }
  }

  function reset() {
    setSelected('');
    setName('');
    setArgs('');
  }

  async function saveProfile() {
    if (!id || !name.trim()) return;
    const profile = { id: selected || crypto.randomUUID(), name: name.trim(), args: args.trim() };
    const next = selected ? profiles.map(existing => existing.id === selected ? profile : existing) :
      [...profiles, profile];
    if (await commit({ ...settings, [id]: { defaultId: title?.defaultId ?? profile.id, profiles: next } })) {
      setSelected(profile.id);
    }
  }

  return <>
    <p>{status}</p>
    <TextField label="AppID" value={input} disabled={saving} onChange={event => {
      setInput(event.currentTarget.value);
      reset();
      setMessage('');
    }} />
    <DropdownItem label="Edit profile" selectedOption={selected} disabled={saving} rgOptions={[
      { data: '', label: 'New profile' },
      ...profiles.map(profile => ({
        data: profile.id,
        label: profile.id === title?.defaultId ? `${profile.name} (default)` : profile.name,
      })),
    ]} onChange={option => {
      const profile = profiles.find(candidate => candidate.id === option.data);
      if (!profile) return reset();
      setSelected(profile.id);
      setName(profile.name);
      setArgs(profile.args);
    }} />
    <TextField label="Name" value={name} disabled={saving} onChange={event => setName(event.currentTarget.value)} />
    <TextField label="Additional launch arguments" value={args} disabled={saving} onChange={event => setArgs(event.currentTarget.value)} />
    <ButtonItem disabled={saving || !id || !name.trim()} onClick={saveProfile}>Save profile</ButtonItem>
    <ButtonItem disabled={saving || !title || !selected || selected === title.defaultId} onClick={() => {
      if (id && title && selected) void commit({ ...settings, [id]: { ...title, defaultId: selected } });
    }}>Make default</ButtonItem>
    <ButtonItem disabled={saving || !title || !selected} onClick={async () => {
      if (!id || !title) return;
      const next = { ...settings };
      const remaining = profiles.filter(profile => profile.id !== selected);
      if (remaining.length) {
        next[id] = { profiles: remaining, defaultId: title.defaultId === selected ? remaining[0].id : title.defaultId };
      } else {
        delete next[id];
      }
      if (await commit(next)) reset();
    }}>Delete profile</ButtonItem>
    <p role="status">{message}</p>
  </>;
}

export default definePlugin(async () => {
  let settings: Settings = {};
  let onDismount: (() => void) | undefined;
  let status = 'Profiles are selected when you press Play. Your default is preselected.';
  try {
    settings = readSettings(await pluginConfig.get<unknown>(storageKey));
    onDismount = installLaunchHook(SteamClient.Apps, id => settings[id], choose, error => {
      console.error(String(error));
      showModal(<ConfirmModal strTitle="Launch Profiles" strDescription="Could not open a launch profile." bAlertDialog />);
    });
    console.log('Play handler installed.');
  } catch (error) {
    status = `Launch Profiles is inactive: ${String(error)}`;
    console.error(status);
  }
  return {
    icon: <span aria-hidden="true">▶</span>,
    content: onDismount ? <Editor status={status} load={() => settings} save={async next => {
      // Starlight's types use the explicit-plugin overload's string type for this value.
      // @ts-expect-error The implicit-plugin overload accepts JSON values.
      await pluginConfig.set(storageKey, next);
      settings = next;
    }} /> : <p>{status}</p>,
    onDismount,
  };
});

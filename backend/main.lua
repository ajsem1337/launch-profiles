local millennium = require("millennium")

local file = [[chunk~[0-9a-f]+\.js]]

return {
    on_load = function()
        millennium.ready()
    end,
    -- Reuse Steam's own launch option controls. Each patch does nothing if Steam changes the code it looks for.
    -- In a replacement, a group number must not be followed by a letter: \2value would name a group "2value".
    patches = {
        -- The dialog shown when a game has several launch options.
        {
            find = [=[async function [\w$]+\([\w$]+,[\w$]+\)\{let [\w$]+=[\w$]+\.GetAppOverviewByAppID\([\w$]+\.appid\);if\(console\.log\(.showing launch options]=],
            file = file,
            transforms = {
                {
                    match = [=[async function ([\w$]+)\(]=],
                    replace = [=[globalThis.launchProfilesDialog=\1;async function \1(]=],
                },
            },
        },
        -- "Selected Launch Option" in Properties: lists profiles when asked to.
        {
            find = [=[function [\w$]+\([\w$]+\)\{let\{details:[\w$]+\}=[\w$]+,\[[\w$]+,[\w$]+\]=[\w$]+\.useState\(\),[\w$]+=[\w$]+\([\w$]+\.unAppID,[\w$]+\),[\w$]+=[\w$]+\(\);if\([\w$]+\.useEffect\(\(\)=>\{SteamClient\.Apps\.GetLaunchOptionsForApp\([\w$]+\.unAppID\)]=],
            file = file,
            transforms = {
                {
                    match = [=[function ([\w$]+)\(([\w$]+)\)\{(.*)SteamClient\.Apps\.GetLaunchOptionsForApp\(([\w$]+)\.unAppID\)]=],
                    replace = [=[globalThis.launchProfilesSelector=\1;function \1(\2){\3(\2.launchProfiles?#{{self}}.launchProfiles.options(\4.unAppID):SteamClient.Apps.GetLaunchOptionsForApp(\4.unAppID))]=],
                },
            },
        },
        -- Properties of a Steam game.
        {
            find = [=[AppProperties_LaunchOptionsSection.\),children:\[\(0,[\w$]+\.jsx\)\([\w$]+,\{details:[\w$]+\}\),]=],
            file = file,
            transforms = {
                {
                    match = [=[\(0,([\w$]+)\.jsx\)\(([\w$]+),\{details:([\w$]+)\}\),]=],
                    replace = [=[(0,\1.jsx)(\2,{details:\3}),(0,\1.jsx)(\2,{details:\3,launchProfiles:!0}),]=],
                },
            },
        },
        -- Properties of a non-Steam shortcut, which has no such control.
        {
            find = [=[\(0,[\w$]+\.jsx\)\([\w$]+,\{className:[\w$]+,spellCheck:!1,value:[\w$]+\.strLaunchOptions,setValue:[\w$]+=>SteamClient\.Apps\.SetShortcutLaunchOptions\(]=],
            file = file,
            transforms = {
                {
                    match = [=[^\(0,([\w$]+)\.jsx\)(.*value:)([\w$]+)\.strLaunchOptions]=],
                    replace = [=[(0,\1.jsx)(globalThis.launchProfilesSelector||(()=>null),{details:\3,launchProfiles:!0}),(0,\1.jsx)\2\3.strLaunchOptions]=],
                },
            },
        },
    },
}

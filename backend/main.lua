local millennium = require("millennium")
local logger = require("logger")

return {
    on_load = function()
        millennium.ready()
    end,
    on_frontend_loaded = function()
        logger:info("Launch Profiles frontend is ready.")
    end,
}

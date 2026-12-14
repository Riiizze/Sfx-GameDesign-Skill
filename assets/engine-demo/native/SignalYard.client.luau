-- Example for an isolated local place, not for a live game.
-- LocalScript children: CueSheet (StringValue, raw JSON), Source & Target
-- (ObjectValues pointing to workspace Attachments), Clips (Folder of Sounds).
local HttpService = game:GetService("HttpService")
local ContentProvider = game:GetService("ContentProvider")
local SoundService = game:GetService("SoundService")
local Debris = game:GetService("Debris")

local sheet = HttpService:JSONDecode(script:WaitForChild("CueSheet").Value)
assert(sheet.schemaVersion == 1, "Unsupported schema")
local parents = {
    source = script:WaitForChild("Source").Value,
    target = script:WaitForChild("Target").Value,
    ui = SoundService,
}
for name, parent in pairs(parents) do
    if name ~= "ui" then assert(parent:IsA("Attachment") or parent:IsA("BasePart")) end
end
local bank = script:WaitForChild("Clips")
local routes, samples, used, accepted = {}, {}, {}, {}
for _, cue in ipairs(sheet.cues) do
    local route = cue.trigger .. ":" .. (cue.marker or cue.outcome or cue.id)
    assert(not routes[route] and parents[cue.emitter], "Bad route: " .. route)
    local name = cue.variants[1].file:match("^wav/([a-z0-9_]+)%.wav$")
    local sound = name and bank:FindFirstChild(name)
    assert(sound and sound:IsA("Sound") and sound.SoundId ~= "", "Missing authorized sound: " .. cue.id)
    routes[route] = { cue = cue, sound = sound }
    table.insert(samples, sound)
end
ContentProvider:PreloadAsync(samples)
for _, sound in ipairs(samples) do
    assert(sound.IsLoaded, "Audio not loaded: " .. sound.Name)
end

local function dispatch(e)
    local row = routes[e.trigger .. ":" .. e.signal]
    if not row then return end
    local cue = row.cue
    if cue.phase == "outcome" then
        local key = e.castId .. ":" .. e.hitIndex
        if e.castId == "" or e.hitIndex < 0 or used[key] then return end
        used[key] = true
    end
    local voice = row.sound:Clone()
    voice.Looped, voice.PlayOnRemove = false, false
    voice.Volume = 0.55
    voice.Parent = parents[cue.emitter]
    voice.Ended:Once(function() voice:Destroy() end)
    Debris:AddItem(voice, 5)
    voice:Play()
    table.insert(accepted, cue.id)
end

-- A small finite fixture; do not replay this timer in production. Supply
-- authenticated result events separately from animation marker callbacks.
local start = os.clock()
for _, event in ipairs(sheet.scenario) do
    local remaining = event.atMs / 1000 - (os.clock() - start)
    if remaining > 0 then task.wait(remaining) end
    dispatch(event)
end
assert(table.concat(accepted, ",") == table.concat(sheet.expected, ","), "Bad route ordering")
print("ACCEPTED=" .. HttpService:JSONEncode(accepted))

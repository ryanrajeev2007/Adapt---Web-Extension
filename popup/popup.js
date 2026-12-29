const toggle = document.getElementById("accessibilityToggle");
const smaller = document.getElementById("textSmaller");
const larger = document.getElementById("textLarger");
const contrastOff = document.getElementById("contrastOff");
const contrastOn = document.getElementById("contrastOn");
const status = document.getElementById("popupStatus");
let profile = {};
let ready = false;
let saving = false;
let storedProfile = {};
let storedEnabled = true;

function textScale() {
    if (!profile.largeText) return 1;
    return typeof profile.textScale === "number" && Number.isFinite(profile.textScale)
        ? Math.max(1, Math.min(1.6, profile.textScale)) : 1.15;
}

function render() {
    const unavailable = !ready || saving || !toggle.checked;
    toggle.disabled = !ready || saving;
    smaller.disabled = unavailable || textScale() <= 1;
    larger.disabled = unavailable || textScale() >= 1.6;
    contrastOff.disabled = unavailable || !profile.highContrast;
    contrastOn.disabled = unavailable || !!profile.highContrast;
    document.getElementById("textSizeValue").textContent = Math.round(textScale() * 100) + "%";
    document.getElementById("contrastValue").textContent = profile.highContrast ? "High" : "Default";
    document.querySelector(".status-dot").style.opacity = toggle.checked ? "1" : "0.3";
}

function save(values) {
    if (!ready || saving) return;
    saving = true;
    render();
    chrome.storage.local.set(values, () => {
        saving = false;
        if (chrome.runtime.lastError) {
            profile = storedProfile;
            toggle.checked = storedEnabled;
        } else {
            storedProfile = profile;
            storedEnabled = toggle.checked;
        }
        status.textContent = chrome.runtime.lastError
            ? "Could not save settings. Reopen Adapt and try again."
            : toggle.checked ? "Saved. Applies to supported web pages." : "Adapt is paused.";
        render();
    });
}

const changedKeys = new Set();
chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    for (const key of Object.keys(changes)) changedKeys.add(key);
    if ("adaptProfile" in changes) profile = storedProfile = changes.adaptProfile.newValue || {};
    if ("accessibilityEnabled" in changes) toggle.checked = storedEnabled = changes.accessibilityEnabled.newValue !== false;
    render();
});
chrome.storage.local.get(["adaptProfile", "accessibilityEnabled"], result => {
    if (chrome.runtime.lastError) {
        status.textContent = "Could not load settings. Reopen Adapt and try again.";
        return;
    }
    if (!changedKeys.has("adaptProfile")) profile = storedProfile = result.adaptProfile || {};
    if (!changedKeys.has("accessibilityEnabled")) toggle.checked = storedEnabled = result.accessibilityEnabled !== false;
    ready = true;
    render();
});

toggle.addEventListener("change", () => save({ accessibilityEnabled: toggle.checked }));
function resizeText(direction) {
    if (!ready || saving || !toggle.checked) return;
    const scale = Math.max(1, Math.min(1.6, Math.round((textScale() + direction * 0.15) * 100) / 100));
    profile = { ...profile, largeText: scale > 1, textScale: scale };
    save({ adaptProfile: profile });
}
smaller.addEventListener("click", () => resizeText(-1));
larger.addEventListener("click", () => resizeText(1));
function setContrast(highContrast) {
    if (!ready || saving || !toggle.checked) return;
    profile = { ...profile, highContrast };
    save({ adaptProfile: profile });
}
contrastOff.addEventListener("click", () => setContrast(false));
contrastOn.addEventListener("click", () => setContrast(true));

for (const selector of [".profile-card", ".settings", ".settings-row"]) {
    document.querySelector(selector).addEventListener("click", () => {
        chrome.tabs.create({ url: chrome.runtime.getURL("profile/profile.html") });
    });
}
render();

const saveButton = document.getElementById("saveProfile");
const status = document.getElementById("status");
let savedProfile = {};
saveButton.disabled = true;


// Load saved profile when the page opens
chrome.storage.local.get(["adaptProfile"], (result) => {

    const profile = result.adaptProfile;
    if (chrome.runtime.lastError) {
        status.textContent = "Could not load profile. Reopen settings and try again.";
        return;
    }
    savedProfile = profile || {};
    saveButton.disabled = false;

    if (!profile) {
        return;
    }

    document.getElementById("largeText").checked = profile.largeText || false;
    document.getElementById("moreSpacing").checked = profile.moreSpacing || false;
    document.getElementById("dyslexiaFont").checked = profile.dyslexiaFont || false;
    document.getElementById("readAloud").checked = profile.readAloud || false;

    document.getElementById("highContrast").checked = profile.highContrast || false;
    document.getElementById("largeButtons").checked = profile.largeButtons || false;

    document.getElementById("reduceMotion").checked = profile.reduceMotion || false;
    document.getElementById("simplifyPages").checked = profile.simplifyPages || false;

    document.getElementById("voiceAssistant").checked = profile.voiceAssistant || false;

});


// Save profile
saveButton.addEventListener("click", () => {

    const profile = {
        ...savedProfile,

        largeText: document.getElementById("largeText").checked,
        moreSpacing: document.getElementById("moreSpacing").checked,
        dyslexiaFont: document.getElementById("dyslexiaFont").checked,
        readAloud: document.getElementById("readAloud").checked,

        highContrast: document.getElementById("highContrast").checked,
        largeButtons: document.getElementById("largeButtons").checked,

        reduceMotion: document.getElementById("reduceMotion").checked,
        simplifyPages: document.getElementById("simplifyPages").checked,

        voiceAssistant: document.getElementById("voiceAssistant").checked

    };
    profile.textScale = profile.largeText
        ? (savedProfile.largeText ? savedProfile.textScale || 1.15 : 1.15) : 1;


    chrome.storage.local.set({
        adaptProfile: profile
    }, () => {
        if (chrome.runtime.lastError) {
            status.textContent = "Could not save profile. Please try again.";
            return;
        }
        savedProfile = profile;

        status.textContent = "Profile saved!";
        status.style.color = "#ff1738";

    });

});

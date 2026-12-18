const saveButton = document.getElementById("saveProfile");
const status = document.getElementById("status");


// Load saved profile when the page opens
chrome.storage.local.get(["adaptProfile"], (result) => {

    const profile = result.adaptProfile;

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


    chrome.storage.local.set({
        adaptProfile: profile
    }, () => {

        status.textContent = "Profile saved!";
        status.style.color = "#ff1738";

    });

});
const toggle = document.getElementById("accessibilityToggle");

// Load saved accessibility setting when popup opens
chrome.storage.local.get(["accessibilityEnabled"], (result) => {

    if (result.accessibilityEnabled !== undefined) {
        toggle.checked = result.accessibilityEnabled;
    }

});


// Save accessibility setting whenever it changes
toggle.addEventListener("change", () => {

    const enabled = toggle.checked;

    chrome.storage.local.set({
        accessibilityEnabled: enabled
    });

    console.log(
        enabled
            ? "Adapt accessibility: ON"
            : "Adapt accessibility: OFF"
    );

});


// Open Profile page
const profileCard = document.querySelector(".profile-card");

profileCard.addEventListener("click", () => {

    chrome.tabs.create({
        url: chrome.runtime.getURL("profile/profile.html")
    });

});
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const { questions } = require("../profile/questions.js");
const { createQuestionnaire } = require("../profile/questionnaire.js");

function harness(initial = {}) {
    const data = structuredClone(initial);
    const listeners = [];
    const elements = new Map();
    const opened = [];
    const spoken = [];
    let cancellations = 0;
    class Element {
        constructor(id = "") {
            this.id = id;
            this.style = {};
            this.events = {};
            this.children = [];
            this.checked = false;
            this.disabled = false;
            this.textContent = "";
            this.attributes = {};
            this.parentElement = null;
        }
        addEventListener(type, callback) { this.events[type] = callback; }
        click() { if (!this.disabled) this.events.click?.(); }
        appendChild(child) {
            this.children.push(child);
            child.parentElement = this;
            if (child.id) elements.set(child.id, child);
        }
        remove() {
            elements.delete(this.id);
            for (const child of this.children) child.remove();
            if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(child => child !== this);
            this.parentElement = null;
        }
        setAttribute(name, value) { this.attributes[name] = value; }
        getAttribute(name) { return this.attributes[name]; }
        hasAttribute(name) { return name in this.attributes; }
        getBoundingClientRect() { return { width: 100, height: 20 }; }
        closest() { return this.excluded ? this : null; }
        querySelectorAll() { return this.blocks || []; }
    }
    const node = id => {
        if (!elements.has(id)) elements.set(id, new Element(id));
        return elements.get(id);
    };
    for (const id of ["accessibilityToggle", "textSmaller", "textLarger", "contrastOff", "contrastOn",
        "popupStatus", "textSizeValue", "contrastValue", "saveProfile", "status", ...questions.map(question => question.id)]) node(id);
    const root = new Element();
    const body = new Element();
    root.appendChild(body);
    const document = {
        body, documentElement: root,
        getElementById: id => elements.get(id) || null,
        querySelector: selector => selector.startsWith(".") ? node(selector) : null,
        querySelectorAll: () => [],
        createElement: () => new Element(),
        addEventListener() {}
    };
    const chrome = {
        runtime: { getURL: file => "chrome-extension://adapt/" + file },
        tabs: { create: options => opened.push(options) },
        storage: {
            onChanged: { addListener: callback => listeners.push(callback) },
            local: {
                get(keys, callback) { callback(Object.fromEntries(keys.map(key => [key, data[key]]))); },
                set(values, callback) {
                    const changes = {};
                    for (const [key, value] of Object.entries(values)) {
                        changes[key] = { oldValue: data[key], newValue: structuredClone(value) };
                        data[key] = structuredClone(value);
                    }
                    for (const listener of listeners) listener(changes, "local");
                    callback?.();
                }
            }
        }
    };
    const speechSynthesis = {
        getVoices: () => [], addEventListener() {},
        speak: utterance => spoken.push(utterance),
        cancel: () => { cancellations++; }
    };
    const context = vm.createContext({
        chrome, document, console: { log() {}, error() {} },
        window: { speechSynthesis, getComputedStyle: element => ({ display: element.hidden ? "none" : "block", visibility: "visible", opacity: "1" }) },
        SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
        setTimeout: callback => callback()
    });
    const run = file => vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
    return { data, node, document, chrome, run, opened, spoken, Element, cancellations: () => cancellations };
}

test("popup Text Size changes a page without a profile, persists, clamps and reverses", () => {
    const app = harness();
    app.run("content/content.js");
    app.run("popup/popup.js");
    app.node("textLarger").click();
    assert.equal(app.data.adaptProfile.largeText, true);
    assert.equal(app.data.adaptProfile.textScale, 1.15);
    assert.match(app.node("adapt-accessibility-styles").textContent, /zoom: 1\.15 !important/);
    for (let count = 0; count < 8; count++) app.node("textLarger").click();
    assert.equal(app.data.adaptProfile.textScale, 1.6);
    assert.equal(app.node("textLarger").disabled, true);
    for (let count = 0; count < 8; count++) app.node("textSmaller").click();
    assert.equal(app.data.adaptProfile.largeText, false);
    assert.doesNotMatch(app.node("adapt-accessibility-styles").textContent, /zoom:/);
    assert.equal(app.document.documentElement.children.filter(child => child.id === "adapt-accessibility-styles").length, 1);
    const reopened = harness(app.data);
    reopened.run("popup/popup.js");
    assert.equal(reopened.node("textSizeValue").textContent, "100%");
});

test("legacy profile features apply live, contrast has a background, and disabling restores the page", () => {
    const app = harness({ adaptProfile: { largeText: true, moreSpacing: true, dyslexiaFont: true,
        highContrast: true, largeButtons: true, reduceMotion: true, readAloud: true } });
    app.run("content/content.js");
    app.run("popup/popup.js");
    const css = app.node("adapt-accessibility-styles").textContent;
    for (const rule of [/zoom: 1\.15/, /line-height: 1\.8/, /font-family: "AdaptDyslexic"/,
        /background-color: #111111/, /color: #ffffff/, /min-height: 48px/, /animation-delay: 0ms/]) assert.match(css, rule);
    assert.ok(app.document.getElementById("adapt-voice-button"));
    app.node("contrastOff").click();
    assert.doesNotMatch(app.node("adapt-accessibility-styles").textContent, /background-color:/);
    app.node("contrastOn").click();
    assert.match(app.node("adapt-accessibility-styles").textContent, /background-color:/);
    app.node("accessibilityToggle").checked = false;
    app.node("accessibilityToggle").events.change();
    assert.equal(app.document.getElementById("adapt-accessibility-styles"), null);
    assert.equal(app.document.getElementById("adapt-floating-control"), null);
    assert.equal(app.node("textLarger").disabled, true);
    assert.equal(app.data.adaptProfile.largeText, true);
    app.node("accessibilityToggle").checked = true;
    app.node("accessibilityToggle").events.change();
    assert.ok(app.document.getElementById("adapt-accessibility-styles"));
    app.chrome.storage.local.set({ adaptProfile: undefined });
    assert.doesNotMatch(app.node("adapt-accessibility-styles").textContent, /zoom:|background-color:/);
    assert.equal(app.document.getElementById("adapt-floating-control"), null);
});

test("initial disabled state is respected and a delayed initial read cannot overwrite a toggle update", () => {
    const app = harness({ accessibilityEnabled: false, adaptProfile: { largeText: true } });
    let completeRead;
    app.chrome.storage.local.get = (keys, callback) => { completeRead = callback; };
    app.run("content/content.js");
    app.chrome.storage.local.set({ accessibilityEnabled: false });
    completeRead({ accessibilityEnabled: true, adaptProfile: { largeText: true } });
    assert.equal(app.document.getElementById("adapt-accessibility-styles"), null);
    app.chrome.storage.local.set({ accessibilityEnabled: true });
    assert.match(app.node("adapt-accessibility-styles").textContent, /zoom: 1\.15/);
    const disabled = harness(app.data);
    disabled.data.accessibilityEnabled = false;
    disabled.run("content/content.js");
    assert.equal(disabled.document.getElementById("adapt-accessibility-styles"), null);
});

test("profile save preserves popup scale and unrelated fields; guided review remains explicit", () => {
    const app = harness({ adaptProfile: { largeText: true, textScale: 1.45, custom: "keep" } });
    app.run("profile/profile.js");
    app.node("saveProfile").click();
    assert.equal(app.data.adaptProfile.textScale, 1.45);
    assert.equal(app.data.adaptProfile.custom, "keep");
    const guide = createQuestionnaire(questions, app.data.adaptProfile);
    guide.next();
    for (const question of questions) guide.answer(question.id !== "largeText");
    assert.equal(app.data.adaptProfile.largeText, true);
    for (const [id, value] of Object.entries(guide.answers())) app.node(id).checked = value;
    assert.equal(app.data.adaptProfile.largeText, true);
    app.node("saveProfile").click();
    assert.equal(app.data.adaptProfile.textScale, 1);
    assert.equal(app.data.adaptProfile.readAloud, true);
    app.node("largeText").checked = true;
    app.node("saveProfile").click();
    assert.equal(app.data.adaptProfile.textScale, 1.15);
});

test("read aloud uses visible live blocks, leaves DOM intact, and cancels on disable", () => {
    const app = harness({ adaptProfile: { readAloud: true } });
    const paragraph = new app.Element();
    paragraph.textContent = "This is readable page content.";
    const hidden = new app.Element();
    hidden.hidden = true;
    hidden.textContent = "Hidden text.";
    const navigation = new app.Element();
    navigation.excluded = true;
    navigation.textContent = "Navigation text.";
    for (const element of [paragraph, hidden, navigation]) app.document.body.appendChild(element);
    app.document.body.blocks = [paragraph, hidden, navigation];
    app.run("content/content.js");
    app.node("adapt-voice-button").click();
    assert.equal(app.spoken.length, 1);
    assert.equal(app.spoken[0].text, paragraph.textContent);
    assert.ok(app.document.body.children.includes(navigation));
    app.chrome.storage.local.set({ accessibilityEnabled: false });
    assert.equal(app.cancellations(), 2);
    app.spoken[0].onend();
    assert.equal(app.spoken.length, 1);
});

test("both settings entry points and profile open the existing profile page", () => {
    const app = harness();
    app.run("popup/popup.js");
    for (const selector of [".settings", ".settings-row", ".profile-card"]) app.node(selector).click();
    assert.equal(app.opened.length, 3);
    assert.ok(app.opened.every(item => item.url.endsWith("/profile/profile.html")));
});

test("popup reflects incoming saved profiles and rolls back failed writes", () => {
    const app = harness();
    app.run("popup/popup.js");
    app.chrome.storage.local.set({ adaptProfile: { largeText: true, textScale: 1.3, moreSpacing: true } });
    assert.equal(app.node("textSizeValue").textContent, "130%");
    app.chrome.storage.local.set = (values, callback) => {
        app.chrome.runtime.lastError = { message: "Storage failed" };
        callback();
        delete app.chrome.runtime.lastError;
    };
    app.node("textLarger").click();
    assert.equal(app.node("textSizeValue").textContent, "130%");
    assert.match(app.node("popupStatus").textContent, /Could not save/);
    assert.equal(app.data.adaptProfile.textScale, 1.3);
});

test("invalid saved scaling cannot inject CSS or grow a page without bounds", () => {
    for (const [value, expected] of [["2; color: red", 1.15], [100, 1.6], [NaN, 1.15]]) {
        const app = harness({ adaptProfile: { largeText: true, textScale: value } });
        app.run("content/content.js");
        assert.ok(app.node("adapt-accessibility-styles").textContent.includes("zoom: " + expected + " !important"));
        assert.doesNotMatch(app.node("adapt-accessibility-styles").textContent, /color: red/);
    }
});

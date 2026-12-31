const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { questions, clips } = require("../profile/questions.js");
const { createQuestionnaire, createPlayer } = require("../profile/questionnaire.js");
const { catalog, generateClip, generate, approve, verify } = require("../scripts/generate-audio.cjs");

const manifest = require("../manifest.json");
test("nine fixed questions exactly match the original profile checkbox IDs", async () => {
    const html = await fs.readFile(path.join(__dirname, "../profile/profile.html"), "utf8");
    const ids = [...html.matchAll(/<input type="checkbox" id="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(questions.map(q => q.id), ids);
    assert.equal(clips.length, 11);
    assert.equal(new Set(clips.map(c => c.id)).size, 11);
});
test("extension requires no new permissions, remote host or background worker", () => {
    assert.deepEqual(manifest.permissions, ["storage"]);
    assert.equal(manifest.background, undefined);
    assert.equal(manifest.host_permissions, undefined);
    assert.equal(manifest.optional_host_permissions, undefined);
});
test("answers retain existing settings until review, including backward navigation", () => {
    const existing = Object.fromEntries(questions.map(q => [q.id, false]));
    const draft = createQuestionnaire(questions, existing);
    draft.next();
    draft.answer(true);
    draft.back();
    assert.equal(draft.current().id, "largeText");
    draft.answer(false);
    for (let i = 1; i < questions.length; i++) draft.answer(true);
    assert.ok(draft.complete());
    assert.equal(draft.answers().largeText, false);
    assert.equal(draft.answers().voiceAssistant, true);
    assert.equal(existing.voiceAssistant, false);
});
test("approved exact text and file path use packaged audio", async () => {
    const first = clips[0];
    const calls = [];
    const player = createPlayer({
        clips, getManifest: async () => ({ version: 1, language: "en", clips: { [first.id]: { text: first.text, file: "en/" + first.id + ".mp3", approved: true } } }),
        playClip: file => { calls.push(file); return { done: Promise.resolve(), cancel() {} }; },
        playLocal: () => assert.fail("local fallback"), notify() {}
    });
    await player.play(first.id);
    assert.deepEqual(calls, ["en/intro.mp3"]);
});
test("unapproved, stale or path-injected audio is never played", async () => {
    for (const entry of [
        { text: clips[0].text, file: "en/intro.mp3", approved: false },
        { text: "stale", file: "en/intro.mp3", approved: true },
        { text: clips[0].text, file: "https://bad.example/clip.mp3", approved: true }
    ]) {
        let spoken = "";
        const player = createPlayer({
            clips, getManifest: async () => ({ version: 1, language: "en", clips: { intro: entry } }),
            playClip: () => assert.fail("unapproved audio"),
            playLocal: text => { spoken = text; return { done: Promise.resolve(), cancel() {} }; },
            notify() {}
        });
        await player.play("intro");
        assert.equal(spoken, clips[0].text);
    }
});
test("missing manifest falls back without any ElevenLabs request", async () => {
    let count = 0;
    const player = createPlayer({
        clips, getManifest: async () => null,
        playClip: () => assert.fail("unexpected audio"),
        playLocal: () => { count++; return { done: Promise.resolve(), cancel() {} }; },
        notify() {}
    });
    await player.play("intro");
    assert.equal(count, 1);
});
test("stop cancels old audio and prevents stale fallback", async () => {
    let ready, fail, cancelled = 0;
    const started = new Promise(resolve => ready = resolve);
    const player = createPlayer({
        clips, getManifest: async () => ({ version: 1, language: "en", clips: { intro: { text: clips[0].text, file: "en/intro.mp3", approved: true } } }),
        playClip() { ready(); return { done: new Promise((_, reject) => fail = reject), cancel() { cancelled++; fail(Error("stop")); } }; },
        playLocal: () => assert.fail("stale fallback"), notify() {}
    });
    const playing = player.play("intro");
    await started;
    player.stop();
    await playing;
    assert.equal(cancelled, 1);
});
test("generator uses Welfare Navigator's v3 preset and fixed URL", async () => {
    const bytes = Buffer.alloc(256); bytes.write("ID3");
    const output = await generateClip(clips[0], { key: "test", voice: "voice1", fetcher: async (url, options) => {
        assert.equal(url, "https://api.elevenlabs.io/v1/text-to-speech/voice1?output_format=mp3_44100_128");
        assert.equal(options.headers["xi-api-key"], "test");
        const body = JSON.parse(options.body);
        assert.equal(body.text, clips[0].text);
        assert.equal(body.model_id, "eleven_v3");
        assert.deepEqual(body.voice_settings, { stability: 0.5, similarity_boost: 0.75 });
        return new Response(bytes, { headers: { "content-type": "audio/mpeg" } });
    } });
    assert.deepEqual(output, bytes);
    assert.equal(catalog().length, 11);
});
test("API failures stop immediately, invalid voice IDs never reach the network", async () => {
    let calls = 0;
    await assert.rejects(generateClip(clips[0], { key: "test", voice: "voice", fetcher: async () => { calls++; return new Response("", { status: 429 }); } }));
    assert.equal(calls, 1);
    await assert.rejects(generateClip(clips[0], { key: "test", voice: "../invalid", fetcher: () => assert.fail("network") }));
});
test("generation, explicit approval and hash verification are separate stages", async () => {
    const base = await fs.mkdtemp(path.join(os.tmpdir(), "adapt-audio-test-"));
    try {
        const bytes = Buffer.alloc(256); bytes.write("ID3");
        const selection = [clips[0]];
        let calls = 0;
        const options = { base, selection, key: "test", voice: "voice", fetcher: async () => { calls++; return new Response(bytes, { headers: { "content-type": "audio/mpeg" } }); } };
        await generate(options);
        await generate(options);
        assert.equal(calls, 1);
        await fs.writeFile(path.join(base, "manifest.json"), JSON.stringify({ version: 1, language: "en", clips: {} }));
        assert.equal(await verify(base), 0);
        await approve({ base, selection });
        assert.equal(await verify(base), 1);
        await fs.writeFile(path.join(base, "en", "intro.mp3"), Buffer.concat([bytes, Buffer.from("tampered")]));
        await assert.rejects(verify(base));
    } finally { await fs.rm(base, { recursive: true, force: true }); }
});
test("approval rejects altered pending MP3", async () => {
    const base = await fs.mkdtemp(path.join(os.tmpdir(), "adapt-audio-test-"));
    try {
        const bytes = Buffer.alloc(256); bytes.write("ID3");
        await generate({ base, selection: [clips[0]], key: "test", voice: "voice", fetcher: async () => new Response(bytes, { headers: { "content-type": "audio/mpeg" } }) });
        await fs.appendFile(path.join(base, "pending", "intro.mp3"), "tampered");
        await assert.rejects(approve({ base, selection: [clips[0]] }));
    } finally { await fs.rm(base, { recursive: true, force: true }); }
});

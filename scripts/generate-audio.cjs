const fs = require("node:fs/promises");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { clips } = require("../profile/questions.js");

const MODEL = "eleven_v3";
const SETTINGS = { stability: 0.5, similarity_boost: 0.75 };
const BASE = path.resolve(__dirname, "../assets/audio");
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
const textHash = text => sha256(Buffer.from(text, "utf8"));

function catalog() {
    return clips.map(clip => ({ ...clip, model: MODEL, voice_settings: SETTINGS }));
}

async function json(file, fallback) {
    try { return JSON.parse(await fs.readFile(file, "utf8")); }
    catch (error) { if (error.code === "ENOENT") return fallback; throw error; }
}

async function writeJson(file, value) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file + ".tmp", JSON.stringify(value, null, 2) + "\n");
    await fs.rename(file + ".tmp", file);
}

function isMp3(bytes) {
    return bytes.length > 128 && ((bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) ||
        (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0));
}

async function generateClip(clip, { key, voice, fetcher = fetch }) {
    if (!key || !/^[A-Za-z0-9_-]{1,100}$/.test(voice || "")) throw new Error("Set a restricted ELEVENLABS_API_KEY and valid ELEVENLABS_VOICE_ID.");
    const response = await fetcher("https://api.elevenlabs.io/v1/text-to-speech/" + encodeURIComponent(voice) + "?output_format=mp3_44100_128", {
        method: "POST",
        headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
        body: JSON.stringify({ text: clip.text, model_id: MODEL, voice_settings: SETTINGS }),
        redirect: "error",
        signal: AbortSignal.timeout(30000)
    });
    if (!response.ok) throw new Error("ElevenLabs HTTP " + response.status + " for " + clip.id + "; no automatic retry.");
    if (!/^audio\/mpeg(?:;|$)/i.test(response.headers.get("content-type") || "")) throw new Error("Unexpected response type");
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!isMp3(bytes) || bytes.length > 4 * 1024 * 1024) throw new Error("Invalid MP3 response");
    return bytes;
}

async function generate({ base, selection, force = false, key, voice, fetcher = fetch }) {
    const pending = path.join(base, "pending");
    await fs.mkdir(pending, { recursive: true });
    const reviewFile = path.join(base, ".review.json");
    const review = await json(reviewFile, {});
    const manifest = await json(path.join(base, "manifest.json"), { clips: {} });
    for (const clip of selection) {
        const destination = path.join(pending, clip.id + ".mp3");
        const record = review[clip.id];
        if (!force && record?.textHash === textHash(clip.text) && record.voice === voice && record.model === MODEL) {
            const bytes = await fs.readFile(destination).catch(() => null);
            if (bytes && sha256(bytes) === record.audioHash) continue;
        }
        const approved = manifest.clips?.[clip.id];
        if (!force && approved?.textHash === textHash(clip.text) && approved.voice === voice && approved.model === MODEL) {
            const bytes = await fs.readFile(path.join(base, "en", clip.id + ".mp3")).catch(() => null);
            if (bytes && sha256(bytes) === approved.audioHash) continue;
        }
        const bytes = await generateClip(clip, { key, voice, fetcher });
        await fs.writeFile(destination, bytes);
        review[clip.id] = { textHash: textHash(clip.text), audioHash: sha256(bytes), model: MODEL, voice };
        await writeJson(reviewFile, review);
        console.log("Generated unreviewed " + clip.id);
    }
}

async function approve({ base, selection }) {
    const review = await json(path.join(base, ".review.json"), {});
    const manifestFile = path.join(base, "manifest.json");
    const manifest = await json(manifestFile, { version: 1, language: "en", clips: {} });
    const checked = [];
    for (const clip of selection) {
        const record = review[clip.id];
        if (!record || record.textHash !== textHash(clip.text) || record.model !== MODEL) throw new Error("Missing or stale review record: " + clip.id);
        const bytes = await fs.readFile(path.join(base, "pending", clip.id + ".mp3"));
        if (!isMp3(bytes) || sha256(bytes) !== record.audioHash) throw new Error("Audio changed since generation: " + clip.id);
        checked.push({ clip, record, bytes });
    }
    await fs.mkdir(path.join(base, "en"), { recursive: true });
    for (const { clip, record, bytes } of checked) {
        await fs.writeFile(path.join(base, "en", clip.id + ".mp3"), bytes);
        manifest.clips[clip.id] = { text: clip.text, file: "en/" + clip.id + ".mp3", ...record, approved: true };
        console.log("Approved " + clip.id);
    }
    await writeJson(manifestFile, manifest);
}

async function verify(base) {
    const manifest = await json(path.join(base, "manifest.json"), { clips: {} });
    if (manifest.version !== 1 || manifest.language !== "en") throw new Error("Invalid manifest");
    for (const [id, item] of Object.entries(manifest.clips)) {
        const clip = clips.find(c => c.id === id);
        if (!clip || item.approved !== true || item.file !== "en/" + id + ".mp3" || item.text !== clip.text || item.textHash !== textHash(clip.text)) throw new Error("Stale or invalid entry: " + id);
        const bytes = await fs.readFile(path.join(base, item.file));
        if (!isMp3(bytes) || sha256(bytes) !== item.audioHash) throw new Error("Invalid approved audio: " + id);
    }
    return Object.keys(manifest.clips).length;
}

async function main() {
    const args = process.argv.slice(2);
    const mode = args[0] || "--dry-run";
    const ids = args[1] && !args[1].startsWith("--") ? args[1] : "all";
    const selection = ids === "all" ? clips : ids.split(",").map(id => {
        const clip = clips.find(c => c.id === id);
        if (!clip) throw new Error("Unknown clip: " + id);
        return clip;
    });
    if (mode === "--dry-run") {
        for (const clip of selection) console.log(clip.id + "\t" + clip.text);
        console.log(selection.length + " clips, " + selection.reduce((sum, c) => sum + c.text.length, 0) + " characters. No requests made.");
    } else if (mode === "--generate") {
        await generate({ base: BASE, selection, force: args.includes("--force"), key: process.env.ELEVENLABS_API_KEY, voice: process.env.ELEVENLABS_VOICE_ID });
        console.log("Listen to every pending MP3 before running --approve.");
    } else if (mode === "--approve") {
        await approve({ base: BASE, selection });
    } else if (mode === "--verify") {
        const count = await verify(BASE);
        console.log(count + "/" + clips.length + " approved clips verified.");
        if (count !== clips.length) process.exitCode = 1;
    } else throw new Error("Use --dry-run, --generate, --approve or --verify.");
}

module.exports = { catalog, generateClip, generate, approve, verify, isMp3 };
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });

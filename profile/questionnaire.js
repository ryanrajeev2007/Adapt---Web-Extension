(() => {
    function createQuestionnaire(questions, answers) {
        let index = -1;
        const values = { ...answers };
        return {
            current: () => index < 0 ? null : questions[index] || null,
            index: () => index,
            complete: () => index >= questions.length,
            answer(value) {
                if (index < 0 || index >= questions.length || typeof value !== "boolean") return;
                values[questions[index].id] = value;
                index++;
            },
            next() { if (index < 0) index = 0; },
            back() { if (index > -1) index--; },
            answers: () => ({ ...values })
        };
    }

    function createPlayer({ clips, getManifest, playClip, playLocal, notify }) {
        let token = 0;
        let cancel = null;
        function stop() {
            token++;
            cancel?.();
            cancel = null;
        }
        async function play(id) {
            stop();
            const run = token;
            const entry = clips.find(clip => clip.id === id);
            if (!entry) return;
            const manifest = await getManifest();
            if (run !== token) return;
            const item = manifest?.version === 1 && manifest.language === "en" && manifest.clips?.[id];
            if (item?.text === entry.text && item.file === "en/" + id + ".mp3" && item.approved === true) {
                try {
                    const playback = playClip(item.file);
                    cancel = playback.cancel;
                    notify("Playing reviewed recording.");
                    await playback.done;
                    if (run === token) { cancel = null; notify("Recording finished."); }
                    return;
                } catch {
                    if (run !== token) return;
                    cancel?.();
                }
            }
            if (run !== token) return;
            try {
                const playback = playLocal(entry.text);
                cancel = playback.cancel;
                notify("Using the device's local voice.");
                await playback.done;
                if (run === token) notify("Narration finished.");
            } catch {
                if (run === token) notify("Audio unavailable. You can still read and answer the question.");
            } finally {
                if (run === token) cancel = null;
            }
        }
        return { play, stop };
    }
    globalThis.AdaptQuestionnaire = { createQuestionnaire, createPlayer };
    if (typeof module !== "undefined") module.exports = { createQuestionnaire, createPlayer };
})();

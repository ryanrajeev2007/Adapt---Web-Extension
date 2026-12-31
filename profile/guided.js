(() => {
    const { questions, clips } = AdaptQuestions;
    const { createQuestionnaire, createPlayer } = AdaptQuestionnaire;
    const byId = id => document.getElementById(id);
    const panel = byId("guidedPanel");
    const status = byId("guidedAudioStatus");
    const manifest = fetch("../assets/audio/manifest.json")
        .then(response => response.ok ? response.json() : null)
        .catch(() => null);
    let guide;

    function playClip(file) {
        const audio = new Audio("../assets/audio/" + file);
        let rejectPlayback;
        const done = new Promise((resolve, reject) => {
            rejectPlayback = reject;
            audio.onended = resolve;
            audio.onerror = () => reject(new Error("Recording unavailable"));
            audio.play().catch(reject);
        });
        return { done, cancel() {
            audio.onended = audio.onerror = null;
            audio.pause();
            audio.removeAttribute("src");
            audio.load();
            rejectPlayback?.(new Error("Stopped"));
        } };
    }

    function playLocal(text) {
        let utterance;
        let rejectPlayback;
        const done = new Promise((resolve, reject) => {
            rejectPlayback = reject;
            if (!("speechSynthesis" in window)) return reject(new Error("No local speech"));
            const voice = speechSynthesis.getVoices().find(v => v.localService && /^en(?:-|$)/i.test(v.lang));
            if (!voice) return reject(new Error("No local English voice"));
            utterance = new SpeechSynthesisUtterance(text);
            utterance.voice = voice;
            utterance.lang = voice.lang;
            utterance.rate = 0.9;
            utterance.onend = resolve;
            utterance.onerror = () => reject(new Error("Local speech failed"));
            speechSynthesis.speak(utterance);
        });
        return { done, cancel() {
            if (utterance) {
                utterance.onend = utterance.onerror = null;
                speechSynthesis.cancel();
            }
            rejectPlayback?.(new Error("Stopped"));
        } };
    }

    const player = createPlayer({
        clips,
        getManifest: () => manifest,
        playClip,
        playLocal,
        notify: text => { status.textContent = text; }
    });

    function currentClip() {
        if (guide.complete()) return "complete";
        return guide.current() ? "question." + guide.current().id : "intro";
    }

    function show() {
        player.stop();
        status.textContent = "";
        const question = guide.current();
        const done = guide.complete();
        byId("guidedProgress").textContent = done ? "Complete" : question ? "Question " + (guide.index() + 1) + " of " + questions.length : "Introduction";
        byId("guidedQuestion").textContent = clips.find(clip => clip.id === currentClip()).text;
        byId("guidedYes").hidden = !question;
        byId("guidedNo").hidden = !question;
        byId("guidedNext").hidden = !!question;
        byId("guidedNext").textContent = done ? "Review preferences" : "Start questions";
        byId("guidedBack").disabled = guide.index() < 0;
        byId("guidedQuestion").focus();
        player.play(currentClip());
    }

    function close() {
        player.stop();
        panel.hidden = true;
        byId("startGuided").focus();
    }

    byId("startGuided").addEventListener("click", () => {
        guide = createQuestionnaire(questions, Object.fromEntries(questions.map(q => [q.id, byId(q.id).checked])));
        panel.hidden = false;
        show();
    });
    byId("guidedNext").addEventListener("click", () => {
        if (guide.complete()) {
            for (const [id, value] of Object.entries(guide.answers())) byId(id).checked = value;
            close();
            byId("status").textContent = "Guided choices applied. Review them and select Save Profile.";
        } else { guide.next(); show(); }
    });
    byId("guidedBack").addEventListener("click", () => { guide.back(); show(); });
    byId("guidedYes").addEventListener("click", () => { guide.answer(true); show(); });
    byId("guidedNo").addEventListener("click", () => { guide.answer(false); show(); });
    byId("guidedReplay").addEventListener("click", () => player.play(currentClip()));
    byId("guidedStop").addEventListener("click", () => { player.stop(); status.textContent = "Audio stopped."; });
    byId("guidedClose").addEventListener("click", close);
    window.addEventListener("pagehide", () => player.stop());
})();

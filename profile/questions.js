(() => {
    const questions = Object.freeze([
        { id: "largeText", title: "Larger text", text: "Would you like websites to display larger text so that reading feels more comfortable?" },
        { id: "moreSpacing", title: "More spacing", text: "Would you prefer more space between lines, paragraphs and controls?" },
        { id: "dyslexiaFont", title: "Dyslexia-friendly font", text: "Would you like to try a dyslexia-friendly font? You can change it whenever you prefer." },
        { id: "readAloud", title: "Read content aloud", text: "Would you like a button that reads web pages aloud using your browser's voice?" },
        { id: "highContrast", title: "Higher contrast", text: "Would clearer differences between text, links and backgrounds help you read?" },
        { id: "largeButtons", title: "Larger buttons", text: "Would you like larger buttons and controls that are easier to select?" },
        { id: "reduceMotion", title: "Reduce animations", text: "Would you prefer fewer animations and less movement on websites?" },
        { id: "simplifyPages", title: "Simplify pages", text: "Would you like to save a preference for simpler pages with fewer distractions? This feature is still a prototype." },
        { id: "voiceAssistant", title: "Voice assistant", text: "Would you like to save a preference for voice-assisted interaction? This feature is still a prototype." }
    ].map(Object.freeze));
    const clips = Object.freeze([
        { id: "intro", text: "Welcome to Adapt. I will ask nine short questions to help you set up your accessibility preferences. Choose yes or no, and take your time." },
        ...questions.map(({ id, text }) => ({ id: "question." + id, text })),
        { id: "complete", text: "You have answered all nine questions. Review your preferences, then select Save Profile to apply them. You can change your choices at any time." }
    ].map(Object.freeze));
    const api = { questions, clips };
    globalThis.AdaptQuestions = api;
    if (typeof module !== "undefined") module.exports = api;
})();

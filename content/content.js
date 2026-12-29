(() => {
    let profile = {};
    let enabled = true;

    function renderStyles() {
        document.getElementById("adapt-accessibility-styles")?.remove();
        if (!enabled) return;


        // ==========================================
        // CREATE ADAPT ACCESSIBILITY STYLES
        // ==========================================

        const style = document.createElement("style");

        style.id = "adapt-accessibility-styles";

        let css = "";


        // ==========================================
        // LOAD OPENDYSLEXIC FONT
        // ==========================================

        css += `
            @font-face {
                font-family: "AdaptDyslexic";
                src: url("${chrome.runtime.getURL("assets/fonts/OpenDyslexic-Regular.otf")}") format("opentype");
                font-weight: normal;
                font-style: normal;
            }
        `;


        // ==========================================
        // DYSLEXIA-FRIENDLY FONT
        // ==========================================

        if (profile.dyslexiaFont) {

            css += `
                body,
                body * {
                    font-family: "AdaptDyslexic", sans-serif !important;
                }
            `;

            console.log("Adapt: Dyslexia-friendly font enabled");
        }


        // ==========================================
        // LARGER TEXT
        // ==========================================

        if (profile.largeText) {

            css += `
                body {
                    zoom: ${typeof profile.textScale === "number" && Number.isFinite(profile.textScale) ? Math.max(1, Math.min(1.6, profile.textScale)) : 1.15} !important;
                }

                p,
                li,
                label,
                input,
                textarea,
                button {
                    line-height: 1.4 !important;
                }
            `;

            console.log("Adapt: Larger text enabled");
        }


        // ==========================================
        // MORE SPACING
        // ==========================================

        if (profile.moreSpacing) {

            css += `
                p {
                    line-height: 1.8 !important;
                    margin-bottom: 1.2em !important;
                }

                li {
                    margin-bottom: 0.7em !important;
                    line-height: 1.7 !important;
                }

                button,
                input,
                textarea,
                select {
                    margin: 6px !important;
                }

                h1,
                h2,
                h3,
                h4 {
                    margin-top: 1.2em !important;
                    margin-bottom: 0.7em !important;
                }
            `;

            console.log("Adapt: More spacing enabled");
        }


        // ==========================================
        // HIGHER CONTRAST
        // ==========================================

        if (profile.highContrast) {

            css += `
                body, body * {
                    color: #ffffff !important;
                    background-color: #111111 !important;
                    background-image: none !important;
                }

                a {
                    color: #66b3ff !important;
                    text-decoration: underline !important;
                }

                button,
                input,
                textarea,
                select {
                    border: 2px solid #ffffff !important;
                }

                hr {
                    border-color: #ffffff !important;
                }

                input:focus,
                textarea:focus,
                select:focus,
                button:focus {
                    outline: 3px solid #ff1738 !important;
                    outline-offset: 3px !important;
                }
            `;

            console.log("Adapt: Higher contrast enabled");
        }


        // ==========================================
        // LARGER BUTTONS
        // ==========================================

        if (profile.largeButtons) {

            css += `
                button,
                input[type="button"],
                input[type="submit"],
                input[type="reset"],
                a[role="button"],
                [role="button"] {
                    min-height: 48px !important;
                    min-width: 48px !important;
                    padding: 12px 18px !important;
                }
            `;

            console.log("Adapt: Larger buttons enabled");
        }


        // ==========================================
        // REDUCE ANIMATIONS
        // ==========================================

        if (profile.reduceMotion) {

            css += `
                *,
                *::before,
                *::after {
                    animation-duration: 0.01ms !important;
                    animation-iteration-count: 1 !important;
                    animation-delay: 0ms !important;
                    transition-duration: 0.01ms !important;
                    transition-delay: 0ms !important;
                    scroll-behavior: auto !important;
                }
            `;

            console.log("Adapt: Reduced motion enabled");
        }


        // ==========================================
        // ADD ACCESSIBILITY STYLES
        // ==========================================

        if (css !== "") {

            style.textContent = css;

            document.documentElement.appendChild(style);

        }


    }

    // ==========================================
    // READ ALOUD SYSTEM
    // ==========================================

    let isReading = false;

    let speechChunks = [];

    let currentChunk = 0;
    let readingSession = 0;

    let selectedVoice = null;


    // ==========================================
    // FIND A GOOD SPEECH VOICE
    // ==========================================

    function findBestVoice() {

        if (
            !("speechSynthesis" in window)
        ) {
            return null;
        }


        const voices =
            window.speechSynthesis.getVoices();


        if (!voices.length) {
            return null;
        }


        // Prefer natural sounding English voices

        const preferredNames = [

            "Google UK English Female",
            "Google US English",
            "Microsoft Aria Online (Natural)",
            "Microsoft Jenny Online (Natural)",
            "Microsoft Sonia Online (Natural)",
            "Microsoft Ava Online (Natural)",
            "Microsoft Zira Desktop",
            "Microsoft David Desktop"

        ];


        for (
            const preferredName
            of preferredNames
        ) {

            const match =
                voices.find(
                    (voice) =>
                        voice.name
                            .toLowerCase()
                            .includes(
                                preferredName
                                    .toLowerCase()
                            )
                );


            if (match) {
                return match;
            }

        }


        // Otherwise use an English voice

        const englishVoice =
            voices.find(
                (voice) =>
                    voice.lang &&
                    voice.lang
                        .toLowerCase()
                        .startsWith("en")
            );


        if (englishVoice) {
            return englishVoice;
        }


        // Final fallback

        return voices[0];

    }


    // ==========================================
    // WAIT FOR VOICES
    // ==========================================

    if (
        "speechSynthesis" in window
    ) {

        selectedVoice =
            findBestVoice();


        window.speechSynthesis.addEventListener(
            "voiceschanged",
            () => {

                selectedVoice =
                    findBestVoice();

            }
        );

    }


    // ==========================================
    // CHECK IF ELEMENT IS VISIBLE
    // ==========================================

    function isElementVisible(element) {

        if (!element) {
            return false;
        }


        const style =
            window.getComputedStyle(
                element
            );


        if (
            style.display === "none" ||
            style.visibility === "hidden" ||
            style.opacity === "0"
        ) {

            return false;

        }


        if (
            element.hasAttribute(
                "hidden"
            )
        ) {

            return false;

        }


        if (
            element.getAttribute(
                "aria-hidden"
            ) === "true"
        ) {

            return false;

        }


        const rect =
            element.getBoundingClientRect();


        if (
            rect.width === 0 &&
            rect.height === 0
        ) {

            return false;

        }

        if (element.parentElement && !isElementVisible(element.parentElement)) {
            return false;
        }

        return true;

    }


    // ==========================================
    // CLEAN INDIVIDUAL TEXT
    // ==========================================

    function cleanText(text) {

        if (!text) {
            return "";
        }


        text =
            text
                .replace(/\s+/g, " ")
                .replace(/\u200B/g, "")
                .replace(/\u200C/g, "")
                .replace(/\u200D/g, "")
                .replace(/\uFEFF/g, "")
                .trim();


        // Remove isolated garbage characters

        if (
            text.length <= 2 &&
            !/[0-9]/.test(text)
        ) {

            return "";

        }


        return text;

    }


    // ==========================================
    // EXTRACT MEANINGFUL BLOCKS
    // ==========================================

    function extractBlocks(source) {

        const blocks = [];


        const elements =
            source.querySelectorAll(
                `
                h1,
                h2,
                h3,
                h4,
                h5,
                h6,
                p,
                li,
                blockquote,
                pre,
                figcaption,
                dt,
                dd
                `
            );


        elements.forEach(
            (element) => {

                if (
                    !isElementVisible(element)
                ) {
                    return;
                }


                // Ignore anything inside Adapt

                if (
                    element.closest(
                        "script, style, noscript, nav, footer, aside, form, iframe, svg, canvas, video, audio, button, input, textarea, select, option, [hidden], [aria-hidden='true'], [role='navigation'], [role='banner'], [role='contentinfo'], [role='complementary'], #adapt-floating-control"
                    )
                ) {

                    return;

                }


                const text =
                    cleanText(
                        element.innerText ||
                        element.textContent ||
                        ""
                    );


                if (!text) {
                    return;
                }


                // Ignore tiny UI fragments

                if (
                    text.length < 3
                ) {

                    return;

                }


                blocks.push({
                    text: text,
                    element: element
                });

            }
        );


        return blocks;

    }


    // ==========================================
    // REMOVE DUPLICATE TEXT
    // ==========================================

    function removeDuplicateBlocks(
        blocks
    ) {

        const seen =
            new Set();

        const result = [];


        blocks.forEach(
            (block) => {

                const normalized =
                    block.text
                        .toLowerCase()
                        .replace(/\s+/g, " ")
                        .trim();


                if (
                    normalized.length < 3
                ) {
                    return;
                }


                if (
                    seen.has(normalized)
                ) {

                    return;

                }


                seen.add(normalized);

                result.push(block);

            }
        );


        return result;

    }


    // ==========================================
    // GET READABLE PAGE TEXT
    // ==========================================

    function getReadableText() {

        let source = null;


        // ======================================
        // 1. ARTICLE
        // ======================================

        const article =
            document.querySelector(
                "article"
            );


        if (article) {

            source =
                article;

        }


        // ======================================
        // 2. MAIN
        // ======================================

        if (!source) {

            const main =
                document.querySelector(
                    "main"
                );


            if (main) {

                source =
                    main;

            }

        }


        // ======================================
        // 3. COMMON CONTENT CONTAINERS
        // ======================================

        if (!source) {

            const candidates =
                Array.from(
                    document.querySelectorAll(
                        `
                        [role="main"],
                        .article,
                        .article-content,
                        .post-content,
                        .entry-content,
                        .content
                        `
                    )
                );


            const visibleCandidates =
                candidates.filter(
                    (element) =>
                        isElementVisible(
                            element
                        )
                );


            if (
                visibleCandidates.length
            ) {

                visibleCandidates.sort(
                    (a, b) =>
                        b.innerText.length -
                        a.innerText.length
                );


                source =
                    visibleCandidates[0];

            }

        }


        // ======================================
        // 4. BODY FALLBACK
        // ======================================

        if (!source) {

            source =
                document.body;

        }




        // ======================================
        // EXTRACT BLOCKS
        // ======================================

        let blocks =
            extractBlocks(source);


        // ======================================
        // REMOVE DUPLICATES
        // ======================================

        blocks =
            removeDuplicateBlocks(
                blocks
            );


        // ======================================
        // BUILD NATURAL TEXT
        // ======================================

        const readableText =
            blocks
                .map(
                    (block) =>
                        block.text
                )
                .join(
                    "\n\n"
                );


        return readableText.trim();

    }


    // ==========================================
    // SPLIT TEXT INTO SPEECH CHUNKS
    // ==========================================

    function splitTextIntoChunks(
        text,
        maxLength = 2200
    ) {

        const paragraphs =
            text.split(/\n\s*\n/);


        const chunks = [];

        let current = "";


        paragraphs.forEach(
            (paragraph) => {

                paragraph =
                    paragraph.trim();


                if (!paragraph) {
                    return;
                }


                const sentences =
                    paragraph.match(
                        /[^.!?]+[.!?]+|[^.!?]+$/g
                    ) || [paragraph];


                sentences.forEach(
                    (sentence) => {

                        sentence =
                            sentence.trim();


                        if (!sentence) {
                            return;
                        }


                        if (
                            current.length +
                            sentence.length +
                            1
                            <= maxLength
                        ) {

                            current +=
                                (
                                    current
                                        ? " "
                                        : ""
                                ) +
                                sentence;

                        } else {

                            if (current) {

                                chunks.push(
                                    current
                                );

                            }


                            current =
                                sentence;

                        }

                    }
                );

            }
        );


        if (current) {

            chunks.push(
                current
            );

        }


        return chunks;

    }


    // ==========================================
    // UPDATE VOICE BUTTON
    // ==========================================

    function setReadingState(
        reading
    ) {

        isReading =
            reading;


        if (!voiceButton) {
            return;
        }


        if (reading) {

            voiceButton.style.background =
                "#ff1738";

            voiceButton.title =
                "Stop reading";

            voiceButton.setAttribute(
                "aria-label",
                "Stop reading"
            );

        } else {

            voiceButton.style.background =
                "#151515";

            voiceButton.title =
                "Read page aloud";

            voiceButton.setAttribute(
                "aria-label",
                "Read page aloud"
            );

        }

    }


    // ==========================================
    // STOP READING
    // ==========================================

    function stopReading() {
        readingSession++;
        setReadingState(false);

        if (
            "speechSynthesis" in window
        ) {

            window.speechSynthesis.cancel();

        }


        speechChunks = [];

        currentChunk = 0;

        setReadingState(false);


        console.log(
            "Adapt: Reading stopped"
        );

    }


    // ==========================================
    // SPEAK NEXT CHUNK
    // ==========================================

    function speakNextChunk() {

        if (!isReading) {
            return;
        }


        if (
            currentChunk >=
            speechChunks.length
        ) {

            setReadingState(false);


            console.log(
                "Adapt: Finished reading page"
            );


            return;

        }


        const utterance =
            new SpeechSynthesisUtterance(
                speechChunks[
                currentChunk
                ]
            );
        const session = readingSession;


        // ======================================
        // NATURALER SPEECH SETTINGS
        // ======================================

        utterance.rate =
            0.9;

        utterance.pitch =
            1;

        utterance.volume =
            1;


        if (selectedVoice) {

            utterance.voice =
                selectedVoice;

            utterance.lang =
                selectedVoice.lang;

        } else {

            utterance.lang =
                "en-US";

        }


        // ======================================
        // CHUNK FINISHED
        // ======================================

        utterance.onend =
            () => {

                if (!isReading || session !== readingSession) {
                    return;
                }


                currentChunk++;


                // Small pause between chunks

                setTimeout(
                    () => {

                        if (isReading && session === readingSession) {

                            speakNextChunk();

                        }

                    },
                    150
                );

            };


        // ======================================
        // SPEECH ERROR
        // ======================================

        utterance.onerror =
            (event) => {
                if (session !== readingSession) return;

                console.error(
                    "Adapt: Speech error",
                    event
                );


                stopReading();

            };


        window.speechSynthesis.speak(
            utterance
        );

    }


    // ==========================================
    // READ PAGE ALOUD
    // ==========================================

    function readPageAloud() {

        if (
            !("speechSynthesis" in window)
        ) {

            console.error(
                "Adapt: Speech synthesis is not supported"
            );

            return;

        }


        const text =
            getReadableText();


        if (!text) {

            console.log(
                "Adapt: No readable content found"
            );

            return;

        }


        console.log(
            "Adapt: Extracted readable text:"
        );



        // Stop previous speech

        window.speechSynthesis.cancel();


        // Create speech chunks

        speechChunks =
            splitTextIntoChunks(
                text
            );


        currentChunk = 0;


        if (
            !speechChunks.length
        ) {

            console.log(
                "Adapt: No speech chunks created"
            );

            return;

        }


        setReadingState(
            true
        );


        console.log(
            "Adapt: Reading page aloud"
        );


        console.log(
            `Adapt: ${speechChunks.length} speech chunks created`
        );


        speakNextChunk();

    }


    // ==========================================
    // ADAPT FLOATING CONTROL
    // ==========================================

    let voiceButton = null;


    function createAdaptIndicator() {

        if (
            document.getElementById(
                "adapt-floating-control"
            )
        ) {

            return;

        }


        // ======================================
        // MAIN PILL
        // ======================================

        const control =
            document.createElement(
                "div"
            );

        control.id =
            "adapt-floating-control";

        control.style.position =
            "fixed";

        control.style.right =
            "18px";

        control.style.bottom =
            "18px";

        control.style.zIndex =
            "2147483647";

        control.style.display =
            "flex";

        control.style.alignItems =
            "center";

        control.style.gap =
            "3px";

        control.style.padding =
            "4px 5px";

        control.style.background =
            "#080808";

        control.style.border =
            "1px solid #ff1738";

        control.style.borderRadius =
            "999px";

        control.style.boxShadow =
            "0 0 7px rgba(255, 23, 56, 0.7), " +
            "0 0 16px rgba(255, 23, 56, 0.25)";

        control.style.cursor =
            "grab";

        control.style.userSelect =
            "none";

        control.style.touchAction =
            "none";


        // ======================================
        // ADAPT "A"
        // ======================================

        const adaptLogo =
            document.createElement(
                "div"
            );

        adaptLogo.textContent =
            "A";

        adaptLogo.style.width =
            "25px";

        adaptLogo.style.height =
            "25px";

        adaptLogo.style.display =
            "flex";

        adaptLogo.style.alignItems =
            "center";

        adaptLogo.style.justifyContent =
            "center";

        adaptLogo.style.fontFamily =
            "AdaptDyslexic, sans-serif";

        adaptLogo.style.fontSize =
            "18px";

        adaptLogo.style.fontWeight =
            "normal";

        adaptLogo.style.fontStyle =
            "italic";

        adaptLogo.style.color =
            "#ffffff";

        adaptLogo.style.lineHeight =
            "1";

        adaptLogo.style.userSelect =
            "none";

        adaptLogo.style.pointerEvents =
            "none";

        adaptLogo.style.textShadow =
            "0 0 5px rgba(255, 23, 56, 0.95), " +
            "0 0 10px rgba(255, 23, 56, 0.35)";

        adaptLogo.title =
            "Adapt is active";


        // ======================================
        // VOICE BUTTON
        // ======================================

        voiceButton =
            document.createElement(
                "button"
            );

        voiceButton.id =
            "adapt-voice-button";

        voiceButton.type =
            "button";

        voiceButton.title =
            "Read page aloud";

        voiceButton.setAttribute(
            "aria-label",
            "Read page aloud"
        );

        voiceButton.style.width =
            "29px";

        voiceButton.style.height =
            "29px";

        voiceButton.style.display =
            "flex";

        voiceButton.style.alignItems =
            "center";

        voiceButton.style.justifyContent =
            "center";

        voiceButton.style.padding =
            "0";

        voiceButton.style.margin =
            "0";

        voiceButton.style.background =
            "#151515";

        voiceButton.style.border =
            "none";

        voiceButton.style.borderRadius =
            "50%";

        voiceButton.style.cursor =
            "pointer";

        voiceButton.style.transition =
            "background 0.18s ease, transform 0.18s ease";


        // ======================================
        // MICROPHONE SVG
        // ======================================

        voiceButton.innerHTML = `
            <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
            >

                <rect
                    x="8.5"
                    y="2.5"
                    width="7"
                    height="12"
                    rx="3.5"
                    fill="#ffffff"
                />

                <path
                    d="M5 11.5
                       C5 15.37 8.13 18.5 12 18.5
                       C15.87 18.5 19 15.37 19 11.5"
                    stroke="#ffffff"
                    stroke-width="2"
                    stroke-linecap="round"
                />

                <path
                    d="M12 18.5V21"
                    stroke="#ff1738"
                    stroke-width="2"
                    stroke-linecap="round"
                />

                <path
                    d="M8.5 21H15.5"
                    stroke="#ff1738"
                    stroke-width="2"
                    stroke-linecap="round"
                />

            </svg>
        `;


        // ======================================
        // MICROPHONE HOVER
        // ======================================

        voiceButton.addEventListener(
            "mouseenter",
            () => {

                if (!isReading) {

                    voiceButton.style.background =
                        "#ff1738";

                }

                voiceButton.style.transform =
                    "scale(1.08)";

            }
        );


        voiceButton.addEventListener(
            "mouseleave",
            () => {

                if (!isReading) {

                    voiceButton.style.background =
                        "#151515";

                }

                voiceButton.style.transform =
                    "scale(1)";

            }
        );


        // ======================================
        // DRAG VARIABLES
        // ======================================

        let isDragging = false;

        let startX = 0;
        let startY = 0;

        let startLeft = 0;
        let startTop = 0;


        // ======================================
        // START DRAGGING
        // ======================================

        control.addEventListener(
            "pointerdown",
            (event) => {

                if (
                    event.target.closest(
                        "#adapt-voice-button"
                    )
                ) {

                    return;

                }


                isDragging = true;

                startX =
                    event.clientX;

                startY =
                    event.clientY;


                const rect =
                    control.getBoundingClientRect();


                startLeft =
                    rect.left;

                startTop =
                    rect.top;


                control.style.left =
                    `${startLeft}px`;

                control.style.top =
                    `${startTop}px`;

                control.style.right =
                    "auto";

                control.style.bottom =
                    "auto";

                control.style.cursor =
                    "grabbing";


                control.setPointerCapture(
                    event.pointerId
                );

                event.preventDefault();

            }
        );


        // ======================================
        // MOVE CONTROL
        // ======================================

        control.addEventListener(
            "pointermove",
            (event) => {

                if (!isDragging) {
                    return;
                }


                const deltaX =
                    event.clientX -
                    startX;

                const deltaY =
                    event.clientY -
                    startY;


                let newLeft =
                    startLeft +
                    deltaX;

                let newTop =
                    startTop +
                    deltaY;


                const controlWidth =
                    control.offsetWidth;

                const controlHeight =
                    control.offsetHeight;


                const maxLeft =
                    window.innerWidth -
                    controlWidth;

                const maxTop =
                    window.innerHeight -
                    controlHeight;


                newLeft =
                    Math.max(
                        0,
                        Math.min(
                            newLeft,
                            maxLeft
                        )
                    );


                newTop =
                    Math.max(
                        0,
                        Math.min(
                            newTop,
                            maxTop
                        )
                    );


                control.style.left =
                    `${newLeft}px`;

                control.style.top =
                    `${newTop}px`;

            }
        );


        // ======================================
        // STOP DRAGGING + EDGE SNAP
        // ======================================

        control.addEventListener(
            "pointerup",
            (event) => {

                if (!isDragging) {
                    return;
                }


                isDragging = false;

                control.style.cursor =
                    "grab";


                const rect =
                    control.getBoundingClientRect();


                const controlWidth =
                    control.offsetWidth;

                const controlHeight =
                    control.offsetHeight;


                const viewportWidth =
                    window.innerWidth;

                const viewportHeight =
                    window.innerHeight;


                const edgeMargin =
                    14;


                const distanceLeft =
                    rect.left;

                const distanceRight =
                    viewportWidth -
                    (
                        rect.left +
                        controlWidth
                    );

                const distanceTop =
                    rect.top;

                const distanceBottom =
                    viewportHeight -
                    (
                        rect.top +
                        controlHeight
                    );


                const distances = {

                    left:
                        distanceLeft,

                    right:
                        distanceRight,

                    top:
                        distanceTop,

                    bottom:
                        distanceBottom

                };


                let nearestEdge =
                    "right";

                let smallestDistance =
                    distances.right;


                Object.keys(
                    distances
                ).forEach(
                    (edge) => {

                        if (
                            distances[edge] <
                            smallestDistance
                        ) {

                            smallestDistance =
                                distances[edge];

                            nearestEdge =
                                edge;

                        }

                    }
                );


                let snappedLeft =
                    rect.left;

                let snappedTop =
                    rect.top;


                if (
                    nearestEdge ===
                    "left"
                ) {

                    snappedLeft =
                        edgeMargin;

                }


                if (
                    nearestEdge ===
                    "right"
                ) {

                    snappedLeft =
                        viewportWidth -
                        controlWidth -
                        edgeMargin;

                }


                if (
                    nearestEdge ===
                    "top"
                ) {

                    snappedTop =
                        edgeMargin;

                }


                if (
                    nearestEdge ===
                    "bottom"
                ) {

                    snappedTop =
                        viewportHeight -
                        controlHeight -
                        edgeMargin;

                }


                control.style.transition =
                    "left 0.2s ease, top 0.2s ease";


                control.style.left =
                    `${snappedLeft}px`;

                control.style.top =
                    `${snappedTop}px`;


                chrome.storage.local.set({

                    adaptControlPosition: {

                        left:
                            snappedLeft,

                        top:
                            snappedTop

                    }

                });


                setTimeout(
                    () => {

                        control.style.transition =
                            "";

                    },
                    220
                );


                try {

                    control.releasePointerCapture(
                        event.pointerId
                    );

                } catch (error) {

                    // Already released

                }

            }
        );


        // ======================================
        // CANCEL DRAGGING
        // ======================================

        control.addEventListener(
            "pointercancel",
            () => {

                isDragging = false;

                control.style.cursor =
                    "grab";

            }
        );


        // ======================================
        // READ ALOUD BUTTON
        // ======================================

        voiceButton.addEventListener(
            "click",
            () => {

                if (isReading) {

                    stopReading();

                    return;

                }


                if (!profile.readAloud) {

                    console.log(
                        "Adapt: Read Aloud is disabled in profile"
                    );

                    return;

                }


                readPageAloud();

            }
        );


        // ======================================
        // RESTORE SAVED POSITION
        // ======================================

        chrome.storage.local.get(
            ["adaptControlPosition"],
            (result) => {

                const savedPosition =
                    result.adaptControlPosition;


                if (!savedPosition) {
                    return;
                }


                const maxLeft =
                    window.innerWidth -
                    control.offsetWidth;

                const maxTop =
                    window.innerHeight -
                    control.offsetHeight;


                const safeLeft =
                    Math.max(
                        0,
                        Math.min(
                            savedPosition.left,
                            maxLeft
                        )
                    );


                const safeTop =
                    Math.max(
                        0,
                        Math.min(
                            savedPosition.top,
                            maxTop
                        )
                    );


                control.style.left =
                    `${safeLeft}px`;

                control.style.top =
                    `${safeTop}px`;

                control.style.right =
                    "auto";

                control.style.bottom =
                    "auto";

            }
        );


        // ======================================
        // BUILD CONTROL
        // ======================================

        control.appendChild(
            adaptLogo
        );

        control.appendChild(
            voiceButton
        );


        document.body.appendChild(
            control
        );


        console.log(
            "Adapt: Compact floating control displayed"
        );

    }


    // ==========================================
    // WAIT FOR PAGE BODY
    // ==========================================

    function refresh() {
        renderStyles();
        if (isReading) stopReading();
        document.getElementById("adapt-floating-control")?.remove();
        voiceButton = null;
        if (enabled && profile.readAloud && document.body) createAdaptIndicator();
    }

    const changedKeys = new Set();
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== "local" || !("adaptProfile" in changes || "accessibilityEnabled" in changes)) return;
        for (const key of Object.keys(changes)) changedKeys.add(key);
        if ("adaptProfile" in changes) profile = changes.adaptProfile.newValue || {};
        if ("accessibilityEnabled" in changes) enabled = changes.accessibilityEnabled.newValue !== false;
        refresh();
    });
    chrome.storage.local.get(["adaptProfile", "accessibilityEnabled"], (result) => {
        if (!changedKeys.has("adaptProfile")) profile = result.adaptProfile || {};
        if (!changedKeys.has("accessibilityEnabled")) enabled = result.accessibilityEnabled !== false;
        refresh();
    });
    document.addEventListener("DOMContentLoaded", refresh);
})();

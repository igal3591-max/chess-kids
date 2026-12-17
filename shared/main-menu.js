(() => {
    const appRoot = new URL("../", document.currentScript.src);
        const soundVolumeKey = "chessKidsSoundVolume";
    const defaultSoundVolume = 65;
    let soundVolume = defaultSoundVolume;

    try {
        const savedVolume = localStorage.getItem(soundVolumeKey);
        if (savedVolume !== null && /^\d+$/.test(savedVolume)) {
            soundVolume = Math.min(100, Number(savedVolume));
        }
    } catch {
        // Use the default if storage is unavailable.
    }

    window.getChessSoundVolume = () => soundVolume / defaultSoundVolume;
    const labels = {
        en: {
            title: "Main menu",
            licenses: "Licenses & Open Source",
            close: "Close"
        },
        he: {
            title: "תפריט ראשי",
            licenses: "רישיונות וקוד פתוח",
            close: "סגירה"
        }
    };

    document.addEventListener("DOMContentLoaded", () => {
        const buttons = document.querySelectorAll("[data-main-menu-open]");
        const dialog = document.createElement("dialog");

        dialog.id = "chess-main-menu";
        dialog.className = "chess-main-menu";
        dialog.setAttribute("aria-labelledby", "chess-main-menu-title");
        dialog.innerHTML = `
                     <h2 id="chess-main-menu-title"></h2>
            <div data-menu-panel>
                               <div class="chess-main-menu-stages">
                    <a class="chess-main-menu-stage" data-menu-stage="1"></a>
                    <a class="chess-main-menu-stage" data-menu-stage="2"></a>
                    <button class="chess-main-menu-stage" type="button" data-menu-stage="3"></button>
                </div>
                <div class="chess-main-menu-volume">
                    <label for="chess-sound-volume">
                        <span data-volume-label></span>
                        <span data-volume-value></span>
                    </label>
                    <input id="chess-sound-volume" type="range"
                           min="0" max="100" step="5" dir="ltr">
                </div>
                <a class="chess-main-menu-licenses"></a>
            </div>
            <div data-stage3-panel hidden>
                <p data-stage3-message></p>
            </div>
            <form method="dialog">
                <button type="submit" autofocus></button>
            </form>
        `;

        const title = dialog.querySelector("h2");
               const stage1 = dialog.querySelector('[data-menu-stage="1"]');
        const stage2 = dialog.querySelector('[data-menu-stage="2"]');
        const licenses = dialog.querySelector("a:not([data-menu-stage])");
               const close = dialog.querySelector('button[type="submit"]');
        const root = document.documentElement;

        stage1.href = new URL("index.html?view=groups", appRoot).href;
        stage2.href = new URL("mate2/index.html?view=groups", appRoot).href;
               const licensesUrl = new URL("licenses/index.html", appRoot);
        const stage2Path = new URL("mate2/", appRoot).pathname;

        if (window.location.pathname.startsWith(stage2Path)) {
            licensesUrl.searchParams.set("from", "mate2");
        }

        licenses.href = licensesUrl.href;
        document.body.append(dialog);
        const volumeLabel = dialog.querySelector("[data-volume-label]");
        const volumeSlider = dialog.querySelector("#chess-sound-volume");
        const volumeValue = dialog.querySelector("[data-volume-value]");

        function updateVolumeControl() {
            volumeLabel.textContent = root.lang === "he" ? "עוצמת קול" : "Sound volume";
            volumeSlider.value = String(soundVolume);
            volumeValue.textContent = `${soundVolume}%`;
        }

        volumeSlider.addEventListener("input", () => {
            soundVolume = Number(volumeSlider.value);
            try {
                localStorage.setItem(soundVolumeKey, String(soundVolume));
            } catch {
                // Keep the current setting for this page.
            }
            updateVolumeControl();
        });

        new MutationObserver(updateVolumeControl).observe(root, {
            attributes: true,
            attributeFilter: ["lang"]
        });
        updateVolumeControl();
        function updateLabels() {
            const text = root.lang === "he" ? labels.he : labels.en;
            title.textContent = text.title;
                        stage1.textContent = root.lang === "he"
                ? "שלב 1 — מט במהלך אחד"
                : "Stage 1 — Mate in One";
            stage2.textContent = root.lang === "he"
                ? "שלב 2 — מט בשני מהלכים"
                : "Stage 2 — Mate in Two";
                            stage3Button.textContent = root.lang === "he"
                ? "שלב 3 — יסודות הטקטיקה בשחמט"
                : "Stage 3 — Chess Tactics Basics";
            licenses.textContent = text.licenses;
            close.textContent = text.close;

            buttons.forEach((button) => {
                button.setAttribute("aria-label", text.title);
                                const visibleLabel = button.querySelector("[data-main-menu-label]");
                if (visibleLabel) {
                    visibleLabel.textContent = text.title;
                }
            });
        }
        const stage3Button = dialog.querySelector('[data-menu-stage="3"]');
        const menuPanel = dialog.querySelector("[data-menu-panel]");
        const stage3Panel = dialog.querySelector("[data-stage3-panel]");
        const stage3Message = dialog.querySelector("[data-stage3-message]");
        const isHebrew = () => root.lang === "he";
        const welcomeScreen = document.getElementById("welcome-screen");
        const welcomeMenu = document.getElementById("welcome-menu");

        if (welcomeScreen && welcomeMenu) {
            function placeMenu() {
                if (welcomeScreen.hidden) {
                    stage3Panel.before(menuPanel);
                } else {
                    welcomeMenu.append(menuPanel);
                }
            }

            placeMenu();
            new MutationObserver(placeMenu).observe(welcomeScreen, {
                attributes: true,
                attributeFilter: ["hidden"]
            });
        }
        function showStage3() {
            title.textContent = stage3Button.textContent;
            stage3Message.textContent = isHebrew()
                ? "השלב בהכנה."
                : "This stage is in development.";
            menuPanel.hidden = true;
            stage3Panel.hidden = false;
            close.focus();
        }

                stage3Button.addEventListener("click", () => {
            if (!dialog.open) {
                dialog.showModal();
            }
            showStage3();
        });

        document.querySelector("#exam-next-stage-button[data-stage3-entry]")
            ?.addEventListener("click", () => {
                dialog.showModal();
                showStage3();
            });

        dialog.addEventListener("close", () => {
            title.textContent = isHebrew() ? labels.he.title : labels.en.title;
            stage3Panel.hidden = true;
            menuPanel.hidden = false;
        });
               const welcomeUrl = new URL("index.html?view=welcome", appRoot);

        buttons.forEach((button) => {
            button.removeAttribute("aria-haspopup");
            button.addEventListener("click", () => {
                window.location.assign(welcomeUrl.href);
            });
        });

        updateLabels();
        new MutationObserver(updateLabels).observe(root, {
            attributes: true,
            attributeFilter: ["lang"]
        });
    }, { once: true });
})();
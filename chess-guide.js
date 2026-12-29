const guideText = {
    en: {
        title: "Chess Quick Guide", back: "Back to groups", language: "עברית",
        before: "Before", after: "After", choose: "Choose a piece",
        cards: [
            ["Check", "The king is under attack. Green squares show where it can move.",
                "A white rook checks the black king. The king can move to d8, f8, d7 or f7."],
            ["Checkmate", "The king is under attack and cannot escape.",
                "The white queen checks the black king. The white king protects the queen. All three neighboring squares are marked red."],
            ["Pawn promotion", "On the last rank, a pawn becomes a queen, rook, bishop or knight. You choose!",
                "The pawn moves from e7 to e8 and becomes one of the four pieces shown."],
            ["Castling", "The king moves two squares toward the rook. The rook moves next to it on the other side.",
                "Before: king on e1 and rook on h1. After: king on g1 and rook on f1."]
        ]
    },
    he: {
        title: "מדריך שחמט קצר", back: "חזרה לקבוצות", language: "English",
        before: "לפני", after: "אחרי", choose: "בחרו כלי",
        cards: [
            ["שח", "המלך מותקף. המשבצות הירוקות מראות לאן הוא יכול לזוז.",
                "צריח לבן נותן שח למלך השחור. המלך יכול לזוז ל־d8, f8, d7 או f7."],
            ["מט", "המלך מותקף ואין לו דרך להינצל.",
                "המלכה הלבנה נותנת שח והמלך הלבן מגן עליה. שלוש המשבצות סביב המלך השחור מסומנות באדום."],
            ["הכתרת רגלי", "כשהרגלי מגיע לשורה האחרונה, בוחרים להפוך אותו למלכה, לצריח, לרץ או לפרש.",
                "הרגלי עובר מ־e7 ל־e8 והופך לאחד מארבעת הכלים המוצגים."],
            ["הצרחה", "המלך זז שתי משבצות לכיוון הצריח. הצריח עובר למשבצת שלידו בצד השני.",
                "לפני: המלך ב־e1 והצריח ב־h1. אחרי: המלך ב־g1 והצריח ב־f1."]
        ]
    }
};

let guideLanguage = localStorage.getItem("chessLanguage") === "he" ? "he" : "en";
const guideCards = document.getElementById("guide-cards");
const guideLanguageButton = document.getElementById("language-button");

function fragment(files, ranks, pieces, highlighted = {}, arrows = []) {
    const board = document.createElement("div");
    board.className = "guide-fragment";
    board.style.gridTemplateColumns = `repeat(${files.length}, var(--guide-square))`;
    board.dir = "ltr";

    for (const rank of ranks) {
        for (const file of files) {
            const coordinate = file + rank;
            const square = document.createElement("div");
            const dark = (file.charCodeAt(0) - 97 + rank) % 2 === 1;
            square.className = dark ? "square dark" : "square light";
            if (highlighted[coordinate]) square.classList.add(highlighted[coordinate]);
            if (arrows.includes(coordinate)) {
                const arrow = document.createElement("span");
                arrow.className = "guide-arrow";
                arrow.textContent = "↑";
                square.append(arrow);
            }
            if (pieces[coordinate]) {
                const piece = document.createElement("img");
                piece.className = "chess-piece";
                piece.src = `pieces/${pieces[coordinate]}.svg`;
                piece.alt = "";
                piece.draggable = false;
                square.append(piece);
            }
            board.append(square);
        }
    }
    return board;
}

function captionedFragment(caption, board) {
    const figure = document.createElement("figure");
    const label = document.createElement("figcaption");
    label.textContent = caption;
    figure.append(label, board);
    return figure;
}

function renderGuide() {
    const text = guideText[guideLanguage];
    document.documentElement.lang = guideLanguage;
    document.documentElement.dir = guideLanguage === "he" ? "rtl" : "ltr";
    document.title = text.title;
    document.getElementById("guide-title").textContent = text.title;
    document.getElementById("guide-back").textContent = text.back;
    guideLanguageButton.textContent = text.language;

    const diagrams = [
        [fragment("def", [8, 7, 6], { e8: "bK", e6: "wR" },
            { d8: "guide-green", f8: "guide-green", d7: "guide-green", f7: "guide-green" }, ["e7"])],
        [fragment("fgh", [8, 7, 6], { h8: "bK", g7: "wQ", f6: "wK" },
            { g8: "guide-red", g7: "guide-red", h7: "guide-red" })],
        [fragment("e", [8, 7], { e7: "wP" }, {}, ["e8"]),
            captionedFragment(text.choose, fragment("efgh", [8], { e8: "wQ", f8: "wR", g8: "wB", h8: "wN" }))],
        [captionedFragment(text.before, fragment("efgh", [1], { e1: "wK", h1: "wR" })),
            captionedFragment(text.after, fragment("efgh", [1], { f1: "wR", g1: "wK" }))]
    ];

    guideCards.replaceChildren(...text.cards.map(([title, explanation, description], index) => {
        const card = document.createElement("section");
        card.className = "guide-card";
        const heading = document.createElement("h2");
        heading.textContent = title;
        const paragraph = document.createElement("p");
        paragraph.textContent = explanation;
        const figure = document.createElement("div");
        figure.className = "guide-fragments";
        figure.setAttribute("role", "img");
        figure.setAttribute("aria-label", description);
        figure.append(...diagrams[index]);
        card.append(heading, paragraph, figure);
        return card;
    }));
}

guideLanguageButton.addEventListener("click", () => {
    guideLanguage = guideLanguage === "he" ? "en" : "he";
    localStorage.setItem("chessLanguage", guideLanguage);
    renderGuide();
});

renderGuide();

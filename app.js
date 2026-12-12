// Chess Kids — Interactive Chess Puzzles
let trainingMistakes = 0;
let wrongMoveAnimating = false;
let animationGeneration = 0;
const boardElement = document.getElementById("chessboard");
const languageButton = document.getElementById("language-button");
const messageElement = document.getElementById("message");
let stockfishEngine = null;
let stockfishReady = false;
let stockfishBusy = false;

const STOCKFISH_PATH =
    "./mate2/stockfish/stockfish-19-lite-single.js";
const STOCKFISH_MOVE_TIME = 500;
function initStockfish() {
    if (stockfishEngine) return;

    try {
        stockfishEngine = new Worker(STOCKFISH_PATH);

        stockfishEngine.onmessage = event => {
            const message = String(event.data).trim();

            if (message === "uciok") {
                stockfishEngine.postMessage("isready");
            }

            if (message === "readyok") {
                stockfishReady = true;
                console.log("Stockfish ready");
            }
        };

        stockfishEngine.onerror = error => {
            stockfishReady = false;
            stockfishBusy = false;
            console.error("Stockfish error:", error);

            stockfishEngine.terminate();
            stockfishEngine = null;
        };

        stockfishEngine.postMessage("uci");

    } catch (error) {
        console.error("Stockfish initialization failed:", error);
    }
}
async function waitForStockfish() {
    const startTime = Date.now();

    while (!stockfishReady) {
        if (Date.now() - startTime >= 15000) {
            return false;
        }

        await new Promise(resolve => setTimeout(resolve, 100));
    }

    return true;
}
async function getStockfishBestMove(fen) {
    if (!(await waitForStockfish())) return null;
    if (stockfishBusy || !stockfishEngine) return null;

    stockfishBusy = true;

    return new Promise(resolve => {
        const engine = stockfishEngine;

        function finish(move) {
            clearTimeout(timer);
            engine.removeEventListener("message", onMessage);
            stockfishBusy = false;
            resolve(move);
        }

        function onMessage(event) {
            const message = String(event.data).trim();

            if (message.startsWith("bestmove ")) {
                const move = message.split(/\s+/)[1];

                finish(move === "(none)" || move === "0000"
                    ? null : move);
            }
        }

        const timer = setTimeout(() => {
            engine.terminate();
            stockfishEngine = null;
            stockfishReady = false;
            finish(null);
            initStockfish();
        }, 5000);

        engine.addEventListener("message", onMessage);

        engine.postMessage("position fen " + fen);
        engine.postMessage("go movetime " + STOCKFISH_MOVE_TIME);
    });
}
initStockfish();
let currentLanguage = localStorage.getItem("chessLanguage") || "en";

let puzzles = [];

let allPuzzles = [];
let examPuzzles = [];
let examScore = 0;
let examAttempts = 0;
let examActive = false;
const SELECTED_GROUP_KEY = "chessKidsSelectedGroup";

let selectedGroup =
    localStorage.getItem(SELECTED_GROUP_KEY) || null;
let currentPuzzleIndex = 0;
let game = new Chess();
let selectedSquare = null;let possibleMoves = [];// Dragging state
let dragStartSquare = null;
let dragStartX = 0;
let dragStartY = 0;
let dragMoved = false;// Visual dragging
let draggedPieceElement = null;
let puzzleCompleted = false;

// Chess pieces
const pieces = {
    K: "♔", Q: "♕", R: "♖",
    B: "♗", N: "♘", P: "♙",
    k: "♚", q: "♛", r: "♜",
    b: "♝", n: "♞", p: "♟"
};

// Languages
const translations = {
    he: {
        title: "בעיות שחמט למתחילים!",
        instruction: "מצא מט במהלך אחד",
        progress: "תרגיל",
        of: "מתוך",
        success: "כל הכבוד!",
        retry: "נסה שוב!",
        finished: "אלוף השחמט!",
        loadError: "לא ניתן לטעון את התרגילים",
        button: "English",
        groupButton: "בחירת קבוצת תרגילים",
      completionTitle: "כל הכבוד!",
completionDescription: "השלמתם בהצלחה את כל 90 התרגילים!",
completionGroupsButton: "חזרה לבחירת קבוצות",
completionNextStage: "השלב הבא: מט בשני מהלכים!",
},completionTitle: "כל הכבוד!",
completionDescription: "השלמתם בהצלחה את כל 90 התרגילים!",
completionGroupsButton: "חזרה לבחירת קבוצות",
    en: {
        title: "Chess Puzzles for Beginners!",
        instruction: "Find Mate in One",
        progress: "Puzzle",
        of: "of",
        success: "Great Job!",
        retry: "Try Again!",
        finished: "Chess Champion!",
        loadError: "Unable to load puzzles",
     button: "עברית",
groupButton: "Choose Puzzle Group",
completionTitle: "Congratulations!",
completionDescription: "You have successfully completed all 90 puzzles!",
completionGroupsButton: "Back to Puzzle Groups",
completionNextStage: "Next stage: Mate in Two Moves!"
  }
};

function updateLanguage() {
    const t = translations[currentLanguage];
const isHebrew = currentLanguage === "he";
document.getElementById("hint-button").textContent =
    isHebrew ? "רמז" : "Hint";
if (messageElement.classList.contains("retry")) {
    messageElement.textContent = t.retry;
}

if (messageElement.classList.contains("success")) {
    messageElement.textContent = t.success;
}
document.getElementById("welcome-title").textContent =
    isHebrew ? "לומדים שחמט" : "Learn Chess";

document.getElementById("welcome-subtitle").textContent =
    isHebrew ? "תרגילי מט" : "Checkmate Puzzles";

document.getElementById("welcome-start-button").textContent =
    isHebrew ? "התחל" : "Start";
    document.getElementById("welcome-licenses-link").textContent =
    isHebrew ? "רישיונות וקוד פתוח" : "Licenses & Open Source";
    document.getElementById("welcome-language-button").textContent =
    isHebrew ? "English" : "עברית";
    document.documentElement.lang = currentLanguage;
    document.documentElement.dir =
        currentLanguage === "he" ? "rtl" : "ltr";

    document.getElementById("app-title").textContent = t.title;
    document.getElementById("instruction").textContent = t.instruction;

    languageButton.textContent = t.button;
updateGroupButtonLabel();
document.getElementById("completion-title").textContent = t.completionTitle;
document.getElementById("completion-description").textContent = t.completionDescription;
document.getElementById("completion-groups-button").textContent = t.completionGroupsButton;
document.getElementById("completion-next-stage").textContent = t.completionNextStage;
    // Exam introduction — Hebrew / English
    document.getElementById("exam-intro-title").textContent =
        isHebrew
            ? "אבחון מסכם — מט במסע אחד"
            : "Final Exam — Mate in One";

    document.getElementById("exam-intro-description").innerHTML =
        isHebrew
            ? "<strong>סיימתם את 90 תרגילי הלימוד!<br>כעת הגיע הזמן לבדוק את הידע שלכם.</strong>"
            : "<strong>You have completed all 90 practice puzzles!<br>Now it's time to test your knowledge.</strong>";

    document.getElementById("exam-intro-rules").innerHTML =
        isHebrew
            ? "במבחן 20 תרגילים.<br>לכל תרגיל יש שני ניסיונות.<br>לאחר שני ניסיונות שגויים עוברים לתרגיל הבא.<br>כדי לעבור יש לפתור לפחות 19 מתוך 20 התרגילים."
            : "The exam has 20 puzzles.<br>You have two attempts for each puzzle.<br>After two incorrect attempts, you move to the next puzzle.<br>To pass, you must solve at least 19 out of 20 puzzles.";

    document.getElementById("exam-start-button").textContent =
        isHebrew ? "התחלת המבחן" : "Start Exam";
        
document.getElementById("exam-intro-back-button").textContent =
    isHebrew ? "חזרה לבחירת קבוצות" : "Back to Group Selection";
   
updateProgress();
// Update exam results when switching language
if (!document.getElementById("exam-result-screen").hidden) {
    showExamResults();
}
}

function updateProgress() {
    const t = translations[currentLanguage];

 const groupPrefix =
    selectedGroup === "exam"
        ? (currentLanguage === "he"
            ? "מבחן — "
            : "Exam — ")
        : selectedGroup && selectedGroup !== "all"
            ? (currentLanguage === "he"
                ? `קבוצה ${selectedGroup} — `
                : `Group ${selectedGroup} — `)
            : "";

    document.getElementById("progress").textContent =
        `${groupPrefix}${t.progress} ${currentPuzzleIndex + 1} ${t.of} ${puzzles.length}`;

    updateProgressBar();
    updatePuzzleNavigation();
}


function showMessage(type) {
    if (type === "retry" && examActive && examAttempts >= 1) {
    messageElement.textContent = "";
    messageElement.className = "";
    playRetrySound();
    return;
}

    const t = translations[currentLanguage];

    // Restart message animation
    messageElement.className = "";
    void messageElement.offsetWidth;

    messageElement.textContent = t[type] || "";
    messageElement.className = type;

    // Play sound with the message
    if (type === "success") {
        playSuccessSound();
    }

    if (type === "retry") {
        playRetrySound();
    }
}



function drawBoard() {
    boardElement.innerHTML = "";

    boardElement.style.display = "grid";
    boardElement.style.gridTemplateColumns = "repeat(8, 1fr)";
    boardElement.style.gridTemplateRows = "repeat(8, 1fr)";

    const board = game.board();

    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const square = document.createElement("div");

            const file = "abcdefgh"[col];
            const rank = 8 - row;
            const squareName = file + rank;

            square.classList.add("square");// Identify the square for mouse and touch interactions
square.dataset.square = squareName;// Show chess coordinates

if (row === 7) {
    const fileLabel = document.createElement("span");
    fileLabel.className = "file-label";
    fileLabel.textContent = file;
    square.appendChild(fileLabel);
}

if (col === 0) {
    const rankLabel = document.createElement("span");
    rankLabel.className = "rank-label";
    rankLabel.textContent = rank;
    square.appendChild(rankLabel);
}

           square.classList.add(
    (row + col) % 2 === 0 ? "light" : "dark"
);

         if (selectedSquare === squareName) {
    square.classList.add("selected");
}

// Highlight legal moves
if (possibleMoves.includes(squareName)) {
    square.classList.add("possible-move");
}

            const piece = board[row][col];

 if (piece) {
    const color = piece.color;
    const type = piece.type.toUpperCase();

    const pieceElement = document.createElement("img");

    pieceElement.className = "chess-piece";
    pieceElement.src = `./pieces/${color}${type}.svg`;
    pieceElement.alt = `${color}${type}`;
    pieceElement.draggable = false;

    square.appendChild(pieceElement);
}

            square.addEventListener("click", () => {
                handleSquareClick(squareName);
            });

            boardElement.appendChild(square);
        }
    }
}

function handleSquareClick(squareName) {
    if (wrongMoveAnimating || puzzleCompleted || !puzzles.length) {
        return;
    }

    const piece = game.get(squareName);

   if (!selectedSquare) {
    if (piece && piece.color === "w") {
        selectedSquare = squareName;

        possibleMoves = game.moves({
            square: squareName,
            verbose: true
        }).map(move => move.to);

        drawBoard();
    }
    return;
}

   if (selectedSquare === squareName) {
    selectedSquare = null;
    possibleMoves = [];
    drawBoard();
    return;
}

   if (piece && piece.color === "w") {
    selectedSquare = squareName;

    possibleMoves = game.moves({
        square: squareName,
        verbose: true
    }).map(move => move.to);

    drawBoard();
    return;
}

    const from = selectedSquare;
    selectedSquare = null;possibleMoves = [];

    const puzzle = puzzles[currentPuzzleIndex];

    // Find all legal moves to the selected destination.
    const legalMoves = game.moves({
        square: from,
        verbose: true
    }).filter(move => move.to === squareName);

    if (legalMoves.length === 0) {
        showMessage("retry");
        drawBoard();
        return;
    }
if (examActive && examAttempts === 1) {
    messageElement.textContent = "";
    messageElement.className = "";
}
    // Check whether the move is a pawn promotion
const promotionMoves = legalMoves.filter(
    move => move.promotion
);

if (promotionMoves.length > 0) {
    openPromotionDialog(from, squareName);
    return;
}
    // Handle promotions, including multiple mating promotions.
    let successfulMove = null;

    for (const candidate of legalMoves) {
        const testGame = new Chess(puzzle.fen);

        const testMove = testGame.move({
            from: candidate.from,
            to: candidate.to,
            promotion: candidate.promotion || "q"
        });

        if (testMove && testGame.in_checkmate()) {
            successfulMove = candidate;
            break;
        }
    }

    if (successfulMove) {
        if (examActive) {
    examScore++;
}
        game.move({
            from: successfulMove.from,
            to: successfulMove.to,
            promotion: successfulMove.promotion || "q"
        });

        puzzleCompleted = true;
        drawBoard();
        showMessage("success");

       setTimeout(() => {
    advanceToNextPuzzle();
}, 1500);

    } else {
        showMessage("retry");
        drawBoard();
      animateWrongMoveDefense(from, squareName, "q", () => {
    if (examActive) {
        registerExamMistake();
    } else {
        registerTrainingMistake();
    }
});
    }
}
function areAllGroupsCompleted() {
    const groups = ["1", "2", "3", "4", "5"];

    return groups.every(group => {
        const key = `${PROGRESS_KEY}_${group}`;
        const total = getPuzzlesByGroup(group).length;
        const saved = localStorage.getItem(key + "_solved");

        if (saved !== null) {
            try {
                const data = JSON.parse(saved);

                if (!Array.isArray(data)) return false;

                const solved = new Set(data.filter(index =>
                    Number.isInteger(index) &&
                    index >= 0 &&
                    index < total
                ));

                return total > 0 && solved.size === total;
            } catch (error) {
                return false;
            }
        }

        const completed = Number(localStorage.getItem(key) || 0);

        return total > 0 && completed >= total;
    });
}
function advanceToNextPuzzle() {
    markPuzzleSolved();

    currentPuzzleIndex++;
    saveProgress();

    // Save exam score and current position
if (selectedGroup === "exam" && examActive) {
    examAttempts = 0;
    saveExamState();
}
if (selectedGroup !== "exam" &&
    currentPuzzleIndex >= puzzles.length) {

    const solved = getSolvedPuzzles();

    if (solved.size < puzzles.length) {
        currentPuzzleIndex = puzzles.findIndex(
            (_, index) => !solved.has(index)
        );

        saveProgress();
        loadPuzzle();
        return;
    }
}
   if (currentPuzzleIndex >= puzzles.length) {
        if (selectedGroup === "exam") {
        showExamResults();
        return;
    }
    if (areAllGroupsCompleted()) {
        showMessage("finished");
        console.log("All 90 puzzles completed!");
        showCompletionScreen();
    } else {
        showMessage("finished");
        console.log("Current puzzle group completed.");
    }
    return;
}

    loadPuzzle();
}
function showCompletionScreen() {
    const completionScreen =
        document.getElementById("completion-screen");

    const chessboard =
        document.getElementById("chessboard");

    if (!completionScreen || !chessboard) {
        return;
    }

    chessboard.hidden = true;
    completionScreen.hidden = true;
document.getElementById("exam-intro-screen").hidden = false;
}
function loadPuzzle() {
    animationGeneration++;
    wrongMoveAnimating = false;
    trainingMistakes = 0;
document.getElementById("hint-button").hidden = true;

        // Restore exam safely after page refresh
    if (selectedGroup === "exam" && !examActive) {
        document.getElementById("welcome-screen").hidden = true;
        document.getElementById("completion-screen").hidden = true;
        document.getElementById("exam-result-screen").hidden = true;
        boardElement.hidden = true;
        messageElement.textContent = "";
        document.getElementById("exam-intro-screen").hidden = false;
        return;
    }
       
       if (currentPuzzleIndex >= puzzles.length) {
    if (areAllGroupsCompleted()) {
        showMessage("finished");
        showCompletionScreen();
        return;
    }

    if (puzzles.length === 0) {
        showMessage("loadError");
        return;
    }

    currentPuzzleIndex = puzzles.length - 1;
}
    const puzzle = puzzles[currentPuzzleIndex];

    if (!puzzle || !puzzle.fen) {
        showMessage("loadError");
        return;
    }

    const loaded = game.load(puzzle.fen);

    if (!loaded) {
        showMessage("loadError");
        return;
    }

    selectedSquare = null;
possibleMoves = [];
puzzleCompleted = false;

    messageElement.className = "";
    messageElement.textContent = "";

    updateProgress();
    drawBoard();
}// Get puzzle groups from the database
 function getPuzzleGroups() {
    return ["1", "2", "3", "4", "5", "exam"];
}

function getPuzzlesByGroup(group) {
        if (group === "exam") {
        return examPuzzles;
    }
    

    return allPuzzles.filter(puzzle => {
        const source = (puzzle.source_file || "").toLowerCase();
        const match = source.match(/\d+-\d+/);
        const number = match ? match[0] : "";

        switch (group) {
            case "1":
                return number === "1-1" || number === "1-2";

            case "2":
                return number === "1-3" || number === "1-4";

            case "3":
                return number === "1-5" || number === "1-6";

            case "4":
                return source === "discovered check.pdf" ||
                       source === "double check.pdf";

            case "5":
                return source === "pin.pdf" ||
                       source === "mix.pdf";

            default:
                return false;
        }
    });
}
 

async function loadDatabase() {
    try {
        const response = await fetch("chess_app_database.json");

        if (!response.ok) {
            throw new Error("Database not found");
        }

        const data = await response.json();
        // Load the 20 exam puzzles separately
const examResponse = await fetch("mate1_exam_20_preliminary.json");

if (!examResponse.ok) {
    throw new Error("Exam database not found");
}

const examData = await examResponse.json();

examPuzzles = Array.isArray(examData)
    ? examData
    : examData.puzzles || [];
    console.log("Exam puzzles loaded:", examPuzzles.length);

    // Restore permanent Stage 2 access on every startup
restoreExamState();

allPuzzles = data.puzzles.filter(     
            puzzle =>
                puzzle.app_status === "READY" &&
                puzzle.fen
        );
const validGroups = getPuzzleGroups();

if (!validGroups.includes(selectedGroup)) {
    selectedGroup = null;
    localStorage.removeItem(SELECTED_GROUP_KEY);

    puzzles = [];
    currentPuzzleIndex = 0;

    groupDialog.hidden = true;
    welcomeScreen.hidden = false;

    return;
}


puzzles = getPuzzlesByGroup(selectedGroup);
        if (puzzles.length === 0) {
            throw new Error("No puzzles available");
        }

      // Restore saved progress
currentPuzzleIndex = restoreProgress();

// Restore exam state separately
if (selectedGroup === "exam") {
    const savedExam = restoreExamState();
    // Restore completed exam results
if (savedExam &&
    !savedExam.active &&
    savedExam.puzzleIndex === examPuzzles.length) {

    currentPuzzleIndex = savedExam.puzzleIndex;
    examScore = savedExam.score;
    examAttempts = savedExam.attempts;
    examActive = false;

    document.getElementById("welcome-screen").hidden = true;
    showExamResults();
    return;
}

    if (savedExam && savedExam.active &&
        savedExam.puzzleIndex < examPuzzles.length) {

        currentPuzzleIndex = savedExam.puzzleIndex;
        examScore = savedExam.score;
        examAttempts = savedExam.attempts;
        examActive = true;

        document.getElementById("welcome-screen").hidden = true;
        document.getElementById("exam-intro-screen").hidden = true;
        document.getElementById("exam-result-screen").hidden = true;
        boardElement.hidden = false;
    }
}

loadPuzzle();

    } catch (error) {
        console.error(error);
        showMessage("loadError");
    }
}

languageButton.addEventListener("click", () => {
    currentLanguage =
        currentLanguage === "he" ? "en" : "he";

    localStorage.setItem("chessLanguage", currentLanguage);

    updateLanguage();
});
// Welcome screen language button
document.getElementById("welcome-language-button")
    .addEventListener("click", () => {
        languageButton.click();
    });
// Start application
updateLanguage();
loadDatabase();// Chess piece dragging — mouse and touch

boardElement.addEventListener("pointerdown", (event) => {
    if (puzzleCompleted || !puzzles.length) return;

    const squareElement = event.target.closest(".square");
    if (!squareElement) return;

    const squareName = squareElement.dataset.square;
    const piece = game.get(squareName);

    if (!piece || piece.color !== "w") return;

    dragStartSquare = squareName;
    dragStartX = event.clientX;
    dragStartY = event.clientY;
    dragMoved = false;
});

boardElement.addEventListener("pointermove", (event) => {
    if (!dragStartSquare) return;

    const distance = Math.hypot(
        event.clientX - dragStartX,
        event.clientY - dragStartY
    );

    if (distance > 10 && !dragMoved) {
        dragMoved = true;

        const piece = game.get(dragStartSquare);

        if (piece) {
            createDraggedPiece(
                piece,
                event.clientX,
                event.clientY
            );
        }
    }

    if (dragMoved) {
        moveDraggedPiece(event.clientX, event.clientY);
    }
});

boardElement.addEventListener("pointerup", (event) => {
    if (!dragStartSquare) return;

   const from = dragStartSquare;
dragStartSquare = null;

removeDraggedPiece();

if (!dragMoved) return;

    // Find the square under the pointer
    const element = document.elementFromPoint(
        event.clientX,
        event.clientY
    );

    const targetSquare = element?.closest(".square");
    if (!targetSquare) return;

    const to = targetSquare.dataset.square;

    if (from === to) return;

    // Select the piece and use the existing move handler
    selectedSquare = from;

    possibleMoves = game.moves({
        square: from,
        verbose: true
    }).map(move => move.to);

    handleSquareClick(to);
});

boardElement.addEventListener("pointercancel", () => {
    dragStartSquare = null;
    dragMoved = false;
    removeDraggedPiece();
});
function createDraggedPiece(piece, x, y) {
    removeDraggedPiece();

    const symbol = piece.color === "w"
        ? piece.type.toUpperCase()
        : piece.type;

    const squareSize = boardElement.clientWidth / 8;

    draggedPieceElement = document.createElement("div");

    draggedPieceElement.className = "dragged-piece";
    draggedPieceElement.textContent = pieces[symbol];

    draggedPieceElement.style.width = squareSize + "px";
    draggedPieceElement.style.height = squareSize + "px";

    document.body.appendChild(draggedPieceElement);

    moveDraggedPiece(x, y);
}

function moveDraggedPiece(x, y) {
    if (!draggedPieceElement) return;

    draggedPieceElement.style.left = x + "px";
    draggedPieceElement.style.top = y + "px";
}

function removeDraggedPiece() {
    if (draggedPieceElement) {
        draggedPieceElement.remove();
        draggedPieceElement = null;
    }
}// Pawn promotion dialog

const promotionDialog =
    document.getElementById("promotion-dialog");

const promotionTitle =
    document.getElementById("promotion-title");

const promotionCancel =
    document.getElementById("promotion-cancel");

let pendingPromotion = null;

// Open promotion dialog
function openPromotionDialog(from, to) {
    pendingPromotion = { from, to };

    updatePromotionLanguage();

    promotionDialog.hidden = false;
}

// Update promotion dialog language
function updatePromotionLanguage() {
    if (currentLanguage === "he") {
        promotionTitle.textContent = "בחר כלי להכתרה";
        promotionCancel.textContent = "ביטול";
    } else {
        promotionTitle.textContent = "Choose a piece";
        promotionCancel.textContent = "Cancel";
    }

    const names = {
        he: {
            q: "מלכה",
            r: "צריח",
            b: "רץ",
            n: "פרש"
        },
        en: {
            q: "Queen",
            r: "Rook",
            b: "Bishop",
            n: "Knight"
        }
    };

    document.querySelectorAll(".promotion-choice")
        .forEach(button => {
            const type = button.dataset.promotion;
            button.setAttribute(
                "aria-label",
                names[currentLanguage][type]
            );
        });
}

// Handle promotion choice
document.querySelectorAll(".promotion-choice")
    .forEach(button => {
        button.addEventListener("click", () => {
            if (!pendingPromotion) return;

            const { from, to } = pendingPromotion;
            const promotion = button.dataset.promotion;

            pendingPromotion = null;
            promotionDialog.hidden = true;

            const testGame = new Chess(
                puzzles[currentPuzzleIndex].fen
            );

            const move = testGame.move({
                from: from,
                to: to,
                promotion: promotion
            });

            if (move && testGame.in_checkmate()) {

                game.move({
                    from: from,
                    to: to,
                    promotion: promotion
                });

                puzzleCompleted = true;
                if (examActive) {
    examScore++;
}
                drawBoard();
                showMessage("success");
                setTimeout(() => {
    advanceToNextPuzzle();
}, 1500);

                   

            } else {
                showMessage("retry");
                drawBoard();
             animateWrongMoveDefense(from, to, promotion, () => {
    if (examActive) {
        registerExamMistake();
    } else {
        registerTrainingMistake();
    }
});
            }
        });
    });

// Cancel promotion
promotionCancel.addEventListener("click", () => {
    pendingPromotion = null;
    promotionDialog.hidden = true;

    selectedSquare = null;
    possibleMoves = [];

    drawBoard();
});// Save and restore puzzle progress

const PROGRESS_KEY = "chessKidsProgress";
function getProgressKey() {
    return selectedGroup === "all"
        ? PROGRESS_KEY
        : `${PROGRESS_KEY}_${selectedGroup}`;
}

function getSolvedKey() {
    return getProgressKey() + "_solved";
}
function getSolvedPuzzles() {
    const saved = localStorage.getItem(getSolvedKey());

    if (saved !== null) {
        try {
            const data = JSON.parse(saved);

            if (Array.isArray(data)) {
                return new Set(data.filter(index =>
                    Number.isInteger(index) &&
                    index >= 0 &&
                    index < puzzles.length
                ));
            }
        } catch (error) {
            console.warn("Invalid solved puzzles data");
        }
    }

    const completed = restoreProgress();

    const solved = new Set(
        Array.from({ length: completed }, (_, index) => index)
    );

    localStorage.setItem(
        getSolvedKey(),
        JSON.stringify([...solved])
    );

    return solved;
}
function markPuzzleSolved() {
    if (examActive || selectedGroup === "exam") return;

    if (currentPuzzleIndex < 0 ||
        currentPuzzleIndex >= puzzles.length) return;

    const solved = getSolvedPuzzles();

    solved.add(currentPuzzleIndex);

    localStorage.setItem(
        getSolvedKey(),
        JSON.stringify([...solved])
    );
}
function saveProgress() {
    localStorage.setItem(
        getProgressKey(),
        String(currentPuzzleIndex)
    );
}

function restoreProgress() {
   const saved = localStorage.getItem(getProgressKey());

    if (saved === null) {
        return 0;
    }

    const index = Number(saved);

    if (!Number.isInteger(index) ||
        index < 0 ||
      index > puzzles.length) {
        return 0;
    }

    return index;
}// Restart puzzles from the beginning

const restartButton =
    document.getElementById("restart-button");

function updateRestartLanguage() {
    restartButton.textContent =
        currentLanguage === "he"
            ? "התחל מחדש"
            : "Start Over";
}

restartButton.addEventListener("click", () => {
    const question =
        currentLanguage === "he"
            ? "האם להתחיל מחדש מתרגיל 1? ההתקדמות הקודמת תימחק."
            : "Start again from puzzle 1? Previous progress will be lost.";

    if (!confirm(question)) {
        return;
    }

    currentPuzzleIndex = 0;
    saveProgress();

if (selectedGroup !== "exam") {
    localStorage.setItem(getSolvedKey(), "[]");
}

    selectedSquare = null;
    possibleMoves = [];
    puzzleCompleted = false;

    loadPuzzle();
});

// Update restart button when language changes
languageButton.addEventListener("click", updateRestartLanguage);

// Set initial button language
updateRestartLanguage();// Update the visual progress bar
function updateProgressBar() {
    const progressBar = document.getElementById("progress-bar");
    const progressContainer =
        document.querySelector(".progress-container");

    if (!progressBar || !progressContainer || puzzles.length === 0) {
        return;
    }

    const completed = selectedGroup === "exam"
    ? Math.min(currentPuzzleIndex, puzzles.length)
    : getSolvedPuzzles().size;
    const percentage = (completed / puzzles.length) * 100;

    progressBar.style.width = percentage + "%";

    progressContainer.setAttribute(
        "aria-valuenow",
        String(completed)
    );

    progressContainer.setAttribute(
        "aria-valuemax",
        String(puzzles.length)
    );
}// Chess Kids - Sound effects

let audioContext = null;

function playTone(frequency, duration, delay = 0) {
    try {
        const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) return;

        if (!audioContext) {
            audioContext = new AudioContextClass();
        }

        if (audioContext.state === "suspended") {
            audioContext.resume().catch(() => {});
        }

        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        oscillator.type = "sine";
        oscillator.frequency.value = frequency;

        const startTime = audioContext.currentTime + delay;

        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.exponentialRampToValueAtTime(
            0.12,
            startTime + 0.02
        );
        gain.gain.exponentialRampToValueAtTime(
            0.0001,
            startTime + duration
        );

        oscillator.connect(gain);
        gain.connect(audioContext.destination);

        oscillator.start(startTime);
        oscillator.stop(startTime + duration + 0.01);

    } catch (error) {
        console.warn("Sound unavailable:", error);
    }
}

// Happy sound for a correct move
function playSuccessSound() {
    playTone(523.25, 0.18);
    playTone(659.25, 0.18, 0.16);
    playTone(783.99, 0.30, 0.32);
}

// Gentle sound for an incorrect move
function playRetrySound() {
    playTone(392, 0.16);
    playTone(329.63, 0.22, 0.15);
}// Register Service Worker for PWA

if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker
            .register("./service-worker.js")
            .then(registration => {
                console.log(
                    "Service Worker registered:",
                    registration.scope
                );
            })
            .catch(error => {
                console.error(
                    "Service Worker registration failed:",
                    error
                );
            });
    });
}// Version 1.1 - Puzzle group selection

const groupButton = document.getElementById("group-button");
const groupDialog = document.getElementById("group-dialog");
const groupList = document.getElementById("group-list");
const groupCancel = document.getElementById("group-cancel");
// Select a puzzle group
function selectPuzzleGroup(group) {
        if (group === "exam") {
        groupDialog.hidden = true;
        boardElement.hidden = true;

        document.getElementById("exam-result-screen").hidden = true;
        document.getElementById("completion-screen").hidden = true;
        examIntroScreen.hidden = false;
updatePuzzleNavigation();
        return;
    }
    const selectedPuzzles = getPuzzlesByGroup(group);

    if (selectedPuzzles.length === 0) {
        console.error("No puzzles in group:", group);
        return;
    }
examActive = false;
examAttempts = 0;

document.getElementById("exam-intro-screen").hidden = true;
document.getElementById("exam-result-screen").hidden = true;
document.getElementById("completion-screen").hidden = true;
boardElement.hidden = false;

    selectedGroup = group;
    localStorage.setItem(SELECTED_GROUP_KEY, selectedGroup);
    puzzles = selectedPuzzles;

    currentPuzzleIndex = restoreProgress();

// Reopen a completed group at its last puzzle
if (currentPuzzleIndex >= puzzles.length) {
    currentPuzzleIndex = puzzles.length - 1;
}

    groupDialog.hidden = true;

    loadPuzzle();
}
const groupNames = {
    he: {
        "1": "מט פשוט 1",
        "2": "מט פשוט 2",
        "3": "מט פשוט+",
        "4": "שח נגלה ושח כפול",
        "5": "ריתוק ותרגילים מעורבים",
"exam": "מבחן מסכם — מט במסע אחד"
    },
    en: {
        "1": "Simple Mate 1",
        "2": "Simple Mate 2",
        "3": "Simple Mate+",
        "4": "Discovered & Double Check",
       "5": "Pin & Mixed Puzzles",
"exam": "Final Exam — Mate in One"
    }
};
function openGroupDialog() {
    groupList.innerHTML = "";

    const groups = getPuzzleGroups();



    groups.forEach(group => {
       const count = getPuzzlesByGroup(group).length;

        const button = document.createElement("button");
        button.type = "button";

       const groupName = groupNames[currentLanguage][group];

button.textContent =
    currentLanguage === "he"
        ? `קבוצה ${group} — ${groupName} (${count})`
        : `Group ${group} — ${groupName} (${count})`;
button.addEventListener("click", () => {
    selectPuzzleGroup(group);
});
        groupList.appendChild(button);
    });

    document.getElementById("group-dialog-title").textContent =
        currentLanguage === "he"
            ? "בחירת קבוצת תרגילים"
            : "Choose Puzzle Group";

    groupCancel.textContent =
    currentLanguage === "he" ? "חזרה" : "Back";

// Permanent navigation to Stage 2
const nextStageButton =
    document.getElementById("group-next-stage-button");

nextStageButton.textContent =
    currentLanguage === "he"
        ? "מעבר לשלב השני"
        : "Go to Stage 2";

nextStageButton.hidden =
    localStorage.getItem("chessKidsStage2Unlocked") !== "true";

    groupDialog.hidden = false;
}

groupButton.addEventListener("click", () => {
    if (examActive && selectedGroup === "exam") {
        const question =
            currentLanguage === "he"
                ? "האם לצאת מהמבחן? ההתקדמות תישמר."
                : "Exit the exam? Your progress will be saved.";

        if (!confirm(question)) {
            return;
        }

        saveExamState();
    }

    openGroupDialog();
});
document.getElementById("completion-groups-button")
    .addEventListener("click", () => {
        document.getElementById("completion-screen").hidden = true;
        document.getElementById("chessboard").hidden = false;
        openGroupDialog();
    });
groupCancel.addEventListener("click", () => {
    groupDialog.hidden = true;

    if (!selectedGroup) {
        welcomeScreen.hidden = false;
    }
});


// Welcome screen
const welcomeScreen = document.getElementById("welcome-screen");
const welcomeStartButton = document.getElementById("welcome-start-button");
welcomeScreen.hidden =
    localStorage.getItem(SELECTED_GROUP_KEY) !== null ||
    localStorage.getItem("chessWelcomeSeen") === "true";

welcomeStartButton.addEventListener("click", () => {
    welcomeScreen.hidden = true;
    localStorage.setItem("chessWelcomeSeen", "true");

    openGroupDialog();
});
// Exam — start button
const examIntroScreen = document.getElementById("exam-intro-screen");
const examStartButton = document.getElementById("exam-start-button");

// Return from exam introduction to group selection
document.getElementById("exam-intro-back-button")
    .addEventListener("click", () => {
        openGroupDialog();
    });

examStartButton.addEventListener("click", () => {
    localStorage.setItem("chessWelcomeSeen", "true");
    welcomeScreen.hidden = true;
    examIntroScreen.hidden = true;

    selectedGroup = "exam";
    localStorage.setItem(SELECTED_GROUP_KEY, selectedGroup);

    puzzles = examPuzzles;
   const savedExam = restoreExamState();

if (savedExam && savedExam.active &&
    savedExam.puzzleIndex < examPuzzles.length) {

    currentPuzzleIndex = savedExam.puzzleIndex;
    examScore = savedExam.score;
    examAttempts = savedExam.attempts;

} else {

    currentPuzzleIndex = 0;
    examScore = 0;
    examAttempts = 0;
}

examActive = true;
    saveProgress();
saveExamState();

    boardElement.hidden = false;
    loadPuzzle();
});
// Exam — count incorrect attempts
function registerExamMistake() {
    if (!examActive) return;

    examAttempts++;
    saveExamState();

    if (examAttempts >= 2) {
        puzzleCompleted = true;

        setTimeout(() => {
            advanceToNextPuzzle();
        }, 1500);
    }
}
// Exam — display final results
function showExamResults() {
    examActive = false;
    // Save completed exam state
saveExamState();
updateProgressBar();
    // Clear the last puzzle message
messageElement.textContent = "";
messageElement.className = "";
    // Hide welcome screen
document.getElementById("welcome-screen").hidden = true;
    // Display exam completion instead of Puzzle 21 of 20
document.getElementById("progress").textContent =
    currentLanguage === "he"
        ? "המבחן הסתיים"
        : "Exam Completed";


    const passed = examScore >= 19;
    // Permanently unlock Stage 2 after passing the exam
if (passed) {
    localStorage.setItem("chessKidsStage2Unlocked", "true");
}
    const isHebrew = currentLanguage === "he";

    document.getElementById("chessboard").hidden = true;
    document.getElementById("exam-intro-screen").hidden = true;
    document.getElementById("completion-screen").hidden = true;

    const resultScreen =
        document.getElementById("exam-result-screen");

    document.getElementById("exam-result-logo").hidden = !passed;

document.getElementById("exam-result-title").textContent =
    passed
        ? (isHebrew ? "כל הכבוד!" : "Congratulations!")
        : (isHebrew ? "כדאי להמשיך להתאמן!" : "Keep Practicing!");

    document.getElementById("exam-result-score").textContent =
        isHebrew
            ? `הציון שלך: ${examScore} מתוך 20`
            : `Your score: ${examScore} out of 20`;

    document.getElementById("exam-result-message").textContent =
        passed
            ? (isHebrew
                ? "עברת את המבחן! אפשר להתקדם למט בשני מהלכים."
                : "You passed! You can advance to Mate in Two.")
            : (isHebrew
                ? "מומלץ לחזור לתרגול ולנסות שוב את המבחן."
                : "Practice some more and try the exam again.");

    document.getElementById("exam-retry-button").hidden = passed;
    document.getElementById("exam-next-stage-button").hidden = !passed;

// Exam result buttons — Hebrew / English
document.getElementById("exam-retry-button").textContent =
    isHebrew ? "נסה את המבחן שוב" : "Try Exam Again";

document.getElementById("exam-practice-button").textContent =
    isHebrew ? "חזרה לתרגול" : "Back to Practice";

document.getElementById("exam-next-stage-button").textContent =
    isHebrew ? "מעבר למט בשני מהלכים" : "Continue to Mate in Two";
    resultScreen.hidden = false;
}
// Exam — retry
document.getElementById("exam-retry-button")
    .addEventListener("click", () => {
        document.getElementById("exam-result-screen").hidden = true;

        selectedGroup = "exam";
        localStorage.setItem(SELECTED_GROUP_KEY, selectedGroup);

        puzzles = examPuzzles;
        currentPuzzleIndex = 0;

        examScore = 0;
        examAttempts = 0;
        examActive = true;

        saveProgress();
        saveExamState();

        boardElement.hidden = false;
        loadPuzzle();
    });
    // Exam — return to practice
document.getElementById("exam-practice-button")
    .addEventListener("click", () => {
        document.getElementById("exam-result-screen").hidden = true;

        examActive = false;

        selectedGroup = "1";
        localStorage.setItem(SELECTED_GROUP_KEY, selectedGroup);

        puzzles = getPuzzlesByGroup(selectedGroup);
        currentPuzzleIndex = restoreProgress();

        boardElement.hidden = false;

        if (currentPuzzleIndex >= puzzles.length) {
            currentPuzzleIndex = 0;
            saveProgress();
        }

        loadPuzzle();
        openGroupDialog();
    });
    // Exam — advance to Mate in Two
document.getElementById("exam-next-stage-button")
    .addEventListener("click", () => {
        window.location.href = "./mate2/";
    });
    // Save exam state separately from practice progress
function saveExamState() {
    const examState = {
        puzzleIndex: currentPuzzleIndex,
        score: examScore,
        attempts: examAttempts,
        active: examActive
    };

    localStorage.setItem(
        "chessKidsExamState",
        JSON.stringify(examState)
    );
}
// Restore saved exam state
function restoreExamState() {
    const saved = localStorage.getItem("chessKidsExamState");

    if (!saved) {
        return null;
    }

    try {
        const state = JSON.parse(saved);

        if (
            !Number.isInteger(state.puzzleIndex) ||
            state.puzzleIndex < 0 ||
            state.puzzleIndex > examPuzzles.length ||
            !Number.isInteger(state.score) ||
            state.score < 0 ||
            state.score > 20 ||
            !Number.isInteger(state.attempts) ||
            state.attempts < 0 ||
            state.attempts > 2 ||
            typeof state.active !== "boolean"
        ) {
            return null;
        }
// Restore Stage 2 access from a previously passed exam
if (
    state.active === false &&
    state.puzzleIndex === 20 &&
    state.score >= 19
) {
    localStorage.setItem("chessKidsStage2Unlocked", "true");
}
        return state;
    } catch (error) {
        console.error("Cannot restore exam state:", error);
        return null;
    }
}
// Training - count incorrect attempts

function registerTrainingMistake() {
    if (examActive || selectedGroup === "exam") return;

    trainingMistakes++;

    if (trainingMistakes >= 2) {
        const hintButton = document.getElementById("hint-button");

        hintButton.textContent =
            currentLanguage === "he" ? "רמז" : "Hint";

        hintButton.hidden = false;
    }
}
// Find a legal mating move for the hint
function findHintMove() {
    if (examActive || selectedGroup === "exam" || puzzleCompleted) {
        return null;
    }

    const puzzle = puzzles[currentPuzzleIndex];

    if (!puzzle || !puzzle.fen) return null;

    const testGame = new Chess(puzzle.fen);
    const legalMoves = testGame.moves({ verbose: true });

    for (const move of legalMoves) {
        testGame.move({
            from: move.from,
            to: move.to,
            promotion: move.promotion || "q"
        });

        const isMate = testGame.in_checkmate();
        testGame.undo();

        if (isMate) return move;
    }

    return null;
}
// Display the mating move hint
function showTrainingHint() {
    if (trainingMistakes < 2) return;

    const move = findHintMove();
    if (!move) return;

    boardElement
        .querySelectorAll(".hint-origin, .hint-target")
        .forEach(square => {
            square.classList.remove("hint-origin", "hint-target");
        });

    const origin = boardElement.querySelector(
        `[data-square="${move.from}"]`
    );

    const target = boardElement.querySelector(
        `[data-square="${move.to}"]`
    );

    if (origin) origin.classList.add("hint-origin");
    
}

document.getElementById("hint-button")
    .addEventListener("click", showTrainingHint);
    // Animate a chess piece from one square to another
function animatePieceMove(from, to, onComplete) {
    const generation = animationGeneration;

    const fromSquare = boardElement.querySelector(
        `[data-square="${from}"]`
    );

    const toSquare = boardElement.querySelector(
        `[data-square="${to}"]`
    );

    const piece = fromSquare?.querySelector("img");

    if (!fromSquare || !toSquare || !piece) {
        onComplete();
        return;
    }

    const fromRect = fromSquare.getBoundingClientRect();
    const toRect = toSquare.getBoundingClientRect();

    const dx = toRect.left - fromRect.left;
    const dy = toRect.top - fromRect.top;

    piece.classList.add("animated-piece-moving");

    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            if (generation !== animationGeneration) return;

            piece.style.transform =
                `translate(${dx}px, ${dy}px)`;
        });
    });

    setTimeout(() => {
        if (generation !== animationGeneration) return;

        piece.classList.remove("animated-piece-moving");
        piece.style.transform = "";

        onComplete();
    }, 1100);
}
// Choose a legal defensive move for Black
async function chooseStockfishDefense(position) {
    const legalMoves = position.moves({ verbose: true });

    if (!legalMoves.length) return null;

    try {
        const bestMove = await getStockfishBestMove(position.fen());

        if (bestMove) {
            const reply = legalMoves.find(move =>
                move.from === bestMove.slice(0, 2) &&
                move.to === bestMove.slice(2, 4) &&
                (move.promotion || "") === bestMove.slice(4)
            );

            if (reply) {
                console.log("Stockfish defense:", bestMove);
                return reply;
            }
        }
    } catch (error) {
        console.warn("Stockfish defense failed:", error);
    }

    console.warn("Using fallback defense");
    return chooseBlackDefense(position);
}


function chooseBlackDefense(game) {
    const replies = game.moves({ verbose: true });

    if (!replies.length) return null;

    const values = {
        p: 1,
        n: 3,
        b: 3,
        r: 5,
        q: 9
    };

    let bestReply = null;
    let bestScore = -Infinity;

    for (const reply of replies) {
        game.move({
            from: reply.from,
            to: reply.to,
            promotion: reply.promotion || "q"
        });

        let score = 0;

        if (game.in_checkmate()) {
            score += 10000;
        }

        if (reply.captured) {
            score += (values[reply.captured] || 0) * 10;
        }

        if (game.in_check()) {
            score += 5;
        }

        game.undo();

        if (score > bestScore) {
            bestScore = score;
            bestReply = reply;
        }
    }

    return bestReply;
}
// Display a temporary position during animation
function showAnimationPosition(fen) {
    const loaded = game.load(fen);

    if (!loaded) return false;

    selectedSquare = null;
    possibleMoves = [];

    drawBoard();

    return true;
}
// Animate an incorrect move and Black's defense
function animateWrongMoveDefense(from, to, promotion, onComplete) {
    if (wrongMoveAnimating) return;

    const generation = animationGeneration;
    const originalFen = game.fen();
    const trial = new Chess(originalFen);

    const whiteMove = trial.move({
        from: from,
        to: to,
        promotion: promotion || "q"
    });

    if (!whiteMove) {
        onComplete();
        return;
    }

    wrongMoveAnimating = true;

    function restorePosition() {
        if (generation !== animationGeneration) return;

        showAnimationPosition(originalFen);
        wrongMoveAnimating = false;
        onComplete();
    }

    animatePieceMove(from, to, async () => {
        if (generation !== animationGeneration) return;

        showAnimationPosition(trial.fen());

        const reply = await chooseStockfishDefense(trial);

if (generation !== animationGeneration) return;

        if (!reply) {
            setTimeout(restorePosition, 1000);
            return;
        }

        animatePieceMove(reply.from, reply.to, () => {
            if (generation !== animationGeneration) return;

            trial.move({
                from: reply.from,
                to: reply.to,
                promotion: reply.promotion || "q"
            });

            showAnimationPosition(trial.fen());

            setTimeout(restorePosition, 1000);
        });
    });
}
// Update puzzle navigation buttons
function updateGroupButtonLabel() {
    document.getElementById("group-button").textContent =
        selectedGroup === "exam"
            ? (currentLanguage === "he"
                ? "יציאה מהמבחן"
                : "Exit Exam")
            : translations[currentLanguage].groupButton;
}
function updatePuzzleNavigation() {
        updateGroupButtonLabel();

    const navigation = document.getElementById("puzzle-navigation");
    const prevButton = document.getElementById("prev-puzzle");
    const nextButton = document.getElementById("next-puzzle");
    document.getElementById("restart-button").hidden =
        examActive || selectedGroup === "exam" || boardElement.hidden;
    navigation.hidden =
        examActive ||
        selectedGroup === "exam" ||
        boardElement.hidden ||
        currentPuzzleIndex >= puzzles.length;

    prevButton.textContent =
        currentLanguage === "he" ? "הקודם" : "Previous";

    nextButton.textContent =
        currentLanguage === "he" ? "הבא" : "Next";

    prevButton.disabled = currentPuzzleIndex <= 0;

    nextButton.disabled =
        currentPuzzleIndex >= puzzles.length - 1;
}
// Navigate between training puzzles
function navigatePuzzle(direction) {
    if (examActive || selectedGroup === "exam") return;

   if (boardElement.hidden || wrongMoveAnimating) return;

const groupFinished = currentPuzzleIndex >= puzzles.length;

if (puzzleCompleted && !groupFinished) return;

const baseIndex = groupFinished
    ? puzzles.length - 1
    : currentPuzzleIndex;

const newIndex = baseIndex + direction;

    if (newIndex < 0 || newIndex >= puzzles.length) return;

    // Preserve solved puzzles before changing position
    getSolvedPuzzles();

    currentPuzzleIndex = newIndex;

    saveProgress();
    loadPuzzle();
}

document.getElementById("prev-puzzle")
    .addEventListener("click", () => navigatePuzzle(-1));

document.getElementById("next-puzzle")
    .addEventListener("click", () => navigatePuzzle(1));
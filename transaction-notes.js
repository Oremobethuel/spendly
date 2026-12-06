
// ==========================================
// SPENDLY - TRANSACTION NOTES MODULE
// ==========================================

(() => {
    "use strict";

    const NOTES_STORAGE_KEY = "spendlyTransactionNotes";
    const TRANSACTIONS_STORAGE_KEY = "spendlyTransactions";

    const transactionForm = document.getElementById("transaction-form");
    const transactionList = document.getElementById("transaction-list");

    if (!transactionForm || !transactionList) {
        console.error("Spendly Notes: Required elements were not found.");
        return;
    }

    // ==========================================
    // 1. STORAGE
    // ==========================================

    function loadNotes() {
        try {
            const saved = JSON.parse(
                localStorage.getItem(NOTES_STORAGE_KEY) || "{}"
            );

            return saved &&
                typeof saved === "object" &&
                !Array.isArray(saved)
                ? saved
                : {};

        } catch (error) {
            console.error("Could not load transaction notes:", error);
            return {};
        }
    }

    function saveNotes(notes) {
        try {
            localStorage.setItem(
                NOTES_STORAGE_KEY,
                JSON.stringify(notes)
            );

            return true;

        } catch (error) {
            console.error("Could not save transaction notes:", error);

            alert(
                "Spendly could not save this note. Please check your browser storage."
            );

            return false;
        }
    }

    function loadTransactions() {
        try {
            const saved = JSON.parse(
                localStorage.getItem(TRANSACTIONS_STORAGE_KEY) || "[]"
            );

            return Array.isArray(saved) ? saved : [];

        } catch (error) {
            console.error("Could not load transactions:", error);
            return [];
        }
    }

    // ==========================================
    // 2. CREATE TRANSACTION NOTES FIELD
    // ==========================================

    function createNotesField() {
        if (document.getElementById("transaction-notes")) {
            return;
        }

        const wrapper = document.createElement("div");
        wrapper.className = "form-group transaction-notes-group";

        const label = document.createElement("label");
        label.htmlFor = "transaction-notes";
        label.textContent = "Additional Notes (Optional)";

        const textarea = document.createElement("textarea");
        textarea.id = "transaction-notes";
        textarea.name = "transactionNotes";
        textarea.rows = 3;
        textarea.maxLength = 1000;
        textarea.placeholder = "Add details about this transaction...";

        wrapper.append(label, textarea);

        const accountField = document.getElementById("transaction-account");

        if (accountField) {
            const accountGroup = accountField.closest(".form-group");

            if (accountGroup) {
                accountGroup.insertAdjacentElement("afterend", wrapper);
            } else {
                transactionForm.appendChild(wrapper);
            }
        } else {
            transactionForm.appendChild(wrapper);
        }
    }

    createNotesField();

    const notesInput = document.getElementById("transaction-notes");

    // ==========================================
    // 3. CAPTURE NOTES WHEN ADDING TRANSACTIONS
    // ==========================================

    let previousTransactionIds = new Set();
    let pendingNotes = "";

    // Capture the notes before the main form handler runs.
    transactionForm.addEventListener("submit", function () {
        previousTransactionIds = new Set(
            loadTransactions().map(transaction => transaction.id)
        );

        pendingNotes = notesInput
            ? notesInput.value.trim()
            : "";

    }, true);

    // Run after the main transaction handler.
    transactionForm.addEventListener("submit", function () {
        const transactions = loadTransactions();

        const newTransaction = transactions.find(transaction => {
            return !previousTransactionIds.has(transaction.id);
        });

        if (!newTransaction) {
            pendingNotes = "";
            return;
        }

        if (pendingNotes) {
            const notes = loadNotes();

            notes[newTransaction.id] = pendingNotes;

            saveNotes(notes);
        }

        pendingNotes = "";

        decorateTransactions();
    });

    // ==========================================
    // 4. DISPLAY NOTES USING TRANSACTION IDs
    // ==========================================

    function decorateTransactions() {
        const cards = transactionList.querySelectorAll(".transaction");

        if (!cards.length) {
            return;
        }

        const notes = loadNotes();

        cards.forEach(card => {
            // The main script assigns this ID to each transaction card.
            const transactionId = card.dataset.transactionId;

            // Never guess which transaction a card belongs to.
            if (!transactionId) {
                return;
            }

            const noteText = notes[transactionId] || "";

            const details = card.querySelector(".transaction-details");

            if (details) {
                let noteElement = details.querySelector(".transaction-note");

                if (noteText) {
                    if (!noteElement) {
                        noteElement = document.createElement("p");
                        noteElement.className = "transaction-note";
                        details.appendChild(noteElement);
                    }

                    noteElement.textContent = `Note: ${noteText}`;

                } else if (noteElement) {
                    noteElement.remove();
                }
            }

            const actions = card.querySelector(".transaction-actions");

            if (!actions) {
                return;
            }

            let editNoteButton = actions.querySelector(".edit-note-button");

            if (!editNoteButton) {
                editNoteButton = document.createElement("button");
                editNoteButton.type = "button";
                editNoteButton.className = "edit-note-button";

                actions.appendChild(editNoteButton);
            }

            editNoteButton.textContent = noteText
                ? "Edit note"
                : "Add note";

            // Always use the ID belonging to this specific card.
            editNoteButton.onclick = function () {
                editTransactionNote(transactionId);
            };
        });
    }

    // ==========================================
    // 5. ADD, EDIT OR DELETE A TRANSACTION NOTE
    // ==========================================

    function editTransactionNote(transactionId) {
        const notes = loadNotes();

        const currentNote = notes[transactionId] || "";

        const newNote = prompt(
            "Add or edit your transaction note:",
            currentNote
        );

        if (newNote === null) {
            return;
        }

        const cleanedNote = newNote.trim();

        if (cleanedNote.length > 1000) {
            alert("Notes cannot exceed 1,000 characters.");
            return;
        }

        if (cleanedNote) {
            notes[transactionId] = cleanedNote;
        } else {
            delete notes[transactionId];
        }

        if (saveNotes(notes)) {
            decorateTransactions();
        }
    }

    // ==========================================
    // 6. WATCH FOR TRANSACTION CARD CHANGES
    // ==========================================

    // Observe only direct changes to the transaction list.
    // This avoids repeatedly reacting to changes inside individual cards.

    const observer = new MutationObserver(() => {
        decorateTransactions();
    });

    observer.observe(transactionList, {
        childList: true
    });

    // ==========================================
    // 7. INITIAL DISPLAY
    // ==========================================

    decorateTransactions();

    console.log("Spendly Transaction Notes module loaded.");

})();

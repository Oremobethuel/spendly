
// ==========================================
// SPENDLY - TRANSACTION NOTES MODULE
// LOCAL STORAGE + SUPABASE CLOUD SYNC
// ==========================================

(() => {
    "use strict";

    const NOTES_STORAGE_KEY = "spendlyTransactionNotes";
    const TRANSACTIONS_STORAGE_KEY = "spendlyTransactions";
    const LOCAL_BACKUP_PREFIX = "spendlyLocalTransactionNotesBackup_";

    const supabase = window.spendlySupabase;

    const transactionForm = document.getElementById("transaction-form");
    const transactionList = document.getElementById("transaction-list");

    if (!transactionForm || !transactionList) {
        console.error("Spendly Notes: Required elements were not found.");
        return;
    }

    let currentUserId = null;
    let isLoadingCloudNotes = false;
    let noteSyncQueue = Promise.resolve();

    // ==========================================
    // 1. LOCAL STORAGE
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
    // 2. SUPABASE AUTHENTICATION
    // ==========================================

    async function getAuthenticatedUser() {
        if (!supabase) {
            return null;
        }

        const { data, error } = await supabase.auth.getUser();

        if (error) {
            throw error;
        }

        return data.user || null;
    }

    function getBackupKey(userId) {
        return LOCAL_BACKUP_PREFIX + userId;
    }

    function preserveLocalNotes(userId) {
        const backupKey = getBackupKey(userId);

        if (localStorage.getItem(backupKey) === null) {
            localStorage.setItem(
                backupKey,
                JSON.stringify(loadNotes())
            );
        }
    }

    function restoreLocalNotes(userId) {
        if (!userId) {
            return;
        }

        const backupKey = getBackupKey(userId);
        const backup = localStorage.getItem(backupKey);

        if (backup === null) {
            return;
        }

        try {
            const parsed = JSON.parse(backup);

            if (
                parsed &&
                typeof parsed === "object" &&
                !Array.isArray(parsed)
            ) {
                localStorage.setItem(
                    NOTES_STORAGE_KEY,
                    JSON.stringify(parsed)
                );
            }

            localStorage.removeItem(backupKey);

        } catch (error) {
            console.error(
                "Spendly Notes: Could not restore local notes:",
                error
            );
        }
    }

    // ==========================================
    // 3. LOAD NOTES FROM SUPABASE
    // ==========================================

    async function loadCloudNotes(userId) {
        if (!supabase || !userId) {
            return;
        }

        isLoadingCloudNotes = true;

        try {
            const { data, error } = await supabase
                .from("transaction_notes")
                .select("transaction_id, note")
                .eq("user_id", userId);

            if (error) {
                throw error;
            }

            const cloudNotes = {};

            (data || []).forEach(record => {
                if (record.transaction_id && record.note) {
                    cloudNotes[record.transaction_id] = record.note;
                }
            });

            localStorage.setItem(
                NOTES_STORAGE_KEY,
                JSON.stringify(cloudNotes)
            );

            decorateTransactions();

            console.log(
                "Spendly Notes: Loaded " +
                Object.keys(cloudNotes).length +
                " cloud note(s)."
            );

        } catch (error) {
            console.error(
                "Spendly Notes: Could not load cloud notes:",
                error
            );

        } finally {
            isLoadingCloudNotes = false;
        }
    }

    // ==========================================
    // 4. SAVE OR DELETE NOTES IN SUPABASE
    // ==========================================

    async function syncNoteToCloud(transactionId, noteText) {
        if (!supabase || !currentUserId || isLoadingCloudNotes) {
            return;
        }

        try {
            const user = await getAuthenticatedUser();

            if (!user || user.id !== currentUserId) {
                return;
            }

            if (noteText) {
                // Make sure the parent transaction exists in Supabase.
                const transaction = loadTransactions().find(item => {
                    return item.id === transactionId;
                });

                if (!transaction) {
                    console.warn(
                        "Spendly Notes: Transaction not found locally:",
                        transactionId
                    );
                    return;
                }

                if (
                    !window.spendlyTransactionsCloud ||
                    typeof window.spendlyTransactionsCloud.saveTransaction !== "function"
                ) {
                    console.warn(
                        "Spendly Notes: Transaction cloud service is unavailable."
                    );
                    return;
                }

                await window.spendlyTransactionsCloud.saveTransaction(
                    transaction
                );

                const { error } = await supabase
                    .from("transaction_notes")
                    .upsert(
                        {
                            transaction_id: transactionId,
                            user_id: user.id,
                            note: noteText,
                            updated_at: new Date().toISOString()
                        },
                        {
                            onConflict: "transaction_id"
                        }
                    );

                if (error) {
                    throw error;
                }

                console.log(
                    "Spendly Notes: Cloud note saved.",
                    transactionId
                );

            } else {
                const { error } = await supabase
                    .from("transaction_notes")
                    .delete()
                    .eq("transaction_id", transactionId)
                    .eq("user_id", user.id);

                if (error) {
                    throw error;
                }

                console.log(
                    "Spendly Notes: Cloud note deleted.",
                    transactionId
                );
            }

        } catch (error) {
            console.error(
                "Spendly Notes: Cloud synchronisation failed:",
                error
            );
        }
    }

    function queueNoteSync(transactionId, noteText) {
        if (!currentUserId || isLoadingCloudNotes) {
            return;
        }

        noteSyncQueue = noteSyncQueue
            .then(() => {
                return syncNoteToCloud(transactionId, noteText);
            })
            .catch(error => {
                console.error(
                    "Spendly Notes: Note sync queue error:",
                    error
                );
            });
    }

    // ==========================================
    // 5. HANDLE LOGIN AND LOGOUT
    // ==========================================

    async function handleAuthentication(session) {
        const user = session && session.user
            ? session.user
            : null;

        if (!user) {
            if (currentUserId) {
                restoreLocalNotes(currentUserId);
            }

            currentUserId = null;
            decorateTransactions();
            return;
        }

        if (currentUserId && currentUserId !== user.id) {
            restoreLocalNotes(currentUserId);
        }

        currentUserId = user.id;

        try {
            preserveLocalNotes(user.id);
        } catch (error) {
            console.error(
                "Spendly Notes: Could not preserve local notes:",
                error
            );
        }

        await loadCloudNotes(user.id);
    }

    window.addEventListener("spendly:auth-changed", event => {
        const session = event.detail
            ? event.detail.session
            : null;

        handleAuthentication(session);
    });

    async function initializeAuthentication() {
        if (!supabase) {
            console.warn(
                "Spendly Notes: Supabase is unavailable. Notes remain local."
            );
            return;
        }

        try {
            const { data, error } = await supabase.auth.getSession();

            if (error) {
                throw error;
            }

            await handleAuthentication(data.session);

        } catch (error) {
            console.error(
                "Spendly Notes: Authentication initialisation failed:",
                error
            );
        }
    }

    // ==========================================
    // 6. CREATE TRANSACTION NOTES FIELD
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
    // 7. CAPTURE NOTES WHEN ADDING TRANSACTIONS
    // ==========================================

    let previousTransactionIds = new Set();
    let pendingNotes = "";

    transactionForm.addEventListener("submit", function () {
        previousTransactionIds = new Set(
            loadTransactions().map(transaction => transaction.id)
        );

        pendingNotes = notesInput
            ? notesInput.value.trim()
            : "";

    }, true);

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

            if (saveNotes(notes)) {
                queueNoteSync(newTransaction.id, pendingNotes);
            }
        }

        pendingNotes = "";

        decorateTransactions();
    });

    // ==========================================
    // 8. DISPLAY NOTES ON TRANSACTION CARDS
    // ==========================================

    function decorateTransactions() {
        const cards = transactionList.querySelectorAll(".transaction");

        if (!cards.length) {
            return;
        }

        const notes = loadNotes();

        cards.forEach(card => {
            const transactionId = card.dataset.transactionId;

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

            editNoteButton.onclick = function () {
                editTransactionNote(transactionId);
            };
        });
    }

    // ==========================================
    // 9. ADD, EDIT OR DELETE A TRANSACTION NOTE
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
            queueNoteSync(transactionId, cleanedNote);
        }
    }

    // ==========================================
    // 10. WATCH FOR TRANSACTION CARD CHANGES
    // ==========================================

    const observer = new MutationObserver(() => {
        decorateTransactions();
    });

    observer.observe(transactionList, {
        childList: true
    });

    // ==========================================
    // 11. INITIAL DISPLAY
    // ==========================================

    decorateTransactions();
    initializeAuthentication();

    console.log("Spendly Transaction Notes module loaded.");

})();


// ==========================================
// SPENDLY - CLOUD BACKUP AND RESTORE MODULE
// ==========================================

(() => {
    "use strict";

    // --------------------------------------
    // 1. CONFIGURATION
    // --------------------------------------

    const STORAGE_KEYS = {
        transactions: "spendlyTransactions",
        budgets: "spendlyBudgets",
        recurring: "spendlyRecurring",
        savingsGoals: "spendlySavingsGoals",
        accounts: "spendlyAccounts",
        transfers: "spendlyTransfers",
        transactionNotes: "spendlyTransactionNotes"
    };

    const BACKUP_FORMAT = "spendly-backup";
    const BACKUP_VERSION = 1;
    const MAX_FILE_SIZE = 5 * 1024 * 1024;

    const categories = [
        "Food",
        "Transport",
        "Education",
        "Shopping",
        "Entertainment",
        "Bills",
        "Salary",
        "Business",
        "Other"
    ];

    const exportButton = document.getElementById("backup-export-button");
    const fileInput = document.getElementById("backup-file-input");
    const preview = document.getElementById("backup-preview");
    const restoreButton = document.getElementById("backup-restore-button");
    const status = document.getElementById("backup-status");

    let selectedBackup = null;
    let isRestoring = false;

    // --------------------------------------
    // 2. BASIC HELPERS
    // --------------------------------------

    function setStatus(message, type = "") {
        if (!status) return;

        status.textContent = message;
        status.className = `backup-status ${type}`.trim();
    }

    function showPreviewMessage(message) {
        if (preview) {
            preview.textContent = message;
        }
    }

    function setRestoreEnabled(enabled) {
        if (restoreButton) {
            restoreButton.disabled = !enabled || isRestoring;
        }
    }

    function isPlainObject(value) {
        return value !== null &&
            typeof value === "object" &&
            !Array.isArray(value);
    }

    function isValidUUID(value) {
        return typeof value === "string" &&
            /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
    }

    function isValidDate(value) {
        if (
            typeof value !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(value)
        ) {
            return false;
        }

        const [year, month, day] = value.split("-").map(Number);
        const date = new Date(year, month - 1, day);

        return date.getFullYear() === year &&
            date.getMonth() === month - 1 &&
            date.getDate() === day;
    }

    function validAmount(value, allowZero = false) {
        return Number.isFinite(value) &&
            (allowZero ? value >= 0 : value > 0);
    }

    function parseStoredValue(key, fallback) {
        const raw = localStorage.getItem(key);

        if (raw === null) {
            return fallback;
        }

        return JSON.parse(raw);
    }

    // --------------------------------------
    // 3. READ LOCAL DATA
    // --------------------------------------

    function readStoredData() {
        return {
            transactions: parseStoredValue(
                STORAGE_KEYS.transactions,
                []
            ),

            budgets: parseStoredValue(
                STORAGE_KEYS.budgets,
                {}
            ),

            recurring: parseStoredValue(
                STORAGE_KEYS.recurring,
                []
            ),

            savingsGoals: parseStoredValue(
                STORAGE_KEYS.savingsGoals,
                []
            ),

            accounts: parseStoredValue(
                STORAGE_KEYS.accounts,
                []
            ),

            transfers: parseStoredValue(
                STORAGE_KEYS.transfers,
                []
            ),

            transactionNotes: parseStoredValue(
                STORAGE_KEYS.transactionNotes,
                {}
            )
        };
    }

    // --------------------------------------
    // 4. CREATE BACKUP
    // --------------------------------------

    function createBackup() {
        return {
            app: BACKUP_FORMAT,
            version: BACKUP_VERSION,
            exportedAt: new Date().toISOString(),
            data: readStoredData()
        };
    }

    function downloadBackup() {
        try {
            const backup = createBackup();

            const validation = validateBackup(backup);

            if (!validation.valid) {
                console.error("Backup export validation:", validation.errors);

                setStatus(
                    "Backup could not be created because stored data failed validation.",
                    "error"
                );

                return;
            }

            const json = JSON.stringify(backup, null, 2);

            const blob = new Blob([json], {
                type: "application/json;charset=utf-8"
            });

            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = url;

            link.download =
                `spendly-backup-${new Date().toISOString().slice(0, 10)}.json`;

            document.body.appendChild(link);
            link.click();
            link.remove();

            window.setTimeout(() => {
                URL.revokeObjectURL(url);
            }, 1000);

            setStatus(
                "Complete Spendly backup downloaded successfully.",
                "success"
            );

        } catch (error) {
            console.error("Backup export failed:", error);

            setStatus(
                "Could not create the backup. Check browser storage and try again.",
                "error"
            );
        }
    }

    // --------------------------------------
    // 5. VALIDATE BACKUP STRUCTURE
    // --------------------------------------

    function validateBackup(backup) {
        const errors = [];

        if (!isPlainObject(backup)) {
            return {
                valid: false,
                errors: ["The selected file is not a valid JSON object."]
            };
        }

        if (backup.app !== BACKUP_FORMAT) {
            errors.push("This file is not a Spendly backup.");
        }

        if (backup.version !== BACKUP_VERSION) {
            errors.push(
                `Unsupported backup version. Expected version ${BACKUP_VERSION}.`
            );
        }

        if (!isPlainObject(backup.data)) {
            errors.push("The backup is missing its data section.");

            return {
                valid: false,
                errors
            };
        }

        const data = backup.data;

        const requiredArrays = [
            "transactions",
            "recurring",
            "savingsGoals",
            "accounts",
            "transfers"
        ];

        requiredArrays.forEach(key => {
            if (!Array.isArray(data[key])) {
                errors.push(`${key} must be an array.`);
            }
        });

        if (!isPlainObject(data.budgets)) {
            errors.push("Budgets must be an object.");
        }

        if (!isPlainObject(data.transactionNotes)) {
            errors.push("Transaction notes must be an object.");
        }

        if (errors.length) {
            return {
                valid: false,
                errors
            };
        }

        // ----------------------------------
        // 5A. ACCOUNTS
        // ----------------------------------

        const accountIds = new Set();

        data.accounts.forEach((account, index) => {
            const label = `Account ${index + 1}`;

            if (!isPlainObject(account)) {
                errors.push(`${label} is not a valid object.`);
                return;
            }

            if (!isValidUUID(account.id)) {
                errors.push(`${label} has an invalid ID.`);
            } else if (accountIds.has(account.id)) {
                errors.push(`${label} has a duplicate ID.`);
            } else {
                accountIds.add(account.id);
            }

            if (
                typeof account.name !== "string" ||
                !account.name.trim()
            ) {
                errors.push(`${label} has an invalid name.`);
            }

            const allowedTypes = [
                "mobile-money",
                "cash",
                "bank",
                "savings",
                "other"
            ];

            if (!allowedTypes.includes(account.type)) {
                errors.push(`${label} has an invalid account type.`);
            }

            if (!validAmount(account.openingBalance, true)) {
                errors.push(`${label} has an invalid opening balance.`);
            }
        });

        // ----------------------------------
        // 5B. RECURRING RULES
        // ----------------------------------

        const recurringIds = new Set();

        data.recurring.forEach((rule, index) => {
            const label = `Recurring rule ${index + 1}`;

            if (!isPlainObject(rule)) {
                errors.push(`${label} is not a valid object.`);
                return;
            }

            if (!isValidUUID(rule.id)) {
                errors.push(`${label} has an invalid ID.`);
            } else if (recurringIds.has(rule.id)) {
                errors.push(`${label} has a duplicate ID.`);
            } else {
                recurringIds.add(rule.id);
            }

            if (
                typeof rule.description !== "string" ||
                !rule.description.trim()
            ) {
                errors.push(`${label} has an invalid description.`);
            }

            if (!validAmount(rule.amount)) {
                errors.push(`${label} has an invalid amount.`);
            }

            if (!["income", "expense"].includes(rule.type)) {
                errors.push(`${label} has an invalid type.`);
            }

            if (!categories.includes(rule.category)) {
                errors.push(`${label} has an invalid category.`);
            }

            if (!["weekly", "monthly"].includes(rule.frequency)) {
                errors.push(`${label} has an invalid frequency.`);
            }

            if (!isValidDate(rule.nextDueDate)) {
                errors.push(`${label} has an invalid next due date.`);
            }

            if (
                rule.accountId !== undefined &&
                rule.accountId !== null &&
                !isValidUUID(rule.accountId)
            ) {
                errors.push(`${label} has an invalid account reference.`);
            }

            if (
                rule.anchorDay !== undefined &&
                rule.anchorDay !== null &&
                (
                    !Number.isInteger(rule.anchorDay) ||
                    rule.anchorDay < 1 ||
                    rule.anchorDay > 31
                )
            ) {
                errors.push(`${label} has an invalid monthly anchor day.`);
            }
        });

        // ----------------------------------
        // 5C. TRANSACTIONS
        // ----------------------------------

        const transactionIds = new Set();

        data.transactions.forEach((item, index) => {
            const label = `Transaction ${index + 1}`;

            if (!isPlainObject(item)) {
                errors.push(`${label} is not a valid object.`);
                return;
            }

            if (!isValidUUID(item.id)) {
                errors.push(`${label} has an invalid ID.`);
            } else if (transactionIds.has(item.id)) {
                errors.push(`${label} has a duplicate ID.`);
            } else {
                transactionIds.add(item.id);
            }

            if (
                typeof item.description !== "string" ||
                !item.description.trim()
            ) {
                errors.push(`${label} has an invalid description.`);
            }

            if (!validAmount(item.amount)) {
                errors.push(`${label} has an invalid amount.`);
            }

            if (!["income", "expense"].includes(item.type)) {
                errors.push(`${label} has an invalid type.`);
            }

            if (!categories.includes(item.category)) {
                errors.push(`${label} has an invalid category.`);
            }

            if (!isValidDate(item.date)) {
                errors.push(`${label} has an invalid date.`);
            }

            if (
                item.accountId !== undefined &&
                item.accountId !== null &&
                !isValidUUID(item.accountId)
            ) {
                errors.push(`${label} has an invalid account reference.`);
            }

            if (
                item.recurringId !== undefined &&
                item.recurringId !== null &&
                !isValidUUID(item.recurringId)
            ) {
                errors.push(`${label} has an invalid recurring rule reference.`);
            }

            if (
                item.paymentMethod !== undefined &&
                typeof item.paymentMethod !== "string"
            ) {
                errors.push(`${label} has an invalid payment method.`);
            }
        });

        // ----------------------------------
        // 5D. CHECK REFERENCES
        // ----------------------------------

        data.accounts.forEach(account => {
            if (!account || !isValidUUID(account.id)) return;
        });

        data.recurring.forEach(rule => {
            if (!rule || !isValidUUID(rule.id)) return;

            if (
                rule.accountId &&
                !accountIds.has(rule.accountId)
            ) {
                errors.push(
                    `Recurring rule "${rule.description}" refers to an account that is missing from the backup.`
                );
            }
        });

        data.transactions.forEach(item => {
            if (!item || !isValidUUID(item.id)) return;

            if (
                item.accountId &&
                !accountIds.has(item.accountId)
            ) {
                errors.push(
                    `Transaction "${item.description}" refers to an account that is missing from the backup.`
                );
            }

            if (
                item.recurringId &&
                !recurringIds.has(item.recurringId)
            ) {
                errors.push(
                    `Transaction "${item.description}" refers to a recurring rule that is missing from the backup.`
                );
            }
        });

        // ----------------------------------
        // 5E. BUDGETS
        // ----------------------------------

        Object.entries(data.budgets).forEach(([category, amount]) => {
            if (
                !categories.includes(category) ||
                category === "Salary"
            ) {
                errors.push(
                    `Budget category "${category}" is not supported.`
                );
            }

            if (!validAmount(amount)) {
                errors.push(
                    `Budget for "${category}" has an invalid amount.`
                );
            }
        });

        // ----------------------------------
        // 5F. SAVINGS GOALS
        // ----------------------------------

        const savingsGoalIds = new Set();

        data.savingsGoals.forEach((goal, index) => {
            const label = `Savings goal ${index + 1}`;

            if (!isPlainObject(goal)) {
                errors.push(`${label} is not a valid object.`);
                return;
            }

            if (!isValidUUID(goal.id)) {
                errors.push(`${label} has an invalid ID.`);
            } else if (savingsGoalIds.has(goal.id)) {
                errors.push(`${label} has a duplicate ID.`);
            } else {
                savingsGoalIds.add(goal.id);
            }

            if (
                typeof goal.name !== "string" ||
                !goal.name.trim()
            ) {
                errors.push(`${label} has an invalid name.`);
            }

            if (!validAmount(goal.target)) {
                errors.push(`${label} has an invalid target.`);
            }

            if (!validAmount(goal.saved, true)) {
                errors.push(`${label} has an invalid saved amount.`);
            }

            if (!isValidDate(goal.targetDate)) {
                errors.push(`${label} has an invalid target date.`);
            }
        });

        // ----------------------------------
        // 5G. TRANSFERS
        // ----------------------------------

        const transferIds = new Set();

        data.transfers.forEach((transfer, index) => {
            const label = `Transfer ${index + 1}`;

            if (!isPlainObject(transfer)) {
                errors.push(`${label} is not a valid object.`);
                return;
            }

            if (!isValidUUID(transfer.id)) {
                errors.push(`${label} has an invalid ID.`);
            } else if (transferIds.has(transfer.id)) {
                errors.push(`${label} has a duplicate ID.`);
            } else {
                transferIds.add(transfer.id);
            }

            if (!isValidUUID(transfer.fromAccountId)) {
                errors.push(`${label} has an invalid source account.`);
            } else if (!accountIds.has(transfer.fromAccountId)) {
                errors.push(`${label} refers to a missing source account.`);
            }

            if (!isValidUUID(transfer.toAccountId)) {
                errors.push(`${label} has an invalid destination account.`);
            } else if (!accountIds.has(transfer.toAccountId)) {
                errors.push(`${label} refers to a missing destination account.`);
            }

            if (transfer.fromAccountId === transfer.toAccountId) {
                errors.push(`${label} cannot transfer to the same account.`);
            }

            if (!validAmount(transfer.amount)) {
                errors.push(`${label} has an invalid amount.`);
            }

            if (!isValidDate(transfer.date)) {
                errors.push(`${label} has an invalid date.`);
            }
        });

        // ----------------------------------
        // 5H. TRANSACTION NOTES
        // ----------------------------------

        Object.entries(data.transactionNotes).forEach(([id, note]) => {
            if (!isValidUUID(id)) {
                errors.push(`Transaction note has an invalid transaction ID.`);
            }

            if (!transactionIds.has(id)) {
                errors.push(
                    `A transaction note refers to a transaction missing from the backup.`
                );
            }

            if (typeof note !== "string") {
                errors.push(`A transaction note must contain text.`);
            }
        });

        return {
            valid: errors.length === 0,
            errors
        };
    }

    // --------------------------------------
    // 6. DISPLAY BACKUP PREVIEW
    // --------------------------------------

    function showPreview(backup) {
        const validation = validateBackup(backup);

        if (!validation.valid) {
            selectedBackup = null;
            setRestoreEnabled(false);

            showPreviewMessage(
                "Backup rejected: " +
                validation.errors.slice(0, 5).join(" ") +
                (
                    validation.errors.length > 5
                        ? ` And ${validation.errors.length - 5} more issue(s).`
                        : ""
                )
            );

            setStatus(
                "The selected file failed validation. No data has been changed.",
                "error"
            );

            return;
        }

        selectedBackup = backup;

        const data = backup.data;

        const exportedDate =
            backup.exportedAt &&
            !Number.isNaN(Date.parse(backup.exportedAt))
                ? new Date(backup.exportedAt).toLocaleString()
                : "Unknown date";

        showPreviewMessage(
            `Valid Spendly backup • Exported: ${exportedDate}\n\n` +
            `${data.transactions.length} transactions\n` +
            `${Object.keys(data.budgets).length} budgets\n` +
            `${data.recurring.length} recurring rules\n` +
            `${data.savingsGoals.length} savings goals\n` +
            `${data.accounts.length} accounts\n` +
            `${data.transfers.length} transfers\n` +
            `${Object.keys(data.transactionNotes).length} transaction notes`
        );

        setRestoreEnabled(true);

        setStatus(
            "Backup validated. Review all seven data groups before restoring.",
            "success"
        );
    }

    // --------------------------------------
    // 7. READ SELECTED BACKUP FILE
    // --------------------------------------

    async function handleFileSelection() {
        selectedBackup = null;
        setRestoreEnabled(false);

        const file = fileInput?.files?.[0];

        if (!file) {
            showPreviewMessage("No backup file selected.");
            setStatus("");
            return;
        }

        if (file.size > MAX_FILE_SIZE) {
            showPreviewMessage(
                "File is too large. Spendly backup files must be 5 MB or smaller."
            );

            setStatus("Backup file rejected.", "error");

            fileInput.value = "";
            return;
        }

        try {
            const fileText = await file.text();
            const backup = JSON.parse(fileText);

            showPreview(backup);

        } catch (error) {
            console.error("Could not read backup:", error);

            showPreviewMessage(
                "Could not read this file. Choose a valid Spendly JSON backup."
            );

            setStatus(
                "Invalid JSON file. No data has been changed.",
                "error"
            );
        }
    }

    // --------------------------------------
    // 8. GET AUTHENTICATED SUPABASE USER
    // --------------------------------------

    async function getAuthenticatedSession() {
        const supabase = window.spendlySupabase;

        if (!supabase || !supabase.auth) {
            throw new Error(
                "Spendly cloud services are not available. Check your connection and reload the app."
            );
        }

        const { data, error } = await supabase.auth.getSession();

        if (error) {
            throw error;
        }

        if (!data?.session?.user?.id) {
            throw new Error(
                "Please sign in to Spendly before restoring a cloud backup."
            );
        }

        return data.session;
    }

    // --------------------------------------
    // 9. WRITE RESTORED DATA TO LOCAL STORAGE
    // --------------------------------------

    function updateLocalStorage(data) {
        const values = {
            transactions: data.transactions,
            budgets: data.budgets,
            recurring: data.recurring,
            savingsGoals: data.savingsGoals,
            accounts: data.accounts,
            transfers: data.transfers,
            transactionNotes: data.transactionNotes
        };

        Object.entries(values).forEach(([name, value]) => {
            localStorage.setItem(
                STORAGE_KEYS[name],
                JSON.stringify(value)
            );
        });
    }

    // --------------------------------------
    // 10. CLOUD RESTORE
    // --------------------------------------

    async function restoreBackup() {
        if (!selectedBackup || isRestoring) {
            return;
        }

        const validation = validateBackup(selectedBackup);

        if (!validation.valid) {
            setStatus(
                "The selected backup is no longer valid. Select it again.",
                "error"
            );

            setRestoreEnabled(false);
            return;
        }

        let session;

        try {
            session = await getAuthenticatedSession();

        } catch (error) {
            console.error("Authentication check failed:", error);

            setStatus(
                error.message ||
                "Could not verify your Spendly account.",
                "error"
            );

            return;
        }

        const data = selectedBackup.data;

        const summary =
            `Transactions: ${data.transactions.length}\n` +
            `Budgets: ${Object.keys(data.budgets).length}\n` +
            `Recurring rules: ${data.recurring.length}\n` +
            `Savings goals: ${data.savingsGoals.length}\n` +
            `Accounts: ${data.accounts.length}\n` +
            `Transfers: ${data.transfers.length}\n` +
            `Transaction notes: ${Object.keys(data.transactionNotes).length}`;

        const confirmed = window.confirm(
            "IMPORTANT: RESTORE SPENDLY CLOUD DATA\n\n" +
            "This will REPLACE all seven data groups belonging to your signed-in account.\n\n" +
            summary +
            "\n\nThe change will sync to your other signed-in devices.\n\n" +
            "A recovery snapshot of your current cloud data will be saved before replacement.\n\n" +
            "Only continue if you are certain this is the backup you want to restore."
        );

        if (!confirmed) {
            return;
        }

        const finalConfirmation = window.confirm(
            "FINAL CONFIRMATION\n\n" +
            "You are about to replace your current Spendly cloud data.\n\n" +
            "Are you absolutely sure you want to continue?"
        );

        if (!finalConfirmation) {
            return;
        }

        isRestoring = true;
        setRestoreEnabled(false);

        if (restoreButton) {
            restoreButton.textContent = "Restoring...";
        }

        setStatus(
            "Restoring your Spendly cloud data. Please do not close this page...",
            "loading"
        );

        try {
            const supabase = window.spendlySupabase;

            // Verify that the same account is still active.
            const currentSession = await getAuthenticatedSession();

            if (currentSession.user.id !== session.user.id) {
                throw new Error(
                    "Your signed-in account changed. Please select the backup again."
                );
            }

            // This is the ONLY operation that replaces cloud data.
            // The database function handles the transaction atomically.
            const { data: result, error } = await supabase.rpc(
                "restore_spendly_backup",
                {
                    p_backup: selectedBackup
                }
            );

            if (error) {
                throw error;
            }

            if (!result || result.success !== true) {
                throw new Error(
                    "Supabase did not confirm that the backup was restored."
                );
            }

            // Cloud restoration has succeeded.
            // Update the browser cache to match the restored backup.
            try {
                updateLocalStorage(data);
            } catch (storageError) {
                console.error(
                    "Cloud restore succeeded, but local cache update failed:",
                    storageError
                );

                setStatus(
                    "Cloud restore succeeded. Spendly will reload and refresh its local data from the cloud.",
                    "success"
                );

                window.location.reload();
                return;
            }

            setStatus(
                "Cloud backup restored successfully. Reloading Spendly...",
                "success"
            );

            window.location.reload();

        } catch (error) {
            console.error("Cloud backup restore failed:", error);

            setStatus(
                error.message ||
                "Cloud restore failed. Your existing cloud data was not replaced if the database transaction rolled back.",
                "error"
            );

        } finally {
            isRestoring = false;

            if (restoreButton) {
                restoreButton.textContent = "Restore Backup";
            }

            if (selectedBackup) {
                setRestoreEnabled(true);
            }
        }
    }

    // --------------------------------------
    // 11. EVENT LISTENERS
    // --------------------------------------

    if (exportButton) {
        exportButton.addEventListener("click", downloadBackup);
    }

    if (fileInput) {
        fileInput.addEventListener("change", handleFileSelection);
    }

    if (restoreButton) {
        restoreButton.addEventListener("click", restoreBackup);
        restoreButton.disabled = true;
    }

    console.log("Spendly Cloud Backup Module loaded successfully.");

})();

// ==========================================
// SPENDLY - DATA BACKUP AND RESTORE MODULE
// ==========================================

(() => {
    "use strict";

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

    const categories = [
        "Food", "Transport", "Education", "Shopping",
        "Entertainment", "Bills", "Salary", "Business", "Other"
    ];

    const paymentMethods = [
        "M-Pesa",
        "Cash",
        "Bank",
        "Card",
        "Other",
        "Not specified"
    ];

    const accountTypes = [
        "mobile-money",
        "cash",
        "bank",
        "savings",
        "other"
    ];

    const exportButton = document.getElementById("backup-export-button");
    const fileInput = document.getElementById("backup-file-input");
    const preview = document.getElementById("backup-preview");
    const restoreButton = document.getElementById("backup-restore-button");
    const status = document.getElementById("backup-status");

    let selectedBackup = null;

    function setStatus(message, type = "") {
        status.textContent = message;
        status.className = `backup-status ${type}`.trim();
    }

    // ==========================================
    // READ STORED DATA
    // ==========================================

    function readStoredData() {
        return {
            transactions: JSON.parse(
                localStorage.getItem(STORAGE_KEYS.transactions) || "[]"
            ),

            budgets: JSON.parse(
                localStorage.getItem(STORAGE_KEYS.budgets) || "{}"
            ),

            recurring: JSON.parse(
                localStorage.getItem(STORAGE_KEYS.recurring) || "[]"
            ),

            savingsGoals: JSON.parse(
                localStorage.getItem(STORAGE_KEYS.savingsGoals) || "[]"
            ),

            accounts: JSON.parse(
                localStorage.getItem(STORAGE_KEYS.accounts) || "[]"
            ),

            transfers: JSON.parse(
                localStorage.getItem(STORAGE_KEYS.transfers) || "[]"
            ),

            transactionNotes: JSON.parse(
                localStorage.getItem(STORAGE_KEYS.transactionNotes) || "{}"
            )
        };
    }

    // ==========================================
    // CREATE BACKUP
    // ==========================================

    function createBackup() {
        const data = readStoredData();

        return {
            app: BACKUP_FORMAT,
            version: BACKUP_VERSION,
            exportedAt: new Date().toISOString(),
            data
        };
    }

    // ==========================================
    // DOWNLOAD BACKUP
    // ==========================================

    function downloadBackup() {
        try {
            const backup = createBackup();
            const json = JSON.stringify(backup, null, 2);

            const blob = new Blob([json], {
                type: "application/json;charset=utf-8"
            });

            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = url;
            link.download = `spendly-backup-${new Date().toISOString().slice(0, 10)}.json`;

            document.body.appendChild(link);
            link.click();
            link.remove();

            window.setTimeout(() => URL.revokeObjectURL(url), 1000);

            setStatus("Backup downloaded successfully.", "success");

        } catch (error) {
            console.error("Backup export failed:", error);

            setStatus(
                "Could not create the backup. Check browser storage and try again.",
                "error"
            );
        }
    }

    // ==========================================
    // DATE VALIDATION
    // ==========================================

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

    // ==========================================
    // VALIDATE BACKUP
    // ==========================================

    function validateBackup(backup) {
        const errors = [];

        if (!backup || typeof backup !== "object" || Array.isArray(backup)) {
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

        if (
            !backup.data ||
            typeof backup.data !== "object" ||
            Array.isArray(backup.data)
        ) {
            errors.push("The backup is missing its data section.");
            return { valid: false, errors };
        }

        const {
            transactions,
            budgets,
            recurring
        } = backup.data;

        // Older backups may not contain these fields.
        const savingsGoals = backup.data.savingsGoals === undefined
            ? []
            : backup.data.savingsGoals;

        const accounts = backup.data.accounts === undefined
            ? []
            : backup.data.accounts;

        const transfers = backup.data.transfers === undefined
            ? []
            : backup.data.transfers;

        const transactionNotes = backup.data.transactionNotes === undefined
            ? {}
            : backup.data.transactionNotes;

        if (!Array.isArray(transactions)) {
            errors.push("Transactions must be an array.");
        }

        if (!budgets || typeof budgets !== "object" || Array.isArray(budgets)) {
            errors.push("Budgets must be an object.");
        }

        if (!Array.isArray(recurring)) {
            errors.push("Recurring rules must be an array.");
        }

        if (!Array.isArray(savingsGoals)) {
            errors.push("Savings goals must be an array.");
        }

        if (!Array.isArray(accounts)) {
            errors.push("Accounts must be an array.");
        }

        if (!Array.isArray(transfers)) {
            errors.push("Transfers must be an array.");
        }

        if (
            !transactionNotes ||
            typeof transactionNotes !== "object" ||
            Array.isArray(transactionNotes)
        ) {
            errors.push("Transaction notes must be an object.");
        }

        if (errors.length) {
            return { valid: false, errors };
        }

        // ==========================================
        // VALIDATE TRANSACTIONS
        // ==========================================

        const transactionIds = new Set();

        transactions.forEach((item, index) => {
            const label = `Transaction ${index + 1}`;

            if (!item || typeof item !== "object" || Array.isArray(item)) {
                errors.push(`${label} is not a valid object.`);
                return;
            }

            if (typeof item.id !== "string" || !item.id.trim()) {
                errors.push(`${label} is missing a valid ID.`);
            } else if (transactionIds.has(item.id)) {
                errors.push(`${label} has a duplicate ID.`);
            } else {
                transactionIds.add(item.id);
            }

            if (typeof item.description !== "string" || !item.description.trim()) {
                errors.push(`${label} has an invalid description.`);
            }

            if (!Number.isFinite(item.amount) || item.amount <= 0) {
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
                item.paymentMethod !== undefined &&
                !paymentMethods.includes(item.paymentMethod)
            ) {
                errors.push(`${label} has an invalid payment method.`);
            }

            if (
                item.recurringId !== undefined &&
                (typeof item.recurringId !== "string" || !item.recurringId.trim())
            ) {
                errors.push(`${label} has an invalid recurring rule reference.`);
            }

            if (
                item.accountId !== undefined &&
                (typeof item.accountId !== "string" || !item.accountId.trim())
            ) {
                errors.push(`${label} has an invalid account reference.`);
            }
        });

        // ==========================================
        // VALIDATE TRANSACTION NOTES
        // ==========================================

        Object.entries(transactionNotes).forEach(([transactionId, note]) => {
            if (!transactionId.trim()) {
                errors.push("A transaction note has an invalid transaction ID.");
            }

            if (typeof note !== "string") {
                errors.push(
                    `The note for transaction "${transactionId}" must be text.`
                );
            } else if (note.length > 1000) {
                errors.push(
                    `The note for transaction "${transactionId}" exceeds 1,000 characters.`
                );
            }
        });

        // ==========================================
        // VALIDATE BUDGETS
        // ==========================================

        Object.entries(budgets).forEach(([category, amount]) => {
            if (!categories.includes(category) || category === "Salary") {
                errors.push(`Budget category "${category}" is not supported.`);
            }

            if (!Number.isFinite(amount) || amount <= 0) {
                errors.push(`Budget for "${category}" has an invalid amount.`);
            }
        });

        // ==========================================
        // VALIDATE RECURRING RULES
        // ==========================================

        const recurringIds = new Set();

        recurring.forEach((rule, index) => {
            const label = `Recurring rule ${index + 1}`;

            if (!rule || typeof rule !== "object" || Array.isArray(rule)) {
                errors.push(`${label} is not a valid object.`);
                return;
            }

            if (typeof rule.id !== "string" || !rule.id.trim()) {
                errors.push(`${label} is missing a valid ID.`);
            } else if (recurringIds.has(rule.id)) {
                errors.push(`${label} has a duplicate ID.`);
            } else {
                recurringIds.add(rule.id);
            }

            if (typeof rule.description !== "string" || !rule.description.trim()) {
                errors.push(`${label} has an invalid description.`);
            }

            if (!Number.isFinite(rule.amount) || rule.amount <= 0) {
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
                rule.anchorDay !== undefined &&
                (
                    !Number.isInteger(rule.anchorDay) ||
                    rule.anchorDay < 1 ||
                    rule.anchorDay > 31
                )
            ) {
                errors.push(`${label} has an invalid monthly anchor day.`);
            }
        });

        // ==========================================
        // VALIDATE SAVINGS GOALS
        // ==========================================

        const savingsGoalIds = new Set();

        savingsGoals.forEach((goal, index) => {
            const label = `Savings goal ${index + 1}`;

            if (!goal || typeof goal !== "object" || Array.isArray(goal)) {
                errors.push(`${label} is not a valid object.`);
                return;
            }

            if (typeof goal.id !== "string" || !goal.id.trim()) {
                errors.push(`${label} is missing a valid ID.`);
            } else if (savingsGoalIds.has(goal.id)) {
                errors.push(`${label} has a duplicate ID.`);
            } else {
                savingsGoalIds.add(goal.id);
            }

            if (typeof goal.name !== "string" || !goal.name.trim()) {
                errors.push(`${label} has an invalid name.`);
            }

            if (!Number.isFinite(goal.target) || goal.target <= 0) {
                errors.push(`${label} has an invalid target amount.`);
            }

            if (
                !Number.isFinite(goal.saved) ||
                goal.saved < 0 ||
                (Number.isFinite(goal.target) && goal.saved > goal.target)
            ) {
                errors.push(`${label} has an invalid saved amount.`);
            }

            if (!isValidDate(goal.targetDate)) {
                errors.push(`${label} has an invalid target date.`);
            }

            if (
                typeof goal.createdAt !== "string" ||
                Number.isNaN(Date.parse(goal.createdAt))
            ) {
                errors.push(`${label} has an invalid creation date.`);
            }
        });

        // ==========================================
        // VALIDATE ACCOUNTS AND WALLETS
        // ==========================================

        const accountIds = new Set();

        accounts.forEach((account, index) => {
            const label = `Account ${index + 1}`;

            if (!account || typeof account !== "object" || Array.isArray(account)) {
                errors.push(`${label} is not a valid object.`);
                return;
            }

            if (typeof account.id !== "string" || !account.id.trim()) {
                errors.push(`${label} is missing a valid ID.`);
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

            if (!accountTypes.includes(account.type)) {
                errors.push(`${label} has an invalid account type.`);
            }

            if (
                !Number.isFinite(account.openingBalance) ||
                account.openingBalance < 0
            ) {
                errors.push(`${label} has an invalid opening balance.`);
            }

            if (
                account.createdAt !== undefined &&
                (
                    typeof account.createdAt !== "string" ||
                    Number.isNaN(Date.parse(account.createdAt))
                )
            ) {
                errors.push(`${label} has an invalid creation date.`);
            }
        });

        // ==========================================
        // VALIDATE TRANSACTION ACCOUNT REFERENCES
        // ==========================================

        transactions.forEach((item, index) => {
            if (
                item &&
                typeof item.accountId === "string" &&
                !accountIds.has(item.accountId)
            ) {
                errors.push(
                    `Transaction ${index + 1} refers to an account that does not exist in this backup.`
                );
            }
        });

        // ==========================================
        // VALIDATE TRANSFERS
        // ==========================================

        const transferIds = new Set();

        transfers.forEach((transfer, index) => {
            const label = `Transfer ${index + 1}`;

            if (
                !transfer ||
                typeof transfer !== "object" ||
                Array.isArray(transfer)
            ) {
                errors.push(`${label} is not a valid object.`);
                return;
            }

            if (typeof transfer.id !== "string" || !transfer.id.trim()) {
                errors.push(`${label} is missing a valid ID.`);
            } else if (transferIds.has(transfer.id)) {
                errors.push(`${label} has a duplicate ID.`);
            } else {
                transferIds.add(transfer.id);
            }

            if (
                typeof transfer.fromAccountId !== "string" ||
                !transfer.fromAccountId.trim()
            ) {
                errors.push(`${label} has an invalid source account.`);
            } else if (!accountIds.has(transfer.fromAccountId)) {
                errors.push(`${label} refers to a source account that does not exist.`);
            }

            if (
                typeof transfer.toAccountId !== "string" ||
                !transfer.toAccountId.trim()
            ) {
                errors.push(`${label} has an invalid destination account.`);
            } else if (!accountIds.has(transfer.toAccountId)) {
                errors.push(`${label} refers to a destination account that does not exist.`);
            }

            if (
                typeof transfer.fromAccountId === "string" &&
                typeof transfer.toAccountId === "string" &&
                transfer.fromAccountId === transfer.toAccountId
            ) {
                errors.push(`${label} cannot transfer to the same account.`);
            }

            if (
                !Number.isFinite(transfer.amount) ||
                transfer.amount <= 0
            ) {
                errors.push(`${label} has an invalid amount.`);
            }

            if (!isValidDate(transfer.date)) {
                errors.push(`${label} has an invalid date.`);
            }

            if (
                transfer.description !== undefined &&
                typeof transfer.description !== "string"
            ) {
                errors.push(`${label} has an invalid description.`);
            }

            if (
                transfer.createdAt !== undefined &&
                (
                    typeof transfer.createdAt !== "string" ||
                    Number.isNaN(Date.parse(transfer.createdAt))
                )
            ) {
                errors.push(`${label} has an invalid creation date.`);
            }
        });

        return {
            valid: errors.length === 0,
            errors
        };
    }

    // ==========================================
    // SHOW BACKUP PREVIEW
    // ==========================================

    function showPreview(backup) {
        const validation = validateBackup(backup);

        if (!validation.valid) {
            selectedBackup = null;
            restoreButton.disabled = true;

            preview.textContent =
                `Backup rejected: ${validation.errors.slice(0, 4).join(" ")}` +
                (validation.errors.length > 4
                    ? ` And ${validation.errors.length - 4} more issue(s).`
                    : "");

            setStatus(
                "The selected file failed validation. Your current data has not been changed.",
                "error"
            );

            return;
        }

        selectedBackup = backup;

        const transactionCount = backup.data.transactions.length;
        const budgetCount = Object.keys(backup.data.budgets).length;
        const recurringCount = backup.data.recurring.length;

        const savingsGoalCount = backup.data.savingsGoals
            ? backup.data.savingsGoals.length
            : 0;

        const accountCount = backup.data.accounts
            ? backup.data.accounts.length
            : 0;

        const transferCount = backup.data.transfers
            ? backup.data.transfers.length
            : 0;

        const transactionNoteCount = backup.data.transactionNotes
            ? Object.keys(backup.data.transactionNotes).length
            : 0;

        const exportedDate = backup.exportedAt &&
            !Number.isNaN(Date.parse(backup.exportedAt))
            ? new Date(backup.exportedAt).toLocaleString()
            : "Unknown date";

        preview.textContent =
            `Valid Spendly backup • Exported: ${exportedDate} • ` +
            `${transactionCount} transactions • ${budgetCount} budgets • ` +
            `${recurringCount} recurring rules • ${savingsGoalCount} savings goals • ` +
            `${accountCount} accounts • ${transferCount} transfers • ` +
            `${transactionNoteCount} transaction notes`;

        restoreButton.disabled = false;

        setStatus(
            "Backup validated. Review the preview before restoring.",
            "success"
        );
    }

    // ==========================================
    // HANDLE FILE SELECTION
    // ==========================================

    async function handleFileSelection() {
        selectedBackup = null;
        restoreButton.disabled = true;

        const file = fileInput.files && fileInput.files[0];

        if (!file) {
            preview.textContent = "No backup file selected.";
            setStatus("");
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            preview.textContent =
                "File is too large. Spendly backup files must be 5 MB or smaller.";

            setStatus("Backup file rejected.", "error");
            fileInput.value = "";
            return;
        }

        try {
            const text = await file.text();
            const backup = JSON.parse(text);

            showPreview(backup);

        } catch (error) {
            console.error("Could not read backup:", error);

            preview.textContent =
                "Could not read this file. Choose a valid Spendly JSON backup.";

            setStatus(
                "Invalid JSON file. Your current data has not been changed.",
                "error"
            );
        }
    }

    // ==========================================
    // RESTORE BACKUP
    // ==========================================

    function restoreBackup() {
        if (!selectedBackup) return;

        const transactions = selectedBackup.data.transactions;
        const budgets = selectedBackup.data.budgets;
        const recurring = selectedBackup.data.recurring;

        // Older backups may not contain these fields.
        const savingsGoals = selectedBackup.data.savingsGoals || [];
        const accounts = selectedBackup.data.accounts || [];
        const transfers = selectedBackup.data.transfers || [];
        const transactionNotes = selectedBackup.data.transactionNotes || {};

        const confirmed = window.confirm(
            "Restore this Spendly backup?\n\n" +
            `Transactions: ${transactions.length}\n` +
            `Budgets: ${Object.keys(budgets).length}\n` +
            `Recurring rules: ${recurring.length}\n` +
            `Savings goals: ${savingsGoals.length}\n` +
            `Accounts: ${accounts.length}\n` +
            `Transfers: ${transfers.length}\n` +
            `Transaction notes: ${Object.keys(transactionNotes).length}\n\n` +
            "This will REPLACE the data currently saved in this browser. " +
            "This cannot be undone unless you have another backup."
        );

        if (!confirmed) return;

        // Keep current values so a storage failure can be rolled back.
        const previousValues = {};

        try {
            Object.values(STORAGE_KEYS).forEach(key => {
                previousValues[key] = localStorage.getItem(key);
            });

            localStorage.setItem(
                STORAGE_KEYS.transactions,
                JSON.stringify(transactions)
            );

            localStorage.setItem(
                STORAGE_KEYS.budgets,
                JSON.stringify(budgets)
            );

            localStorage.setItem(
                STORAGE_KEYS.recurring,
                JSON.stringify(recurring)
            );

            localStorage.setItem(
                STORAGE_KEYS.savingsGoals,
                JSON.stringify(savingsGoals)
            );

            localStorage.setItem(
                STORAGE_KEYS.accounts,
                JSON.stringify(accounts)
            );

            localStorage.setItem(
                STORAGE_KEYS.transfers,
                JSON.stringify(transfers)
            );

            localStorage.setItem(
                STORAGE_KEYS.transactionNotes,
                JSON.stringify(transactionNotes)
            );

            setStatus(
                "Backup restored. Spendly will reload your dashboard.",
                "success"
            );

            window.location.reload();

        } catch (error) {
            console.error("Backup restore failed:", error);

            // Best-effort rollback if one of the writes failed.
            Object.entries(previousValues).forEach(([key, value]) => {
                try {
                    if (value === null) {
                        localStorage.removeItem(key);
                    } else {
                        localStorage.setItem(key, value);
                    }

                } catch (rollbackError) {
                    console.error("Could not roll back storage:", rollbackError);
                }
            });

            setStatus(
                "Restore failed. Spendly tried to preserve your previous data. Check available browser storage.",
                "error"
            );
        }
    }

    // ==========================================
    // EVENT LISTENERS
    // ==========================================

    exportButton.addEventListener("click", downloadBackup);
    fileInput.addEventListener("change", handleFileSelection);
    restoreButton.addEventListener("click", restoreBackup);

})();
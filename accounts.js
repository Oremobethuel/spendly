
// ==========================================
// SPENDLY - ACCOUNT MANAGEMENT AND TRANSFERS
// LOCAL STORAGE + SUPABASE CLOUD SYNC
// ==========================================

(() => {
    "use strict";

    const STORAGE_KEY = "spendlyAccounts";
    const TRANSACTIONS_KEY = "spendlyTransactions";
    const TRANSFERS_KEY = "spendlyTransfers";

    const ACCOUNT_BACKUP_PREFIX = "spendlyLocalAccountsBackup_";
    const TRANSFER_BACKUP_PREFIX = "spendlyLocalTransfersBackup_";

    const supabase = window.spendlySupabase;

    const accountTypes = {
        "mobile-money": "Mobile Money",
        cash: "Cash",
        bank: "Bank",
        savings: "Savings",
        other: "Other"
    };

    // ------------------------------------------
    // ACCOUNT ELEMENTS
    // ------------------------------------------

    const accountForm = document.getElementById("account-form");
    const accountNameInput = document.getElementById("account-name");
    const accountTypeInput = document.getElementById("account-type");
    const openingBalanceInput = document.getElementById("account-opening-balance");
    const accountSubmitButton = document.getElementById("account-submit-button");
    const accountsList = document.getElementById("accounts-list");
    const totalBalanceElement = document.getElementById("accounts-total-balance");

    // ------------------------------------------
    // TRANSFER ELEMENTS
    // ------------------------------------------

    const transferForm = document.getElementById("transfer-form");
    const transferFromInput = document.getElementById("transfer-from");
    const transferToInput = document.getElementById("transfer-to");
    const transferAmountInput = document.getElementById("transfer-amount");
    const transferDateInput = document.getElementById("transfer-date");
    const transferDescriptionInput = document.getElementById("transfer-description");
    const transferStatusElement = document.getElementById("transfer-status");
    const transfersList = document.getElementById("transfers-list");

    if (
        !accountForm ||
        !accountNameInput ||
        !accountTypeInput ||
        !openingBalanceInput ||
        !accountsList ||
        !totalBalanceElement ||
        !transferForm ||
        !transferFromInput ||
        !transferToInput ||
        !transferAmountInput ||
        !transferDateInput ||
        !transfersList
    ) {
        console.error("Spendly: Required account or transfer elements could not be found.");
        return;
    }

    let accounts = [];
    let transfers = [];

    let editingAccountId = null;

    let accountStorageAvailable = true;
    let transferStorageAvailable = true;

    let currentUserId = null;
    let loadedUserId = null;
    let isApplyingCloudData = false;
    let cloudSyncQueue = Promise.resolve();

    // ------------------------------------------
    // GENERAL HELPERS
    // ------------------------------------------

    function createId() {
        if (
            window.crypto &&
            typeof window.crypto.randomUUID === "function"
        ) {
            return window.crypto.randomUUID();
        }

        throw new Error(
            "Secure ID generation is unavailable. Please use a modern browser."
        );
    }

    function formatMoney(amount) {
        return Number(amount).toLocaleString("en-KE", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    function getTodayDate() {
        const today = new Date();
        const year = today.getFullYear();
        const month = String(today.getMonth() + 1).padStart(2, "0");
        const day = String(today.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    function showAccountStatus(message, type = "success") {
        let statusElement = document.getElementById("account-status");

        if (!statusElement) {
            statusElement = document.createElement("p");
            statusElement.id = "account-status";
            statusElement.setAttribute("role", "status");
            accountForm.appendChild(statusElement);
        }

        statusElement.textContent = message;
        statusElement.style.color =
            type === "error" ? "#ef4444" : "#16a34a";
    }

    function showTransferStatus(message, type = "success") {
        if (!transferStatusElement) {
            return;
        }

        transferStatusElement.textContent = message;
        transferStatusElement.style.color =
            type === "error" ? "#ef4444" : "#16a34a";
    }

    // ------------------------------------------
    // LOCAL ACCOUNT STORAGE
    // ------------------------------------------

    function loadAccounts() {
        try {
            const savedAccounts = localStorage.getItem(STORAGE_KEY);

            if (!savedAccounts) {
                accounts = [];
                return;
            }

            const parsedAccounts = JSON.parse(savedAccounts);

            if (!Array.isArray(parsedAccounts)) {
                throw new Error("Invalid account data.");
            }

            accounts = parsedAccounts.filter(account =>
                account &&
                typeof account.id === "string" &&
                typeof account.name === "string" &&
                typeof account.type === "string" &&
                typeof account.openingBalance === "number" &&
                Number.isFinite(account.openingBalance) &&
                account.openingBalance >= 0
            );

        } catch (error) {
            accountStorageAvailable = false;
            accounts = [];

            showAccountStatus(
                "Account data could not be loaded. Existing stored data has not been overwritten.",
                "error"
            );

            console.error("Spendly account loading error:", error);
        }
    }

    function saveAccounts() {
        if (!accountStorageAvailable) {
            showAccountStatus(
                "Accounts were not saved because existing account data could not be read.",
                "error"
            );

            return false;
        }

        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
            return true;

        } catch (error) {
            showAccountStatus(
                "Unable to save accounts. Check your browser storage.",
                "error"
            );

            console.error("Spendly account saving error:", error);
            return false;
        }
    }

    // ------------------------------------------
    // TRANSACTION STORAGE
    // ------------------------------------------

    function loadTransactions() {
        try {
            const savedTransactions = localStorage.getItem(TRANSACTIONS_KEY);

            if (!savedTransactions) {
                return [];
            }

            const parsedTransactions = JSON.parse(savedTransactions);

            return Array.isArray(parsedTransactions)
                ? parsedTransactions
                : [];

        } catch (error) {
            console.error("Spendly transaction loading error:", error);
            return [];
        }
    }

    // ------------------------------------------
    // LOCAL TRANSFER STORAGE
    // ------------------------------------------

    function loadTransfers() {
        try {
            const savedTransfers = localStorage.getItem(TRANSFERS_KEY);

            if (!savedTransfers) {
                transfers = [];
                return;
            }

            const parsedTransfers = JSON.parse(savedTransfers);

            if (!Array.isArray(parsedTransfers)) {
                throw new Error("Invalid transfer data.");
            }

            transfers = parsedTransfers.filter(transfer =>
                transfer &&
                typeof transfer.id === "string" &&
                typeof transfer.fromAccountId === "string" &&
                typeof transfer.toAccountId === "string" &&
                transfer.fromAccountId !== transfer.toAccountId &&
                typeof transfer.amount === "number" &&
                Number.isFinite(transfer.amount) &&
                transfer.amount > 0 &&
                typeof transfer.date === "string"
            );

        } catch (error) {
            transferStorageAvailable = false;
            transfers = [];

            showTransferStatus(
                "Transfer data could not be loaded. Existing stored data has not been overwritten.",
                "error"
            );

            console.error("Spendly transfer loading error:", error);
        }
    }

    function saveTransfers() {
        if (!transferStorageAvailable) {
            showTransferStatus(
                "Transfers were not saved because existing transfer data could not be read.",
                "error"
            );

            return false;
        }

        try {
            localStorage.setItem(TRANSFERS_KEY, JSON.stringify(transfers));
            return true;

        } catch (error) {
            showTransferStatus(
                "Unable to save transfers. Check your browser storage.",
                "error"
            );

            console.error("Spendly transfer saving error:", error);
            return false;
        }
    }

    // ==========================================
    // SUPABASE CLOUD SYNCHRONISATION
    // ==========================================

    // ------------------------------------------
    // CLOUD DATA CONVERSION
    // ------------------------------------------

    function accountToDatabase(account) {
        return {
            id: account.id,
            user_id: currentUserId,
            name: account.name,
            type: account.type,
            opening_balance: account.openingBalance,
            created_at: account.createdAt || new Date().toISOString()
        };
    }

    function accountFromDatabase(record) {
        return {
            id: record.id,
            name: record.name,
            type: record.type,
            openingBalance: Number(record.opening_balance),
            createdAt: record.created_at
        };
    }

    function transferToDatabase(transfer) {
        return {
            id: transfer.id,
            user_id: currentUserId,
            from_account_id: transfer.fromAccountId,
            to_account_id: transfer.toAccountId,
            amount: transfer.amount,
            transfer_date: transfer.date,
            description: transfer.description || "",
            created_at: transfer.createdAt || new Date().toISOString()
        };
    }

    function transferFromDatabase(record) {
        return {
            id: record.id,
            fromAccountId: record.from_account_id,
            toAccountId: record.to_account_id,
            amount: Number(record.amount),
            date: record.transfer_date,
            description: record.description || "",
            createdAt: record.created_at
        };
    }

    // ------------------------------------------
    // LOCAL SAFETY COPIES
    // ------------------------------------------

    function preserveLocalData(userId) {
        const accountBackupKey = ACCOUNT_BACKUP_PREFIX + userId;
        const transferBackupKey = TRANSFER_BACKUP_PREFIX + userId;

        if (localStorage.getItem(accountBackupKey) === null) {
            localStorage.setItem(
                accountBackupKey,
                JSON.stringify(accounts)
            );
        }

        if (localStorage.getItem(transferBackupKey) === null) {
            localStorage.setItem(
                transferBackupKey,
                JSON.stringify(transfers)
            );
        }
    }

    function restoreLocalData(userId) {
        if (!userId) {
            return;
        }

        const accountBackupKey = ACCOUNT_BACKUP_PREFIX + userId;
        const transferBackupKey = TRANSFER_BACKUP_PREFIX + userId;

        try {
            const accountBackup = localStorage.getItem(accountBackupKey);
            const transferBackup = localStorage.getItem(transferBackupKey);

            if (accountBackup !== null) {
                const parsed = JSON.parse(accountBackup);

                if (Array.isArray(parsed)) {
                    accounts = parsed;
                    saveAccounts();
                }

                localStorage.removeItem(accountBackupKey);
            }

            if (transferBackup !== null) {
                const parsed = JSON.parse(transferBackup);

                if (Array.isArray(parsed)) {
                    transfers = parsed;
                    saveTransfers();
                }

                localStorage.removeItem(transferBackupKey);
            }

        } catch (error) {
            console.error(
                "Spendly: Could not restore local account data:",
                error
            );
        }

        renderAccounts();
        renderTransfers();
        notifyAccountsUpdated();
        notifyTransfersUpdated();
    }

    // ------------------------------------------
    // SAVE ACCOUNT RECORDS TO CLOUD
    // ------------------------------------------

    async function saveAccountsToCloud() {
        if (!supabase || !currentUserId) {
            return;
        }

        if (!accountStorageAvailable) {
            throw new Error("Local account storage is unavailable.");
        }

        if (accounts.length > 0) {
            const records = accounts.map(accountToDatabase);

            const { error } = await supabase
                .from("accounts")
                .upsert(records, {
                    onConflict: "id"
                });

            if (error) {
                throw error;
            }
        }

        const { data: cloudAccounts, error: readError } = await supabase
            .from("accounts")
            .select("id")
            .eq("user_id", currentUserId);

        if (readError) {
            throw readError;
        }

        const localIds = new Set(accounts.map(account => account.id));

        for (const cloudAccount of cloudAccounts || []) {
            if (!localIds.has(cloudAccount.id)) {
                const { error } = await supabase
                    .from("accounts")
                    .delete()
                    .eq("id", cloudAccount.id)
                    .eq("user_id", currentUserId);

                if (error) {
                    throw error;
                }
            }
        }
    }

    // ------------------------------------------
    // SAVE TRANSFER RECORDS TO CLOUD
    // ------------------------------------------

    async function saveTransfersToCloud() {
        if (!supabase || !currentUserId) {
            return;
        }

        if (!transferStorageAvailable) {
            throw new Error("Local transfer storage is unavailable.");
        }

        if (transfers.length > 0) {
            const records = transfers.map(transferToDatabase);

            const { error } = await supabase
                .from("transfers")
                .upsert(records, {
                    onConflict: "id"
                });

            if (error) {
                throw error;
            }
        }

        const { data: cloudTransfers, error: readError } = await supabase
            .from("transfers")
            .select("id")
            .eq("user_id", currentUserId);

        if (readError) {
            throw readError;
        }

        const localIds = new Set(transfers.map(transfer => transfer.id));

        for (const cloudTransfer of cloudTransfers || []) {
            if (!localIds.has(cloudTransfer.id)) {
                const { error } = await supabase
                    .from("transfers")
                    .delete()
                    .eq("id", cloudTransfer.id)
                    .eq("user_id", currentUserId);

                if (error) {
                    throw error;
                }
            }
        }
    }

    // ------------------------------------------
    // QUEUE CLOUD SAVING
    // ------------------------------------------

    function queueCloudSync() {
        if (
            !supabase ||
            !currentUserId ||
            isApplyingCloudData
        ) {
            return;
        }

        const userId = currentUserId;

        cloudSyncQueue = cloudSyncQueue
            .then(async () => {
                if (currentUserId !== userId) {
                    return;
                }

                // Accounts must exist before transfers are saved.
                await saveAccountsToCloud();

                if (currentUserId !== userId) {
                    return;
                }

                await saveTransfersToCloud();

                console.log(
                    "Spendly Accounts: Accounts and transfers synchronized."
                );
            })
            .catch(error => {
                console.error(
                    "Spendly Accounts: Cloud synchronisation failed:",
                    error
                );

                showAccountStatus(
                    "Cloud sync failed. Your local account data is still saved.",
                    "error"
                );
            });
    }

    // ------------------------------------------
    // LOAD CLOUD ACCOUNTS AND TRANSFERS
    // ------------------------------------------

    async function loadCloudData(userId) {
        if (!supabase || !userId) {
            return;
        }

        const { data: cloudAccounts, error: accountError } = await supabase
            .from("accounts")
            .select("*")
            .eq("user_id", userId);

        if (accountError) {
            throw accountError;
        }

        const { data: cloudTransfers, error: transferError } = await supabase
            .from("transfers")
            .select("*")
            .eq("user_id", userId);

        if (transferError) {
            throw transferError;
        }

        const accountRecords = cloudAccounts || [];
        const transferRecords = cloudTransfers || [];

        // If the cloud has no accounts, preserve existing local
        // accounts by migrating them instead of replacing them.
        if (accountRecords.length === 0 && accounts.length > 0) {
            console.log(
                "Spendly Accounts: Migrating existing local accounts to cloud."
            );

            await saveAccountsToCloud();
        } else {
            accounts = accountRecords.map(accountFromDatabase);
            saveAccounts();
        }

        // If the cloud has no transfers, migrate local transfers.
        if (transferRecords.length === 0 && transfers.length > 0) {
            console.log(
                "Spendly Accounts: Migrating existing local transfers to cloud."
            );

            await saveTransfersToCloud();
        } else {
            transfers = transferRecords.map(transferFromDatabase);
            saveTransfers();
        }

        renderAccounts();
        renderTransfers();

        notifyAccountsUpdated();
        notifyTransfersUpdated();

        console.log(
            "Spendly Accounts: Cloud data loaded.",
            {
                accounts: accounts.length,
                transfers: transfers.length
            }
        );
    }

    // ------------------------------------------
    // AUTHENTICATION HANDLING
    // ------------------------------------------

    async function handleAuthentication(session) {
        const user = session && session.user
            ? session.user
            : null;

        if (!user) {
            if (currentUserId) {
                restoreLocalData(currentUserId);
            }

            currentUserId = null;
            loadedUserId = null;
            return;
        }

        if (loadedUserId === user.id) {
            return;
        }

        if (currentUserId && currentUserId !== user.id) {
            restoreLocalData(currentUserId);
        }

        currentUserId = user.id;

        try {
            preserveLocalData(user.id);

            await loadCloudData(user.id);

            if (currentUserId === user.id) {
                loadedUserId = user.id;

                console.log(
                    "Spendly Accounts: Signed in and synchronized.",
                    user.id
                );
            }

        } catch (error) {
            console.error(
                "Spendly Accounts: Could not load cloud data:",
                error
            );

            showAccountStatus(
                "Cloud account data could not be loaded. Your local data has been preserved.",
                "error"
            );
        }
    }

    window.addEventListener("spendly:auth-changed", event => {
        const session = event.detail
            ? event.detail.session
            : null;

        handleAuthentication(session);
    });

    async function initializeCloudSync() {
        if (!supabase) {
            console.warn(
                "Spendly Accounts: Supabase unavailable. Using local storage."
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
                "Spendly Accounts: Authentication initialisation failed:",
                error
            );
        }
    }

    // ==========================================
    // ACCOUNT BALANCE CALCULATION
    // ==========================================

    function calculateAccountBalance(account) {
        const transactions = loadTransactions();

        let balance = account.openingBalance;

        transactions.forEach(transaction => {
            if (transaction.accountId !== account.id) {
                return;
            }

            const amount = Number(transaction.amount);

            if (!Number.isFinite(amount)) {
                return;
            }

            if (transaction.type === "income") {
                balance += amount;
            } else if (transaction.type === "expense") {
                balance -= amount;
            }
        });

        transfers.forEach(transfer => {
            if (transfer.fromAccountId === account.id) {
                balance -= transfer.amount;
            }

            if (transfer.toAccountId === account.id) {
                balance += transfer.amount;
            }
        });

        return balance;
    }

    // ==========================================
    // ACCOUNT RENDERING
    // ==========================================

    function renderAccounts() {
        accountsList.innerHTML = "";

        let totalBalance = 0;

        if (accounts.length === 0) {
            const emptyMessage = document.createElement("p");
            emptyMessage.textContent = "No accounts added yet.";
            emptyMessage.className = "empty-state";

            accountsList.appendChild(emptyMessage);
        }

        accounts.forEach(account => {
            const currentBalance = calculateAccountBalance(account);

            totalBalance += currentBalance;

            const card = document.createElement("div");
            card.className = "account-card";

            const details = document.createElement("div");
            details.className = "account-details";

            const name = document.createElement("h3");
            name.textContent = account.name;

            const type = document.createElement("p");
            type.textContent = accountTypes[account.type] || "Other";

            const openingBalance = document.createElement("p");
            openingBalance.textContent =
                `Opening balance: KES ${formatMoney(account.openingBalance)}`;

            const currentBalanceElement = document.createElement("p");
            currentBalanceElement.className = "account-current-balance";
            currentBalanceElement.textContent =
                `Current balance: KES ${formatMoney(currentBalance)}`;

            details.appendChild(name);
            details.appendChild(type);
            details.appendChild(openingBalance);
            details.appendChild(currentBalanceElement);

            const actions = document.createElement("div");
            actions.className = "account-actions";

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.textContent = "Edit";
            editButton.dataset.action = "edit";
            editButton.dataset.id = account.id;

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.textContent = "Delete";
            deleteButton.dataset.action = "delete";
            deleteButton.dataset.id = account.id;

            actions.appendChild(editButton);
            actions.appendChild(deleteButton);

            card.appendChild(details);
            card.appendChild(actions);

            accountsList.appendChild(card);
        });

        totalBalanceElement.textContent =
            `KES ${formatMoney(totalBalance)}`;

        renderTransferAccountOptions();
    }

    // ==========================================
    // TRANSFER ACCOUNT OPTIONS
    // ==========================================

    function renderTransferAccountOptions() {
        const previousFrom = transferFromInput.value;
        const previousTo = transferToInput.value;

        transferFromInput.innerHTML = "";
        transferToInput.innerHTML = "";

        const fromPlaceholder = document.createElement("option");
        fromPlaceholder.value = "";
        fromPlaceholder.textContent = "Select source account";

        const toPlaceholder = document.createElement("option");
        toPlaceholder.value = "";
        toPlaceholder.textContent = "Select destination account";

        transferFromInput.appendChild(fromPlaceholder);
        transferToInput.appendChild(toPlaceholder);

        accounts.forEach(account => {
            const fromOption = document.createElement("option");
            fromOption.value = account.id;
            fromOption.textContent = account.name;

            const toOption = document.createElement("option");
            toOption.value = account.id;
            toOption.textContent = account.name;

            transferFromInput.appendChild(fromOption);
            transferToInput.appendChild(toOption);
        });

        if (accounts.some(account => account.id === previousFrom)) {
            transferFromInput.value = previousFrom;
        }

        if (accounts.some(account => account.id === previousTo)) {
            transferToInput.value = previousTo;
        }

        transferFromInput.disabled = accounts.length < 2;
        transferToInput.disabled = accounts.length < 2;

        const submitButton = document.getElementById("transfer-submit-button");

        if (submitButton) {
            submitButton.disabled = accounts.length < 2;
        }
    }

    // ==========================================
    // ACCOUNT FORM RESET
    // ==========================================

    function resetAccountForm() {
        accountForm.reset();
        editingAccountId = null;

        if (accountSubmitButton) {
            accountSubmitButton.textContent = "Add Account";
        }
    }

    // ==========================================
    // ACCOUNT CREATION AND EDITING
    // ==========================================

    accountForm.addEventListener("submit", event => {
        event.preventDefault();

        const name = accountNameInput.value.trim();
        const type = accountTypeInput.value;
        const openingBalance = Number(openingBalanceInput.value);

        if (!name) {
            showAccountStatus("Please enter an account name.", "error");
            return;
        }

        if (!Object.prototype.hasOwnProperty.call(accountTypes, type)) {
            showAccountStatus("Please select a valid account type.", "error");
            return;
        }

        if (
            openingBalanceInput.value.trim() === "" ||
            !Number.isFinite(openingBalance) ||
            openingBalance < 0
        ) {
            showAccountStatus("Please enter a valid opening balance.", "error");
            return;
        }

        const duplicate = accounts.some(account =>
            account.name.toLowerCase() === name.toLowerCase() &&
            account.id !== editingAccountId
        );

        if (duplicate) {
            showAccountStatus("An account with that name already exists.", "error");
            return;
        }

        if (editingAccountId) {
            const account = accounts.find(item => item.id === editingAccountId);

            if (!account) {
                showAccountStatus("Account could not be found.", "error");
                resetAccountForm();
                return;
            }

            const previousAccount = { ...account };

            account.name = name;
            account.type = type;
            account.openingBalance = openingBalance;

            if (!saveAccounts()) {
                Object.assign(account, previousAccount);
                return;
            }

            showAccountStatus("Account updated successfully.");

        } else {
            const newAccount = {
                id: createId(),
                name,
                type,
                openingBalance,
                createdAt: new Date().toISOString()
            };

            accounts.push(newAccount);

            if (!saveAccounts()) {
                accounts.pop();
                return;
            }

            showAccountStatus("Account added successfully.");
        }

        resetAccountForm();
        renderAccounts();
        renderTransfers();
        notifyAccountsUpdated();
        queueCloudSync();
    });

    // ==========================================
    // EDIT ACCOUNT
    // ==========================================

    function editAccount(accountId) {
        const account = accounts.find(item => item.id === accountId);

        if (!account) {
            showAccountStatus("Account could not be found.", "error");
            return;
        }

        editingAccountId = accountId;

        accountNameInput.value = account.name;
        accountTypeInput.value = account.type;
        openingBalanceInput.value = account.openingBalance;

        if (accountSubmitButton) {
            accountSubmitButton.textContent = "Update Account";
        }

        accountNameInput.focus();

        showAccountStatus(`Editing ${account.name}.`);
    }

    // ==========================================
    // DELETE ACCOUNT
    // ==========================================

    function deleteAccount(accountId) {
        const account = accounts.find(item => item.id === accountId);

        if (!account) {
            showAccountStatus("Account could not be found.", "error");
            return;
        }

        const transactions = loadTransactions();

        const accountTransactions = transactions.filter(
            transaction => transaction.accountId === accountId
        );

        if (accountTransactions.length > 0) {
            showAccountStatus(
                `Cannot delete ${account.name}: ${accountTransactions.length} transaction(s) are linked to it. Reassign or delete those transactions first.`,
                "error"
            );

            return;
        }

        const accountTransfers = transfers.filter(transfer =>
            transfer.fromAccountId === accountId ||
            transfer.toAccountId === accountId
        );

        if (accountTransfers.length > 0) {
            showAccountStatus(
                `Cannot delete ${account.name}: ${accountTransfers.length} transfer(s) are linked to it. Delete those transfers first.`,
                "error"
            );

            return;
        }

        const confirmed = confirm(
            `Are you sure you want to delete "${account.name}"?`
        );

        if (!confirmed) {
            return;
        }

        const previousAccounts = [...accounts];

        accounts = accounts.filter(item => item.id !== accountId);

        if (!saveAccounts()) {
            accounts = previousAccounts;
            return;
        }

        if (editingAccountId === accountId) {
            resetAccountForm();
        }

        renderAccounts();
        renderTransfers();
        notifyAccountsUpdated();
        queueCloudSync();

        showAccountStatus("Account deleted successfully.");
    }

    accountsList.addEventListener("click", event => {
        const button = event.target.closest("button[data-action]");

        if (!button) {
            return;
        }

        const accountId = button.dataset.id;

        if (button.dataset.action === "edit") {
            editAccount(accountId);
        }

        if (button.dataset.action === "delete") {
            deleteAccount(accountId);
        }
    });

    // ==========================================
    // TRANSFER MANAGEMENT
    // ==========================================

    // ------------------------------------------
    // CREATE TRANSFER
    // ------------------------------------------

    transferForm.addEventListener("submit", event => {
        event.preventDefault();

        if (!transferStorageAvailable) {
            showTransferStatus(
                "Transfers cannot be saved because existing transfer data could not be read.",
                "error"
            );

            return;
        }

        const fromAccountId = transferFromInput.value;
        const toAccountId = transferToInput.value;
        const amount = Number(transferAmountInput.value);
        const date = transferDateInput.value;
        const description = transferDescriptionInput.value.trim();

        if (!fromAccountId || !toAccountId) {
            showTransferStatus("Please select both accounts.", "error");
            return;
        }

        if (fromAccountId === toAccountId) {
            showTransferStatus(
                "You cannot transfer money to the same account.",
                "error"
            );

            return;
        }

        const fromAccount = accounts.find(
            account => account.id === fromAccountId
        );

        const toAccount = accounts.find(
            account => account.id === toAccountId
        );

        if (!fromAccount || !toAccount) {
            showTransferStatus(
                "One of the selected accounts could not be found.",
                "error"
            );

            return;
        }

        if (
            transferAmountInput.value.trim() === "" ||
            !Number.isFinite(amount) ||
            amount <= 0
        ) {
            showTransferStatus(
                "Please enter a valid transfer amount.",
                "error"
            );

            return;
        }

        if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            showTransferStatus("Please select a valid transfer date.", "error");
            return;
        }

        const sourceBalance = calculateAccountBalance(fromAccount);

        if (amount > sourceBalance + 0.000001) {
            showTransferStatus(
                `Insufficient funds. ${fromAccount.name} currently has KES ${formatMoney(sourceBalance)}.`,
                "error"
            );

            return;
        }

        const newTransfer = {
            id: createId(),
            fromAccountId,
            toAccountId,
            amount,
            date,
            description,
            createdAt: new Date().toISOString()
        };

        transfers.push(newTransfer);

        if (!saveTransfers()) {
            transfers.pop();
            return;
        }

        transferForm.reset();
        transferDateInput.value = getTodayDate();

        renderAccounts();
        renderTransfers();

        notifyTransfersUpdated();
        queueCloudSync();

        showTransferStatus(
            `Successfully transferred KES ${formatMoney(amount)} from ${fromAccount.name} to ${toAccount.name}.`
        );
    });

    // ------------------------------------------
    // RENDER TRANSFER HISTORY
    // ------------------------------------------

    function renderTransfers() {
        transfersList.innerHTML = "";

        if (transfers.length === 0) {
            const emptyMessage = document.createElement("p");
            emptyMessage.className = "empty-state";
            emptyMessage.textContent = "No transfers recorded yet.";

            transfersList.appendChild(emptyMessage);
            return;
        }

        const sortedTransfers = [...transfers].sort((a, b) => {
            return b.date.localeCompare(a.date) ||
                String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
        });

        sortedTransfers.forEach(transfer => {
            const fromAccount = accounts.find(
                account => account.id === transfer.fromAccountId
            );

            const toAccount = accounts.find(
                account => account.id === transfer.toAccountId
            );

            const card = document.createElement("div");
            card.className = "transfer-card";

            const details = document.createElement("div");
            details.className = "transfer-details";

            const title = document.createElement("h3");
            title.textContent =
                `${fromAccount ? fromAccount.name : "Unknown account"} → ${toAccount ? toAccount.name : "Unknown account"}`;

            const amount = document.createElement("p");
            amount.className = "transfer-amount";
            amount.textContent = `KES ${formatMoney(transfer.amount)}`;

            const date = document.createElement("p");
            date.textContent = `Date: ${transfer.date}`;

            details.appendChild(title);
            details.appendChild(amount);
            details.appendChild(date);

            if (transfer.description) {
                const description = document.createElement("p");
                description.textContent = transfer.description;
                details.appendChild(description);
            }

            const actions = document.createElement("div");
            actions.className = "transfer-actions";

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.textContent = "Delete Transfer";
            deleteButton.dataset.action = "delete-transfer";
            deleteButton.dataset.id = transfer.id;

            actions.appendChild(deleteButton);

            card.appendChild(details);
            card.appendChild(actions);

            transfersList.appendChild(card);
        });
    }

    // ------------------------------------------
    // DELETE TRANSFER
    // ------------------------------------------

    function deleteTransfer(transferId) {
        const transfer = transfers.find(item => item.id === transferId);

        if (!transfer) {
            showTransferStatus("Transfer could not be found.", "error");
            return;
        }

        const confirmed = confirm(
            `Delete this transfer of KES ${formatMoney(transfer.amount)}? The affected account balances will be recalculated.`
        );

        if (!confirmed) {
            return;
        }

        const previousTransfers = [...transfers];

        transfers = transfers.filter(item => item.id !== transferId);

        if (!saveTransfers()) {
            transfers = previousTransfers;
            return;
        }

        renderAccounts();
        renderTransfers();

        notifyTransfersUpdated();
        queueCloudSync();

        showTransferStatus("Transfer deleted and account balances updated.");
    }

    transfersList.addEventListener("click", event => {
        const button = event.target.closest("button[data-action]");

        if (!button) {
            return;
        }

        if (button.dataset.action === "delete-transfer") {
            deleteTransfer(button.dataset.id);
        }
    });

    // ==========================================
    // COMMUNICATION WITH OTHER MODULES
    // ==========================================

    function notifyAccountsUpdated() {
        window.dispatchEvent(
            new CustomEvent("spendly:accounts-updated")
        );
    }

    function notifyTransfersUpdated() {
        window.dispatchEvent(
            new CustomEvent("spendly:transfers-updated")
        );
    }

    window.addEventListener("spendly:transactions-updated", () => {
        renderAccounts();
    });

    // ==========================================
    // INITIALIZE
    // ==========================================

    loadAccounts();
    loadTransfers();

    renderAccounts();
    renderTransfers();

    transferDateInput.value = getTodayDate();

    notifyAccountsUpdated();

    initializeCloudSync();

    console.log("Spendly Account Management module loaded.");

})();

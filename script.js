
// ==========================================
// SPENDLY - PERSONAL FINANCE TRACKER
// ==========================================

const STORAGE_KEY = "spendlyTransactions";
const BUDGET_STORAGE_KEY = "spendlyBudgets";
const RECURRING_STORAGE_KEY = "spendlyRecurring";
const ACCOUNTS_STORAGE_KEY = "spendlyAccounts";
const NOTES_STORAGE_KEY = "spendlyTransactionNotes";

const categories = [
    "Food", "Transport", "Education", "Shopping",
    "Entertainment", "Bills", "Salary", "Business", "Other"
];

const paymentMethods = [
    "M-Pesa", "Cash", "Bank", "Card", "Other", "Not specified"
];

const PAGE_SIZE = 10;

const chartColors = [
    "#0EA5E9", "#0284C7", "#14B8A6", "#22C55E",
    "#6366F1", "#8B5CF6", "#F59E0B", "#EC4899", "#64748B"
];

// ==========================================
// DYNAMIC CHART THEME COLORS
// ==========================================

function getChartTheme() {
    const isDark =
        document.documentElement.getAttribute("data-theme") === "dark";

    return {
        text: isDark ? "#F4F4F5" : "#252525",
        muted: isDark ? "#D1D5DB" : "#52525B",

        grid: isDark
            ? "rgba(255, 255, 255, 0.24)"
            : "rgba(15, 23, 42, 0.16)",

        surface: isDark ? "#18181B" : "#FFFFFF",

        tooltipBackground: isDark ? "#27272A" : "#FFFFFF",
        tooltipText: isDark ? "#FFFFFF" : "#18181B",
        tooltipBorder: isDark ? "#52525B" : "#D4D4D8"
    };
}

let transactions = [];
let budgets = {};
let recurringTransactions = [];

let categoryChart = null;
let monthlyChart = null;
let currentPage = 1;

// ==========================================
// 1. HELPERS
// ==========================================

function getToday() {
    const today = new Date();

    return [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0")
    ].join("-");
}

function getCurrentMonth() {
    return getToday().slice(0, 7);
}

function formatCurrency(amount) {
    return new Intl.NumberFormat("en-KE", {
        style: "currency",
        currency: "KES",
        maximumFractionDigits: 2
    }).format(amount);
}

function formatDate(dateString) {
    const [year, month, day] = dateString.split("-").map(Number);

    return new Date(year, month - 1, day).toLocaleDateString("en-KE", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function isValidDate(dateString) {
    if (
        typeof dateString !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(dateString)
    ) {
        return false;
    }

    const [year, month, day] = dateString.split("-").map(Number);
    const date = new Date(year, month - 1, day);

    return (
        date.getFullYear() === year &&
        date.getMonth() === month - 1 &&
        date.getDate() === day
    );
}

function addDays(dateString, numberOfDays) {
    const [year, month, day] = dateString.split("-").map(Number);
    const date = new Date(year, month - 1, day);

    date.setDate(date.getDate() + numberOfDays);

    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
}

function addMonthKeepingDay(dateString, anchorDay) {
    const [year, month] = dateString.split("-").map(Number);

    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;

    const daysInNextMonth = new Date(nextYear, nextMonth, 0).getDate();
    const day = Math.min(anchorDay, daysInNextMonth);

    return [
        nextYear,
        String(nextMonth).padStart(2, "0"),
        String(day).padStart(2, "0")
    ].join("-");
}

function getPreviousMonth(monthString) {
    const [year, month] = monthString.split("-").map(Number);
    const date = new Date(year, month - 2, 1);

    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0")
    ].join("-");
}

function generateId() {
    if (crypto.randomUUID) {
        return crypto.randomUUID();
    }

    return "transaction-" + Date.now() + "-" +
        Math.random().toString(16).slice(2);
}

// ==========================================
// 2. TRANSACTION NOTES
// ==========================================

function getStoredTransactionNotes() {
    try {
        const saved = JSON.parse(
            localStorage.getItem(NOTES_STORAGE_KEY) || "{}"
        );

        if (
            !saved ||
            typeof saved !== "object" ||
            Array.isArray(saved)
        ) {
            return {};
        }

        return saved;

    } catch (error) {
        console.error("Could not read transaction notes:", error);
        return {};
    }
}

function getTransactionNote(transactionId) {
    const notes = getStoredTransactionNotes();
    const note = notes[transactionId];

    if (typeof note === "string") {
        return note;
    }

    if (note && typeof note.text === "string") {
        return note.text;
    }

    return "";
}

function deleteTransactionNote(transactionId) {
    try {
        const notes = getStoredTransactionNotes();

        if (Object.hasOwn(notes, transactionId)) {
            delete notes[transactionId];

            localStorage.setItem(
                NOTES_STORAGE_KEY,
                JSON.stringify(notes)
            );
        }

    } catch (error) {
        console.error("Could not delete transaction note:", error);
    }
}

// ==========================================
// 3. ACCOUNT DATA
// ==========================================

function getStoredAccounts() {
    try {
        const saved = JSON.parse(
            localStorage.getItem(ACCOUNTS_STORAGE_KEY) || "[]"
        );

        if (!Array.isArray(saved)) return [];

        return saved.filter(account => {
            return (
                account &&
                typeof account.id === "string" &&
                typeof account.name === "string" &&
                Number.isFinite(Number(account.openingBalance))
            );
        });

    } catch (error) {
        console.error("Could not read accounts:", error);
        return [];
    }
}

function getAccountName(accountId) {
    if (!accountId) return "Unassigned";

    const account = getStoredAccounts().find(item => {
        return item.id === accountId;
    });

    return account ? account.name : "Unassigned";
}

// ==========================================
// 4. LOAD AND SAVE DATA
// ==========================================

function loadTransactions() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

        transactions = Array.isArray(saved) ? saved : [];

        transactions = transactions.map(transaction => ({
            id: transaction.id || generateId(),
            description: String(transaction.description || "Untitled"),
            amount: Number(transaction.amount) || 0,
            type: transaction.type === "income" ? "income" : "expense",
            category: categories.includes(transaction.category)
                ? transaction.category
                : "Other",
            date: isValidDate(transaction.date)
                ? transaction.date
                : getToday(),
            paymentMethod: paymentMethods.includes(transaction.paymentMethod)
                ? transaction.paymentMethod
                : "Not specified",

            ...(typeof transaction.accountId === "string" &&
                transaction.accountId.trim()
                ? { accountId: transaction.accountId }
                : {}),

            ...(transaction.recurringId
                ? { recurringId: transaction.recurringId }
                : {})
        }));

        saveTransactions();

    } catch (error) {
        console.error("Could not load transactions:", error);
        transactions = [];
    }
}

function saveTransactions() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));

    window.dispatchEvent(
        new CustomEvent("spendly:transactions-updated")
    );
}

function loadBudgets() {
    try {
        const saved = JSON.parse(localStorage.getItem(BUDGET_STORAGE_KEY));

        budgets = {};

        if (saved && typeof saved === "object" && !Array.isArray(saved)) {
            Object.entries(saved).forEach(([category, amount]) => {
                const numericAmount = Number(amount);

                if (
                    categories.includes(category) &&
                    Number.isFinite(numericAmount) &&
                    numericAmount > 0
                ) {
                    budgets[category] = numericAmount;
                }
            });
        }

        saveBudgets();

    } catch (error) {
        console.error("Could not load budgets:", error);
        budgets = {};
    }
}

function saveBudgets() {
    localStorage.setItem(BUDGET_STORAGE_KEY, JSON.stringify(budgets));
}

function loadRecurringTransactions() {
    try {
        const saved = JSON.parse(
            localStorage.getItem(RECURRING_STORAGE_KEY)
        );

        recurringTransactions = Array.isArray(saved)
            ? saved.filter(rule => {
                return (
                    rule &&
                    typeof rule.id === "string" &&
                    typeof rule.description === "string" &&
                    Number.isFinite(Number(rule.amount)) &&
                    Number(rule.amount) > 0 &&
                    ["income", "expense"].includes(rule.type) &&
                    categories.includes(rule.category) &&
                    ["weekly", "monthly"].includes(rule.frequency) &&
                    isValidDate(rule.nextDueDate)
                );
            })
            : [];

    } catch (error) {
        console.error("Could not load recurring transactions:", error);
        recurringTransactions = [];
    }
}

function saveRecurringTransactions() {
    localStorage.setItem(
        RECURRING_STORAGE_KEY,
        JSON.stringify(recurringTransactions)
    );
}

// ==========================================
// 5. DOM ELEMENTS
// ==========================================

const transactionForm = document.getElementById("transaction-form");
const descriptionInput = document.getElementById("description");
const amountInput = document.getElementById("amount");
const typeInput = document.getElementById("type");
const categoryInput = document.getElementById("category");
const paymentMethodInput = document.getElementById("payment-method");
const dateInput = document.getElementById("transaction-date");

const totalBalanceElement = document.getElementById("total-balance");
const totalIncomeElement = document.getElementById("total-income");
const totalExpensesElement = document.getElementById("total-expenses");

const transactionList = document.getElementById("transaction-list");
const filterType = document.getElementById("filter-type");
const filterCategory = document.getElementById("filter-category");
const searchInput = document.getElementById("search-transactions");
const transactionCount = document.getElementById("transaction-count");

const exportButton = document.getElementById("export-button");
const previousPageButton = document.getElementById("previous-page");
const nextPageButton = document.getElementById("next-page");
const pageInfo = document.getElementById("page-info");

const currentDateElement = document.getElementById("current-date");

const budgetForm = document.getElementById("budget-form");
const budgetCategoryInput = document.getElementById("budget-category");
const budgetAmountInput = document.getElementById("budget-amount");
const budgetList = document.getElementById("budget-list");
const budgetMonthElement = document.getElementById("budget-month");

const recurringForm = document.getElementById("recurring-form");
const recurringDescriptionInput = document.getElementById("recurring-description");
const recurringAmountInput = document.getElementById("recurring-amount");
const recurringTypeInput = document.getElementById("recurring-type");
const recurringCategoryInput = document.getElementById("recurring-category");
const recurringFrequencyInput = document.getElementById("recurring-frequency");
const recurringStartDateInput = document.getElementById("recurring-start-date");
const recurringList = document.getElementById("recurring-list");

const reportMonthInput = document.getElementById("report-month");
const reportIncomeElement = document.getElementById("report-income");
const reportExpensesElement = document.getElementById("report-expenses");
const reportNetElement = document.getElementById("report-net");
const reportTopCategoryElement = document.getElementById("report-top-category");
const reportTopAmountElement = document.getElementById("report-top-amount");
const reportBudgetList = document.getElementById("report-budget-list");

// ==========================================
// 6. ACCOUNT SELECTOR
// ==========================================

function createAccountSelector() {
    const wrapper = document.createElement("div");
    wrapper.className = "form-group account-selector-group";

    const label = document.createElement("label");
    label.htmlFor = "transaction-account";
    label.textContent = "Account / Wallet";

    const select = document.createElement("select");
    select.id = "transaction-account";
    select.name = "accountId";

    wrapper.append(label, select);

    const paymentGroup = paymentMethodInput.closest(".form-group") ||
        paymentMethodInput.parentElement;

    if (paymentGroup && paymentGroup.parentElement === transactionForm) {
        paymentGroup.insertAdjacentElement("afterend", wrapper);
    } else {
        transactionForm.appendChild(wrapper);
    }

    return select;
}

const accountInput = createAccountSelector();

function updateAccountOptions() {
    const previousValue = accountInput.value;
    const accounts = getStoredAccounts();

    accountInput.replaceChildren();

    const unassignedOption = document.createElement("option");
    unassignedOption.value = "";
    unassignedOption.textContent = "Do not assign an account";

    accountInput.appendChild(unassignedOption);

    accounts.forEach(account => {
        const option = document.createElement("option");

        option.value = account.id;
        option.textContent = account.name;

        accountInput.appendChild(option);
    });

    if (accounts.some(account => account.id === previousValue)) {
        accountInput.value = previousValue;
    } else {
        accountInput.value = "";
    }
}

updateAccountOptions();

window.addEventListener("spendly:accounts-updated", updateAccountOptions);

// ==========================================
// 7. MONTHLY SNAPSHOT METRICS
// ==========================================

const reportGrid = document.querySelector(".report-grid");

function createSnapshotCard(id, label) {
    const card = document.createElement("article");
    card.className = "report-card";

    const heading = document.createElement("p");
    heading.textContent = label;

    const value = document.createElement("h3");
    value.id = id;
    value.textContent = "—";

    card.append(heading, value);

    return card;
}

if (reportGrid) {
    reportGrid.append(
        createSnapshotCard("report-savings-rate", "Savings Rate"),
        createSnapshotCard("report-spending-trend", "Spending Trend")
    );
}

const reportSavingsRateElement =
    document.getElementById("report-savings-rate");

const reportSpendingTrendElement =
    document.getElementById("report-spending-trend");

// ==========================================
// 8. INITIALIZATION
// ==========================================

loadTransactions();
loadBudgets();
loadRecurringTransactions();

dateInput.value = getToday();
recurringStartDateInput.value = getToday();
reportMonthInput.value = getCurrentMonth();

currentDateElement.textContent = new Date().toLocaleDateString("en-KE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
});

categories
    .filter(category => category !== "Salary")
    .forEach(category => {
        const option = document.createElement("option");
        option.value = category;
        option.textContent = category;
        budgetCategoryInput.appendChild(option);
    });

processDueRecurringTransactions();

// ==========================================
// 9. TRANSACTIONS
// ==========================================

transactionForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const description = descriptionInput.value.trim();
    const amount = Number(amountInput.value);
    const type = typeInput.value;
    const category = categoryInput.value;
    const paymentMethod = paymentMethodInput.value;
    const date = dateInput.value;
    const accountId = accountInput.value;

    if (!description || !Number.isFinite(amount) || amount <= 0) {
        alert("Enter a description and a valid amount.");
        return;
    }

    if (!["income", "expense"].includes(type)) {
        alert("Choose a valid transaction type.");
        return;
    }

    if (
        !categories.includes(category) ||
        !isValidDate(date) ||
        !paymentMethods.includes(paymentMethod)
    ) {
        alert("Choose a valid category, payment method and date.");
        return;
    }

    if (
        accountId &&
        !getStoredAccounts().some(account => account.id === accountId)
    ) {
        alert("The selected account could not be found. Refresh your accounts and try again.");
        return;
    }

    const newTransaction = {
        id: generateId(),
        description,
        amount,
        type,
        category,
        paymentMethod,
        date,
        ...(accountId ? { accountId } : {})
    };

    transactions.push(newTransaction);

    saveTransactions();

    currentPage = 1;
    refreshDashboard();

    transactionForm.reset();
    dateInput.value = getToday();

    updateAccountOptions();
});

function calculateTotals() {
    let income = 0;
    let expenses = 0;

    transactions.forEach(transaction => {
        if (transaction.type === "income") {
            income += transaction.amount;
        } else {
            expenses += transaction.amount;
        }
    });

    return {
        income,
        expenses,
        balance: income - expenses
    };
}

function updateSummary() {
    const totals = calculateTotals();

    totalBalanceElement.textContent = formatCurrency(totals.balance);
    totalIncomeElement.textContent = formatCurrency(totals.income);
    totalExpensesElement.textContent = formatCurrency(totals.expenses);
}

// ==========================================
// 10. SEARCH, FILTER AND PAGINATION
// ==========================================

function getFilteredTransactions() {
    const query = searchInput.value.trim().toLowerCase();
    const selectedType = filterType.value;
    const selectedCategory = filterCategory.value;

    return transactions
        .filter(transaction => {
            const matchesType =
                selectedType === "all" ||
                transaction.type === selectedType;

            const matchesCategory =
                selectedCategory === "all" ||
                transaction.category === selectedCategory;

            const accountName = getAccountName(transaction.accountId);
            const transactionNote = getTransactionNote(transaction.id);

            const matchesSearch =
                transaction.description.toLowerCase().includes(query) ||
                transaction.category.toLowerCase().includes(query) ||
                (transaction.paymentMethod || "Not specified")
                    .toLowerCase()
                    .includes(query) ||
                accountName.toLowerCase().includes(query) ||
                transactionNote.toLowerCase().includes(query);

            return matchesType && matchesCategory && matchesSearch;
        })
        .sort((a, b) => b.date.localeCompare(a.date));
}

function displayTransactions() {
    transactionList.innerHTML = "";

    const filteredTransactions = getFilteredTransactions();

    const totalItems = filteredTransactions.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));

    currentPage = Math.min(currentPage, totalPages);

    const startIndex = (currentPage - 1) * PAGE_SIZE;

    const visibleTransactions = filteredTransactions.slice(
        startIndex,
        startIndex + PAGE_SIZE
    );

    transactionCount.textContent =
        `Showing ${totalItems === 0 ? 0 : startIndex + 1}–${Math.min(
            startIndex + PAGE_SIZE,
            totalItems
        )} of ${totalItems} transactions`;

    pageInfo.textContent = `Page ${currentPage} of ${totalPages}`;

    previousPageButton.disabled = currentPage === 1;
    nextPageButton.disabled = currentPage === totalPages;

    if (visibleTransactions.length === 0) {
        const empty = document.createElement("p");
        empty.className = "empty-message";
        empty.textContent = "No transactions match your search.";
        transactionList.appendChild(empty);
        return;
    }

    visibleTransactions.forEach(transaction => {
        const item = document.createElement("article");
        item.className = "transaction";
        item.dataset.transactionId = transaction.id;

        const details = document.createElement("div");
        details.className = "transaction-details";

        const description = document.createElement("p");
        description.className = "transaction-description";
        description.textContent = transaction.description;

        const meta = document.createElement("p");
        meta.className = "transaction-meta";

        meta.textContent =
            `${transaction.category} • ${transaction.paymentMethod || "Not specified"} • ${getAccountName(transaction.accountId)} • ${formatDate(transaction.date)}`;

        details.append(description, meta);

        const right = document.createElement("div");
        right.className = "transaction-right";

        const amount = document.createElement("span");
        amount.className = `transaction-amount ${transaction.type}`;
        amount.textContent =
            `${transaction.type === "income" ? "+" : "-"} ${formatCurrency(transaction.amount)}`;

        const actions = document.createElement("div");
        actions.className = "transaction-actions";

        const editButton = document.createElement("button");
        editButton.className = "edit-button";
        editButton.textContent = "Edit";
        editButton.addEventListener("click", () => {
            editTransaction(transaction.id);
        });

        const deleteButton = document.createElement("button");
        deleteButton.className = "delete-button";
        deleteButton.textContent = "Delete";
        deleteButton.addEventListener("click", () => {
            deleteTransaction(transaction.id);
        });

        actions.append(editButton, deleteButton);
        right.append(amount, actions);
        item.append(details, right);

        transactionList.appendChild(item);
    });
}

function resetToFirstPage() {
    currentPage = 1;
    displayTransactions();
}

searchInput.addEventListener("input", resetToFirstPage);
filterType.addEventListener("change", resetToFirstPage);
filterCategory.addEventListener("change", resetToFirstPage);

previousPageButton.addEventListener("click", function () {
    if (currentPage > 1) {
        currentPage--;
        displayTransactions();
    }
});

nextPageButton.addEventListener("click", function () {
    const totalPages = Math.max(
        1,
        Math.ceil(getFilteredTransactions().length / PAGE_SIZE)
    );

    if (currentPage < totalPages) {
        currentPage++;
        displayTransactions();
    }
});

// ==========================================
// 11. EDIT AND DELETE TRANSACTIONS
// ==========================================

function editTransaction(id) {
    const transaction = transactions.find(item => item.id === id);
    if (!transaction) return;

    const description = prompt(
        "Edit description:",
        transaction.description
    );
    if (description === null) return;

    const amountValue = prompt("Edit amount:", transaction.amount);
    if (amountValue === null) return;

    const amount = Number(amountValue);

    const category = prompt(
        `Edit category (${categories.join(", ")}):`,
        transaction.category
    );
    if (category === null) return;

    const paymentMethod = prompt(
        `Edit payment method (${paymentMethods.join(", ")}):`,
        transaction.paymentMethod || "Not specified"
    );
    if (paymentMethod === null) return;

    const date = prompt("Edit date (YYYY-MM-DD):", transaction.date);
    if (date === null) return;

    const accounts = getStoredAccounts();

    const accountChoices = [
        "0: Unassigned",
        ...accounts.map((account, index) => {
            return `${index + 1}: ${account.name}`;
        })
    ];

    const currentAccountIndex = transaction.accountId
        ? accounts.findIndex(account => account.id === transaction.accountId) + 1
        : 0;

    const accountChoice = prompt(
        "Choose the account for this transaction:\n\n" +
        accountChoices.join("\n") +
        "\n\nEnter the number:",
        String(currentAccountIndex >= 0 ? currentAccountIndex : 0)
    );

    if (accountChoice === null) return;

    const selectedIndex = Number(accountChoice);

    if (
        !Number.isInteger(selectedIndex) ||
        selectedIndex < 0 ||
        selectedIndex > accounts.length
    ) {
        alert("Invalid account selection.");
        return;
    }

    if (!description.trim()) {
        alert("Description cannot be empty.");
        return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
        alert("Enter a valid amount.");
        return;
    }

    if (!categories.includes(category)) {
        alert("Invalid category.");
        return;
    }

    if (!paymentMethods.includes(paymentMethod)) {
        alert("Invalid payment method.");
        return;
    }

    if (!isValidDate(date)) {
        alert("Invalid date.");
        return;
    }

    transaction.description = description.trim();
    transaction.amount = amount;
    transaction.category = category;
    transaction.paymentMethod = paymentMethod;
    transaction.date = date;

    if (selectedIndex === 0) {
        delete transaction.accountId;
    } else {
        transaction.accountId = accounts[selectedIndex - 1].id;
    }

    saveTransactions();
    refreshDashboard();
}

function deleteTransaction(id) {
    if (!confirm("Delete this transaction?")) return;

    transactions = transactions.filter(item => item.id !== id);

    deleteTransactionNote(id);

    saveTransactions();
    refreshDashboard();
}

// ==========================================
// 12. CSV EXPORT
// ==========================================

function escapeCSV(value) {
    let text = String(value ?? "");

    if (/^[\s]*[=+\-@]/.test(text)) {
        text = "'" + text;
    }

    return `"${text.replace(/"/g, '""')}"`;
}

function exportTransactionsToCSV() {
    const selectedTransactions = getFilteredTransactions();

    if (selectedTransactions.length === 0) {
        alert("There are no transactions to export.");
        return;
    }

    const headers = [
        "Description",
        "Amount (KES)",
        "Type",
        "Category",
        "Payment Method",
        "Account",
        "Date"
    ];

    const rows = selectedTransactions.map(transaction => [
        transaction.description,
        transaction.amount,
        transaction.type,
        transaction.category,
        transaction.paymentMethod || "Not specified",
        getAccountName(transaction.accountId),
        transaction.date
    ]);

    const csvContent = [
        headers.map(escapeCSV).join(","),
        ...rows.map(row => row.map(escapeCSV).join(","))
    ].join("\r\n");

    const blob = new Blob(
        ["\uFEFF", csvContent],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `spendly-transactions-${getToday()}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
}

exportButton.addEventListener("click", exportTransactionsToCSV);

// ==========================================
// 13. BUDGETS
// ==========================================

function calculateCategorySpending(category, month = getCurrentMonth()) {
    return transactions
        .filter(transaction => {
            return (
                transaction.type === "expense" &&
                transaction.category === category &&
                transaction.date.startsWith(month)
            );
        })
        .reduce((total, transaction) => total + transaction.amount, 0);
}

budgetForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const category = budgetCategoryInput.value;
    const amount = Number(budgetAmountInput.value);

    if (
        !categories.includes(category) ||
        category === "Salary" ||
        !Number.isFinite(amount) ||
        amount <= 0
    ) {
        alert("Enter a valid budget.");
        return;
    }

    if (Object.hasOwn(budgets, category)) {
        if (!confirm(`Replace the existing ${category} budget?`)) return;
    }

    budgets[category] = amount;

    saveBudgets();
    displayBudgets();
    updateMonthlyReport();

    budgetForm.reset();
});

function deleteBudget(category) {
    if (!confirm(`Remove the ${category} budget?`)) return;

    delete budgets[category];

    saveBudgets();
    displayBudgets();
    updateMonthlyReport();
}

function displayBudgets() {
    budgetList.innerHTML = "";

    budgetMonthElement.textContent = new Date().toLocaleDateString("en-KE", {
        month: "long",
        year: "numeric"
    });

    const entries = Object.entries(budgets);

    if (entries.length === 0) {
        const empty = document.createElement("p");
        empty.className = "empty-message";
        empty.textContent = "No budgets yet. Set a monthly limit above.";
        budgetList.appendChild(empty);
        return;
    }

    entries.forEach(([category, limit]) => {
        const spent = calculateCategorySpending(category);
        const remaining = limit - spent;
        const percentage = (spent / limit) * 100;

        const statusClass = percentage > 100
            ? "over"
            : percentage >= 80
                ? "warning"
                : "";

        const statusText = percentage > 100
            ? "Over budget"
            : percentage >= 80
                ? "Almost there"
                : "On track";

        const card = document.createElement("article");
        card.className = "budget-card";

        const header = document.createElement("div");
        header.className = "budget-card-header";

        const title = document.createElement("h3");
        title.textContent = category;

        const status = document.createElement("span");
        status.className = `budget-status ${statusClass}`;
        status.textContent = statusText;

        header.append(title, status);

        const numbers = document.createElement("div");
        numbers.className = "budget-numbers";

        const spentText = document.createElement("span");
        spentText.textContent = `${formatCurrency(spent)} spent`;

        const limitText = document.createElement("span");
        limitText.textContent = `Limit: ${formatCurrency(limit)}`;

        numbers.append(spentText, limitText);

        const track = document.createElement("div");
        track.className = "progress-track";

        const fill = document.createElement("div");
        fill.className = `progress-fill ${statusClass}`;
        fill.style.width = `${Math.min(percentage, 100)}%`;

        track.appendChild(fill);

        const footer = document.createElement("div");
        footer.className = "budget-footer";

        const remainingText = document.createElement("span");
        remainingText.textContent = remaining < 0
            ? `${formatCurrency(Math.abs(remaining))} over limit`
            : `${formatCurrency(remaining)} remaining`;

        const removeButton = document.createElement("button");
        removeButton.className = "budget-delete";
        removeButton.textContent = "Remove";
        removeButton.addEventListener("click", () => deleteBudget(category));

        footer.append(remainingText, removeButton);
        card.append(header, numbers, track, footer);
        budgetList.appendChild(card);
    });
}

// ==========================================
// 14. RECURRING TRANSACTIONS
// ==========================================

recurringForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const description = recurringDescriptionInput.value.trim();
    const amount = Number(recurringAmountInput.value);
    const type = recurringTypeInput.value;
    const category = recurringCategoryInput.value;
    const frequency = recurringFrequencyInput.value;
    const startDate = recurringStartDateInput.value;

    if (!description || !Number.isFinite(amount) || amount <= 0) {
        alert("Enter a description and a valid amount.");
        return;
    }

    if (
        !["income", "expense"].includes(type) ||
        !categories.includes(category) ||
        !["weekly", "monthly"].includes(frequency) ||
        !isValidDate(startDate)
    ) {
        alert("Check your recurring transaction details.");
        return;
    }

    recurringTransactions.push({
        id: generateId(),
        description,
        amount,
        type,
        category,
        frequency,
        nextDueDate: startDate,
        anchorDay: Number(startDate.slice(8, 10))
    });

    saveRecurringTransactions();
    processDueRecurringTransactions();
    refreshDashboard();

    recurringForm.reset();
    recurringStartDateInput.value = getToday();
});

function getNextDueDate(rule) {
    if (rule.frequency === "weekly") {
        return addDays(rule.nextDueDate, 7);
    }

    return addMonthKeepingDay(
        rule.nextDueDate,
        rule.anchorDay || Number(rule.nextDueDate.slice(8, 10))
    );
}

function processDueRecurringTransactions() {
    const today = getToday();
    let transactionsCreated = false;

    recurringTransactions.forEach(rule => {
        while (rule.nextDueDate <= today) {
            const alreadyGenerated = transactions.some(transaction => {
                return (
                    transaction.recurringId === rule.id &&
                    transaction.date === rule.nextDueDate
                );
            });

            if (!alreadyGenerated) {
                transactions.push({
                    id: generateId(),
                    description: rule.description,
                    amount: Number(rule.amount),
                    type: rule.type,
                    category: rule.category,
                    paymentMethod: "Not specified",
                    date: rule.nextDueDate,
                    recurringId: rule.id
                });

                transactionsCreated = true;
            }

            rule.nextDueDate = getNextDueDate(rule);
        }
    });

    saveRecurringTransactions();

    if (transactionsCreated) {
        saveTransactions();
    }
}

// ------------------------------------------
// EDIT RECURRING TRANSACTION
// ------------------------------------------

function editRecurringTransaction(id) {
    const rule = recurringTransactions.find(item => item.id === id);

    if (!rule) {
        alert("Recurring rule could not be found.");
        return;
    }

    const description = prompt(
        "Edit recurring description:",
        rule.description
    );

    if (description === null) return;

    const amountValue = prompt(
        "Edit recurring amount (KES):",
        String(rule.amount)
    );

    if (amountValue === null) return;

    const type = prompt(
        "Edit type (income or expense):",
        rule.type
    );

    if (type === null) return;

    const category = prompt(
        `Edit category (${categories.join(", ")}):`,
        rule.category
    );

    if (category === null) return;

    const frequency = prompt(
        "Edit frequency (weekly or monthly):",
        rule.frequency
    );

    if (frequency === null) return;

    const nextDueDate = prompt(
        "Edit next due date (YYYY-MM-DD):",
        rule.nextDueDate
    );

    if (nextDueDate === null) return;

    const cleanDescription = description.trim();
    const amount = Number(amountValue);

    if (!cleanDescription) {
        alert("Description cannot be empty.");
        return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
        alert("Enter a valid amount greater than zero.");
        return;
    }

    if (!["income", "expense"].includes(type)) {
        alert("Type must be income or expense.");
        return;
    }

    if (!categories.includes(category)) {
        alert("Choose a valid category.");
        return;
    }

    if (!["weekly", "monthly"].includes(frequency)) {
        alert("Frequency must be weekly or monthly.");
        return;
    }

    if (!isValidDate(nextDueDate)) {
        alert("Enter a valid date in YYYY-MM-DD format.");
        return;
    }

    const oldNextDueDate = rule.nextDueDate;

    rule.description = cleanDescription;
    rule.amount = amount;
    rule.type = type;
    rule.category = category;
    rule.frequency = frequency;
    rule.nextDueDate = nextDueDate;

    if (nextDueDate !== oldNextDueDate || !rule.anchorDay) {
        rule.anchorDay = Number(nextDueDate.slice(8, 10));
    }

    saveRecurringTransactions();
    displayRecurringTransactions();

    console.log(
        "Spendly: Recurring rule updated.",
        rule.id
    );
}

// ------------------------------------------
// DELETE RECURRING TRANSACTION
// ------------------------------------------

function deleteRecurringTransaction(id) {
    if (!confirm(
        "Remove this recurring rule? Already generated transactions will remain."
    )) return;

    recurringTransactions = recurringTransactions.filter(
        rule => rule.id !== id
    );

    saveRecurringTransactions();
    displayRecurringTransactions();
}

// ------------------------------------------
// DISPLAY RECURRING TRANSACTIONS
// ------------------------------------------

function displayRecurringTransactions() {
    recurringList.innerHTML = "";

    if (recurringTransactions.length === 0) {
        const empty = document.createElement("p");
        empty.className = "empty-message";
        empty.textContent = "No recurring rules created yet.";
        recurringList.appendChild(empty);
        return;
    }

    recurringTransactions.forEach(rule => {
        const item = document.createElement("article");
        item.className = "recurring-item";

        const details = document.createElement("div");

        const title = document.createElement("h4");
        title.textContent = rule.description;

        const meta = document.createElement("p");
        meta.className = "recurring-meta";
        meta.textContent =
            `${rule.category} • ${rule.frequency} • Next: ${formatDate(rule.nextDueDate)}`;

        const amount = document.createElement("p");
        amount.className = "recurring-amount";
        amount.textContent =
            `${rule.type === "income" ? "+" : "-"} ${formatCurrency(rule.amount)}`;

        details.append(title, meta, amount);

        const actions = document.createElement("div");
        actions.className = "recurring-actions";

        const editButton = document.createElement("button");
        editButton.className = "edit-button";
        editButton.textContent = "Edit";
        editButton.addEventListener("click", () => {
            editRecurringTransaction(rule.id);
        });

        const removeButton = document.createElement("button");
        removeButton.className = "remove-recurring";
        removeButton.textContent = "Remove";
        removeButton.addEventListener("click", () => {
            deleteRecurringTransaction(rule.id);
        });

        actions.append(editButton, removeButton);

        item.append(details, actions);
        recurringList.appendChild(item);
    });
}

// ==========================================
// 15. MONTHLY REPORT AND SNAPSHOT
// ==========================================

function getMonthlyTotals(month) {
    const monthlyTransactions = transactions.filter(transaction => {
        return transaction.date.startsWith(month);
    });

    let income = 0;
    let expenses = 0;

    monthlyTransactions.forEach(transaction => {
        if (transaction.type === "income") {
            income += transaction.amount;
        } else {
            expenses += transaction.amount;
        }
    });

    return {
        income,
        expenses,
        net: income - expenses
    };
}

function updateSavingsRate(income, expenses) {
    if (income <= 0) {
        reportSavingsRateElement.textContent = "—";
        reportSavingsRateElement.className = "";
        return;
    }

    const rate = ((income - expenses) / income) * 100;

    reportSavingsRateElement.textContent = `${rate.toFixed(1)}%`;

    reportSavingsRateElement.className = rate >= 0
        ? "income-text"
        : "expense-text";
}

function updateSpendingTrend(currentExpenses, previousExpenses) {
    if (previousExpenses === 0 && currentExpenses === 0) {
        reportSpendingTrendElement.textContent = "No spending";
        reportSpendingTrendElement.className = "";
        return;
    }

    if (previousExpenses === 0 && currentExpenses > 0) {
        reportSpendingTrendElement.textContent = "Spending started";
        reportSpendingTrendElement.className = "expense-text";
        return;
    }

    if (currentExpenses === 0 && previousExpenses > 0) {
        reportSpendingTrendElement.textContent = "100% decrease";
        reportSpendingTrendElement.className = "income-text";
        return;
    }

    const change =
        ((currentExpenses - previousExpenses) / previousExpenses) * 100;

    if (change > 0) {
        reportSpendingTrendElement.textContent =
            `↑ ${change.toFixed(1)}% increase`;

        reportSpendingTrendElement.className = "expense-text";
    } else if (change < 0) {
        reportSpendingTrendElement.textContent =
            `↓ ${Math.abs(change).toFixed(1)}% decrease`;

        reportSpendingTrendElement.className = "income-text";
    } else {
        reportSpendingTrendElement.textContent = "No change";
        reportSpendingTrendElement.className = "";
    }
}

function updateMonthlyReport() {
    const selectedMonth = reportMonthInput.value;

    if (!/^\d{4}-\d{2}$/.test(selectedMonth)) return;

    const monthlyTransactions = transactions.filter(transaction => {
        return transaction.date.startsWith(selectedMonth);
    });

    let income = 0;
    let expenses = 0;
    const spendingByCategory = {};

    monthlyTransactions.forEach(transaction => {
        if (transaction.type === "income") {
            income += transaction.amount;
        } else {
            expenses += transaction.amount;

            spendingByCategory[transaction.category] =
                (spendingByCategory[transaction.category] || 0) +
                transaction.amount;
        }
    });

    const net = income - expenses;

    reportIncomeElement.textContent = formatCurrency(income);
    reportExpensesElement.textContent = formatCurrency(expenses);
    reportNetElement.textContent = formatCurrency(net);

    reportNetElement.className = net >= 0
        ? "income-text"
        : "expense-text";

    updateSavingsRate(income, expenses);

    const previousMonth = getPreviousMonth(selectedMonth);
    const previousTotals = getMonthlyTotals(previousMonth);

    updateSpendingTrend(expenses, previousTotals.expenses);

    const topCategory = Object.entries(spendingByCategory)
        .sort((a, b) => b[1] - a[1])[0];

    if (topCategory) {
        reportTopCategoryElement.textContent = topCategory[0];

        reportTopAmountElement.textContent =
            `${formatCurrency(topCategory[1])} spent in ${topCategory[0]}`;
    } else {
        reportTopCategoryElement.textContent = "No expenses recorded";
        reportTopAmountElement.textContent = "";
    }

    displayReportBudgets(selectedMonth);
}

function displayReportBudgets(month) {
    reportBudgetList.innerHTML = "";

    const entries = Object.entries(budgets);

    if (entries.length === 0) {
        const empty = document.createElement("p");
        empty.className = "empty-message";
        empty.textContent = "You haven't set any budgets yet.";
        reportBudgetList.appendChild(empty);
        return;
    }

    entries.forEach(([category, limit]) => {
        const spent = calculateCategorySpending(category, month);
        const remaining = limit - spent;

        const row = document.createElement("div");
        row.className = "report-budget-row";

        const title = document.createElement("strong");
        title.textContent = category;

        const performance = document.createElement("span");
        performance.textContent = remaining < 0
            ? `${formatCurrency(Math.abs(remaining))} over budget`
            : `${formatCurrency(spent)} / ${formatCurrency(limit)}`;

        row.append(title, performance);
        reportBudgetList.appendChild(row);
    });
}

reportMonthInput.addEventListener("change", updateMonthlyReport);

// ==========================================
// 16. CHARTS
// ==========================================

// ------------------------------------------
// EXPENSES BY CATEGORY
// ------------------------------------------

function updateCategoryChart() {
    const chartTheme = getChartTheme();
    const totals = {};

    transactions.forEach(transaction => {
        if (transaction.type === "expense") {
            totals[transaction.category] =
                (totals[transaction.category] || 0) + transaction.amount;
        }
    });

    if (categoryChart) {
        categoryChart.destroy();
    }

    const labels = Object.keys(totals);
    const values = Object.values(totals);

    categoryChart = new Chart(
        document.getElementById("category-chart"),
        {
            type: "doughnut",

            data: {
                labels: labels.length ? labels : ["No expenses yet"],

                datasets: [{
                    data: values.length ? values : [1],

                    backgroundColor: labels.length
                        ? chartColors
                        : ["#52525B"],

                    borderColor: chartTheme.surface,
                    borderWidth: 4,
                    hoverOffset: 10,
                    borderRadius: 5,
                    spacing: 3
                }]
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: "68%",

                animation: {
                    animateRotate: true,
                    animateScale: true,
                    duration: 700
                },

                interaction: {
                    intersect: false
                },

                layout: {
                    padding: {
                        top: 10,
                        bottom: 10,
                        left: 8,
                        right: 8
                    }
                },

                plugins: {
                    legend: {
                        display: labels.length > 0,
                        position: "bottom",

                        labels: {
                            color: chartTheme.text,
                            padding: 20,
                            usePointStyle: true,
                            pointStyle: "circle",
                            boxWidth: 11,
                            boxHeight: 11,

                            font: {
                                size: 14,
                                weight: "700"
                            }
                        }
                    },

                    tooltip: {
                        enabled: labels.length > 0,
                        backgroundColor: chartTheme.tooltipBackground,
                        titleColor: chartTheme.tooltipText,
                        bodyColor: chartTheme.tooltipText,
                        borderColor: chartTheme.tooltipBorder,
                        borderWidth: 1,
                        padding: 14,
                        cornerRadius: 9,
                        displayColors: true,

                        titleFont: {
                            size: 14,
                            weight: "700"
                        },

                        bodyFont: {
                            size: 13,
                            weight: "600"
                        },

                        callbacks: {
                            label: context =>
                                `${context.label}: ${formatCurrency(context.raw)}`
                        }
                    }
                }
            }
        }
    );
}

// ------------------------------------------
// MONTHLY OVERVIEW
// ------------------------------------------

function updateMonthlyChart() {
    const chartTheme = getChartTheme();
    const months = [];

    for (let i = 5; i >= 0; i--) {
        const date = new Date();
        date.setDate(1);
        date.setMonth(date.getMonth() - i);

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");

        months.push({
            key: `${year}-${month}`,
            label: date.toLocaleDateString("en-KE", {
                month: "short",
                year: "2-digit"
            })
        });
    }

    const incomeData = [];
    const expenseData = [];

    months.forEach(month => {
        let income = 0;
        let expenses = 0;

        transactions.forEach(transaction => {
            if (!transaction.date.startsWith(month.key)) return;

            if (transaction.type === "income") {
                income += transaction.amount;
            } else {
                expenses += transaction.amount;
            }
        });

        incomeData.push(income);
        expenseData.push(expenses);
    });

    if (monthlyChart) {
        monthlyChart.destroy();
    }

    monthlyChart = new Chart(
        document.getElementById("monthly-chart"),
        {
            type: "bar",

            data: {
                labels: months.map(month => month.label),

                datasets: [
                    {
                        label: "Income",
                        data: incomeData,
                        backgroundColor: "#0EA5E9",
                        hoverBackgroundColor: "#38BDF8",
                        borderRadius: 7,
                        borderSkipped: false,
                        maxBarThickness: 38,
                        categoryPercentage: 0.68,
                        barPercentage: 0.82
                    },

                    {
                        label: "Expenses",
                        data: expenseData,
                        backgroundColor: "#F97316",
                        hoverBackgroundColor: "#FB923C",
                        borderRadius: 7,
                        borderSkipped: false,
                        maxBarThickness: 38,
                        categoryPercentage: 0.68,
                        barPercentage: 0.82
                    }
                ]
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,

                animation: {
                    duration: 700
                },

                interaction: {
                    mode: "index",
                    intersect: false
                },

                layout: {
                    padding: {
                        top: 10,
                        right: 12,
                        bottom: 5,
                        left: 5
                    }
                },

                scales: {
                    x: {
                        ticks: {
                            color: chartTheme.text,
                            padding: 10,

                            font: {
                                size: 13,
                                weight: "700"
                            }
                        },

                        grid: {
                            display: false
                        },

                        border: {
                            display: false
                        }
                    },

                    y: {
                        beginAtZero: true,

                        ticks: {
                            color: chartTheme.muted,
                            padding: 10,
                            maxTicksLimit: 6,

                            font: {
                                size: 13,
                                weight: "700"
                            },

                            callback: value => {
                                const compactAmount =
                                    new Intl.NumberFormat("en-KE", {
                                        notation: "compact",
                                        maximumFractionDigits: 1
                                    }).format(value);

                                return `KES ${compactAmount}`;
                            }
                        },

                        grid: {
                            color: chartTheme.grid,
                            drawTicks: false,
                            lineWidth: 1.2,
                            borderDash: [5, 5]
                        },

                        border: {
                            display: false
                        }
                    }
                },

                plugins: {
                    legend: {
                        position: "top",
                        align: "end",

                        labels: {
                            color: chartTheme.text,
                            padding: 20,
                            usePointStyle: true,
                            pointStyle: "circle",
                            boxWidth: 11,
                            boxHeight: 11,

                            font: {
                                size: 14,
                                weight: "700"
                            }
                        }
                    },

                    tooltip: {
                        backgroundColor: chartTheme.tooltipBackground,
                        titleColor: chartTheme.tooltipText,
                        bodyColor: chartTheme.tooltipText,
                        borderColor: chartTheme.tooltipBorder,
                        borderWidth: 1,
                        padding: 14,
                        cornerRadius: 9,

                        titleFont: {
                            size: 14,
                            weight: "700"
                        },

                        bodyFont: {
                            size: 13,
                            weight: "600"
                        },

                        callbacks: {
                            label: context =>
                                `${context.dataset.label}: ${formatCurrency(context.raw)}`
                        }
                    }
                }
            }
        }
    );
}

// ==========================================
// 17. REFRESH DASHBOARD
// ==========================================

function refreshDashboard() {
    updateSummary();
    displayTransactions();
    displayBudgets();
    displayRecurringTransactions();
    updateMonthlyReport();
    updateCategoryChart();
    updateMonthlyChart();
}

// ==========================================
// AUTOMATIC CHART THEME UPDATES
// ==========================================

refreshDashboard();

const chartThemeObserver = new MutationObserver(mutations => {
    const themeChanged = mutations.some(mutation => {
        return mutation.attributeName === "data-theme";
    });

    if (!themeChanged) return;

    updateCategoryChart();
    updateMonthlyChart();
});

chartThemeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"]
});

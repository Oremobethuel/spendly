// ==========================================
// SPENDLY - EDIT TRANSACTION MODAL
// ==========================================

(() => {
    "use strict";

    // --------------------------------------
    // 1. MODAL ELEMENTS
    // --------------------------------------

    const modal = document.getElementById("edit-transaction-modal");
    const form = document.getElementById("edit-transaction-form");

    const descriptionInput = document.getElementById("edit-description");
    const amountInput = document.getElementById("edit-amount");
    const typeInput = document.getElementById("edit-type");
    const categoryInput = document.getElementById("edit-category");
    const paymentMethodInput = document.getElementById("edit-payment-method");
    const dateInput = document.getElementById("edit-date");
    const accountInput = document.getElementById("edit-account");

    const closeButton = document.getElementById("close-edit-modal");
    const cancelButton = document.getElementById("cancel-edit-transaction");

    let editingTransactionId = null;

    // --------------------------------------
    // 2. CHECK REQUIRED ELEMENTS
    // --------------------------------------

    if (
        !modal ||
        !form ||
        !descriptionInput ||
        !amountInput ||
        !typeInput ||
        !categoryInput ||
        !paymentMethodInput ||
        !dateInput ||
        !accountInput ||
        !closeButton ||
        !cancelButton
    ) {
        console.error(
            "Spendly Edit Modal: One or more required HTML elements are missing."
        );

        return;
    }

    // --------------------------------------
    // 3. ACCOUNT OPTIONS
    // --------------------------------------

    function updateEditAccountOptions(selectedAccountId = "") {
        const accounts = getStoredAccounts();

        accountInput.replaceChildren();

        const unassignedOption = document.createElement("option");

        unassignedOption.value = "";
        unassignedOption.textContent = "No account selected";

        accountInput.appendChild(unassignedOption);

        accounts.forEach(account => {
            const option = document.createElement("option");

            option.value = account.id;
            option.textContent = account.name;

            accountInput.appendChild(option);
        });

        const accountExists = accounts.some(account => {
            return account.id === selectedAccountId;
        });

        accountInput.value = accountExists ? selectedAccountId : "";
    }

    // Keep the edit account selector updated when accounts change.
    window.addEventListener("spendly:accounts-updated", () => {
        if (!modal.hidden && editingTransactionId) {
            updateEditAccountOptions(accountInput.value);
        }
    });

    // --------------------------------------
    // 4. OPEN MODAL
    // --------------------------------------

    function openEditModal(transaction) {
        editingTransactionId = transaction.id;

        descriptionInput.value = transaction.description;
        amountInput.value = transaction.amount;
        typeInput.value = transaction.type;
        categoryInput.value = transaction.category;
        paymentMethodInput.value =
            transaction.paymentMethod || "Not specified";
        dateInput.value = transaction.date;

        updateEditAccountOptions(transaction.accountId || "");

        modal.hidden = false;
        document.body.style.overflow = "hidden";

        descriptionInput.focus();
    }

    // --------------------------------------
    // 5. CLOSE MODAL
    // --------------------------------------

    function closeEditModal() {
        modal.hidden = true;
        document.body.style.overflow = "";

        editingTransactionId = null;

        form.reset();
    }

    closeButton.addEventListener("click", closeEditModal);
    cancelButton.addEventListener("click", closeEditModal);

    // Close when the user clicks the dark background.
    modal.addEventListener("click", event => {
        if (event.target === modal) {
            closeEditModal();
        }
    });

    // Close when Escape is pressed.
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !modal.hidden) {
            closeEditModal();
        }
    });

    // --------------------------------------
    // 6. SAVE EDITED TRANSACTION
    // --------------------------------------

    form.addEventListener("submit", event => {
        event.preventDefault();

        if (!editingTransactionId) {
            alert("No transaction is currently being edited.");
            return;
        }

        const transaction = transactions.find(item => {
            return item.id === editingTransactionId;
        });

        if (!transaction) {
            alert("This transaction could not be found.");
            closeEditModal();
            return;
        }

        const description = descriptionInput.value.trim();
        const amount = Number(amountInput.value);
        const type = typeInput.value;
        const category = categoryInput.value;
        const paymentMethod = paymentMethodInput.value;
        const date = dateInput.value;
        const accountId = accountInput.value;

        // Validate description.
        if (!description) {
            alert("Description cannot be empty.");
            descriptionInput.focus();
            return;
        }

        // Validate amount.
        if (!Number.isFinite(amount) || amount <= 0) {
            alert("Enter a valid amount greater than zero.");
            amountInput.focus();
            return;
        }

        // Validate transaction type.
        if (!["income", "expense"].includes(type)) {
            alert("Choose a valid transaction type.");
            typeInput.focus();
            return;
        }

        // Validate category.
        if (!categories.includes(category)) {
            alert("Choose a valid category.");
            categoryInput.focus();
            return;
        }

        // Validate payment method.
        if (!paymentMethods.includes(paymentMethod)) {
            alert("Choose a valid payment method.");
            paymentMethodInput.focus();
            return;
        }

        // Validate date.
        if (!isValidDate(date)) {
            alert("Choose a valid transaction date.");
            dateInput.focus();
            return;
        }

        // Validate account.
        if (
            accountId &&
            !getStoredAccounts().some(account => account.id === accountId)
        ) {
            alert("The selected account could not be found. Please try again.");
            updateEditAccountOptions();
            accountInput.focus();
            return;
        }

        // Update the existing transaction.
        transaction.description = description;
        transaction.amount = amount;
        transaction.type = type;
        transaction.category = category;
        transaction.paymentMethod = paymentMethod;
        transaction.date = date;

        if (accountId) {
            transaction.accountId = accountId;
        } else {
            delete transaction.accountId;
        }

        // Save locally first.
        saveTransactions();
        refreshDashboard();

        // Notify the cloud module only after a successful local save.
        window.dispatchEvent(
            new CustomEvent("spendly:transaction-edited", {
                detail: {
                    transactionId: editingTransactionId
                }
            })
        );

        closeEditModal();

        // Keep the user on the transactions section.
        document.getElementById("transactions").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    });

    // --------------------------------------
    // 7. CONNECT EXISTING EDIT BUTTON
    // --------------------------------------

    window.editTransaction = function (id) {
        const transaction = transactions.find(item => item.id === id);

        if (!transaction) {
            alert("Transaction not found.");
            return;
        }

        openEditModal(transaction);
    };

})();
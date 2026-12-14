
// ==========================================
// SPENDLY - ACCOUNT AMOUNT PRIVACY
// INDEPENDENT DISPLAY-ONLY AMOUNT HIDING
// ==========================================

(() => {
    "use strict";

    const STORAGE_KEY = "spendlyAccountPrivacySettings";
    const OLD_STORAGE_KEY = "spendlyHideAccountAmounts";

    const accountsSection = document.getElementById("accounts");

    if (!accountsSection) {
        console.error("Spendly Privacy: Accounts section not found.");
        return;
    }

    const accountSummary = accountsSection.querySelector(".account-summary");
    const totalBalance = document.getElementById("accounts-total-balance");
    const accountsList = document.getElementById("accounts-list");
    const transfersList = document.getElementById("transfers-list");

    if (!accountSummary || !totalBalance || !accountsList || !transfersList) {
        console.error("Spendly Privacy: Required elements not found.");
        return;
    }

    // --------------------------------------
    // 1. LOAD PRIVACY SETTINGS
    // --------------------------------------

    function loadSettings() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);

            if (saved) {
                const parsed = JSON.parse(saved);

                return {
                    totalHidden: parsed.totalHidden === true,
                    transfersHidden: parsed.transfersHidden === true,
                    accounts:
                        parsed.accounts &&
                        typeof parsed.accounts === "object"
                            ? parsed.accounts
                            : {}
                };
            }

            // Support the previous global privacy setting.
            const oldSetting =
                localStorage.getItem(OLD_STORAGE_KEY) === "true";

            return {
                totalHidden: oldSetting,
                transfersHidden: oldSetting,
                accounts: oldSetting ? { __default: true } : {}
            };

        } catch (error) {
            console.warn("Spendly Privacy: Could not load settings.");

            return {
                totalHidden: false,
                transfersHidden: false,
                accounts: {}
            };
        }
    }

    let settings = loadSettings();

    function saveSettings() {
        try {
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(settings)
            );
        } catch (error) {
            console.warn("Spendly Privacy: Could not save settings.", error);
        }
    }

    // --------------------------------------
    // 2. AMOUNT MASKING
    // --------------------------------------

    const originalText = new WeakMap();
    const lastDisplayedText = new WeakMap();

    function maskMoney(text) {
        return text.replace(
            /KES\s*-?[\d,]+(?:\.\d{1,2})?/gi,
            "KES ••••••"
        );
    }

    function updateAmount(element, hidden) {
        const currentText = element.textContent;

        // Detect fresh values supplied by the accounts module.
        if (
            !lastDisplayedText.has(element) ||
            currentText !== lastDisplayedText.get(element)
        ) {
            originalText.set(element, currentText);
        }

        const actualText = originalText.get(element);

        if (typeof actualText !== "string") {
            return;
        }

        const nextText = hidden
            ? maskMoney(actualText)
            : actualText;

        if (currentText !== nextText) {
            element.textContent = nextText;
        }

        lastDisplayedText.set(element, nextText);
    }

    // --------------------------------------
    // 3. PRIVACY BUTTONS
    // --------------------------------------

    function createPrivacyButton(label) {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "secondary-button account-privacy-toggle";

        button.style.fontSize = "11px";
        button.style.padding = "5px 9px";
        button.style.margin = "6px 0";
        button.style.width = "auto";
        button.style.minWidth = "0";
        button.style.cursor = "pointer";

        button.textContent = label;

        return button;
    }

    function updateButton(button, hidden, subject) {
        const label = hidden
            ? "Show " + subject
            : "Hide " + subject;

        if (button.textContent !== label) {
            button.textContent = label;
        }

        button.setAttribute("aria-pressed", String(hidden));
        button.setAttribute("aria-label", label);
    }

    // --------------------------------------
    // 4. TOTAL BALANCE CONTROL
    // --------------------------------------

    const totalButton = createPrivacyButton("Hide total");

    totalButton.addEventListener("click", () => {
        settings.totalHidden = !settings.totalHidden;

        saveSettings();
        applyPrivacy();
    });

    accountSummary.appendChild(totalButton);

    // --------------------------------------
    // 5. INDIVIDUAL ACCOUNT CONTROLS
    // --------------------------------------

    function getAccountId(card) {
        const editButton = card.querySelector(
            'button[data-action="edit"]'
        );

        return editButton ? editButton.dataset.id : null;
    }

    function isAccountHidden(accountId) {
        if (settings.accounts[accountId] !== undefined) {
            return settings.accounts[accountId] === true;
        }

        return settings.accounts.__default === true;
    }

    function addAccountPrivacyButtons() {
        const cards = accountsList.querySelectorAll(".account-card");

        cards.forEach(card => {
            if (card.querySelector(".account-card-privacy")) {
                return;
            }

            const accountId = getAccountId(card);

            if (!accountId) {
                return;
            }

            const button = createPrivacyButton("Hide amounts");

            button.classList.add("account-card-privacy");
            button.dataset.accountId = accountId;

            button.addEventListener("click", () => {
                settings.accounts[accountId] =
                    !isAccountHidden(accountId);

                saveSettings();
                applyPrivacy();
            });

            const actions = card.querySelector(".account-actions");

            if (actions) {
                actions.appendChild(button);
            } else {
                card.appendChild(button);
            }
        });
    }

    // --------------------------------------
    // 6. TRANSFER HISTORY CONTROL
    // --------------------------------------

    const transferButton = createPrivacyButton("Hide amounts");

    transferButton.addEventListener("click", () => {
        settings.transfersHidden = !settings.transfersHidden;

        saveSettings();
        applyPrivacy();
    });

    transfersList.parentElement.insertBefore(
        transferButton,
        transfersList
    );

    // --------------------------------------
    // 7. APPLY PRIVACY SETTINGS
    // --------------------------------------

    function applyPrivacy() {
        // Total account balance.
        updateAmount(totalBalance, settings.totalHidden);

        updateButton(
            totalButton,
            settings.totalHidden,
            "total"
        );

        // Individual account balances.
        const cards = accountsList.querySelectorAll(".account-card");

        cards.forEach(card => {
            const accountId = getAccountId(card);

            if (!accountId) {
                return;
            }

            const hidden = isAccountHidden(accountId);

            const amounts = card.querySelectorAll(
                ".account-details p"
            );

            amounts.forEach(element => {
                updateAmount(element, hidden);
            });

            const button = card.querySelector(
                ".account-card-privacy"
            );

            if (button) {
                updateButton(button, hidden, "amounts");
            }
        });

        // Transfer history amounts.
        const transferAmounts = transfersList.querySelectorAll(
            ".transfer-amount"
        );

        transferAmounts.forEach(element => {
            updateAmount(element, settings.transfersHidden);
        });

        updateButton(
            transferButton,
            settings.transfersHidden,
            "amounts"
        );
    }

    // --------------------------------------
    // 8. WATCH FOR ACCOUNT / TRANSFER RENDERS
    // --------------------------------------

    // IMPORTANT:
    // Observe direct list changes only.
    // Do not observe descendants or character data.
    // This prevents our own privacy updates from
    // triggering another observer cycle.

    const accountObserver = new MutationObserver(() => {
        addAccountPrivacyButtons();
        applyPrivacy();
    });

    accountObserver.observe(accountsList, {
        childList: true
    });

    const transferObserver = new MutationObserver(() => {
        applyPrivacy();
    });

    transferObserver.observe(transfersList, {
        childList: true
    });

    // --------------------------------------
    // 9. INITIALIZE
    // --------------------------------------

    addAccountPrivacyButtons();
    applyPrivacy();

    console.log(
        "Spendly Privacy: Independent amount controls initialized."
    );

})();

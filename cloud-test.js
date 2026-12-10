// ==========================================
// SPENDLY - CLOUD CONNECTION TEST
// ==========================================

(() => {
    "use strict";

    const cloud = window.spendlyCloud;
    const transactionsCloud = window.spendlyTransactionsCloud;

    if (!cloud || !transactionsCloud) {
        console.error("Spendly Cloud modules are unavailable.");
        return;
    }

    const panel = document.createElement("section");

    panel.className = "section-card";
    panel.id = "spendly-cloud-test";

    panel.innerHTML = `
        <h2>Cloud Connection Test</h2>

        <p>Check Spendly's connection to Supabase.</p>

        <button type="button" id="cloud-test-button">
            Test Cloud Connection
        </button>

        <p id="cloud-test-result" aria-live="polite">
            Not tested yet.
        </p>

        <hr>

        <h3>Transaction Cloud Test</h3>

        <p>Check whether Spendly can read cloud transactions.</p>

        <button type="button" id="cloud-transactions-test-button">
            Test Transaction Reading
        </button>

        <p id="cloud-transactions-result" aria-live="polite">
            Not tested yet.
        </p>
    `;

    const authPanel = document.getElementById("spendly-auth");

    if (authPanel) {
        authPanel.after(panel);
    } else {
        document.body.prepend(panel);
    }

    // --------------------------------------
    // CONNECTION TEST
    // --------------------------------------

    const connectionButton =
        document.getElementById("cloud-test-button");

    const connectionResult =
        document.getElementById("cloud-test-result");

    connectionButton.addEventListener("click", async () => {
        connectionButton.disabled = true;
        connectionResult.textContent = "Testing connection...";

        try {
            const response = await cloud.testConnection();

            if (response.connected) {
                connectionResult.textContent =
                    "SUCCESS: Connected to Supabase as " +
                    response.email;

                connectionResult.style.color = "green";
            } else {
                connectionResult.textContent = response.message;
            }

        } catch (error) {
            connectionResult.textContent =
                "CONNECTION FAILED: " + error.message;

            connectionResult.style.color = "red";
            console.error(error);

        } finally {
            connectionButton.disabled = false;
        }
    });

    // --------------------------------------
    // TRANSACTION READ TEST
    // --------------------------------------

    const transactionsButton =
        document.getElementById(
            "cloud-transactions-test-button"
        );

    const transactionsResult =
        document.getElementById("cloud-transactions-result");

    transactionsButton.addEventListener("click", async () => {
        transactionsButton.disabled = true;

        transactionsResult.textContent =
            "Reading cloud transactions...";

        try {
            const transactions =
                await transactionsCloud.loadTransactions();

            transactionsResult.textContent =
                "SUCCESS: Found " + transactions.length +
                " cloud transaction(s).";

            transactionsResult.style.color = "green";

            console.log(
                "Spendly Cloud Transactions:",
                transactions
            );

        } catch (error) {
            transactionsResult.textContent =
                "READ FAILED: " + error.message;

            transactionsResult.style.color = "red";

            console.error("Transaction Cloud Test:", error);

        } finally {
            transactionsButton.disabled = false;
        }
    });

    console.log("Spendly Cloud Test module loaded.");

})();
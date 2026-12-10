// ==========================================
// SPENDLY - TRANSACTIONS CLOUD MODULE
// ==========================================

(() => {
    "use strict";

    const supabase = window.spendlySupabase;
    const STORAGE_KEY = "spendlyTransactions";

    if (!supabase) {
        console.error("Spendly Cloud: Supabase unavailable.");
        return;
    }

    // --------------------------------------
    // 1. AUTHENTICATION
    // --------------------------------------

    async function getUser() {
        const { data, error } = await supabase.auth.getUser();

        if (error) throw error;

        if (!data.user) {
            throw new Error("Please sign in first.");
        }

        return data.user;
    }

    // --------------------------------------
    // 2. LOCAL DATA
    // --------------------------------------

    function getLocalTransactions() {
        try {
            return JSON.parse(
                localStorage.getItem(STORAGE_KEY) || "[]"
            );
        } catch (error) {
            throw new Error("Could not read local transactions.");
        }
    }

    // --------------------------------------
    // 3. DATABASE CONVERSION
    // --------------------------------------

    function toDatabase(transaction, userId) {
        return {
            id: transaction.id,
            user_id: userId,
            account_id: null,
            recurring_id: null,
            description: transaction.description,
            amount: Number(transaction.amount),
            type: transaction.type,
            category: transaction.category,
            payment_method:
                transaction.paymentMethod || "Not specified",
            transaction_date: transaction.date
        };
    }

    function fromDatabase(record) {
        return {
            id: record.id,
            description: record.description,
            amount: Number(record.amount),
            type: record.type,
            category: record.category,
            date: record.transaction_date,
            paymentMethod:
                record.payment_method || "Not specified"
        };
    }

    // --------------------------------------
    // 4. LOAD CLOUD TRANSACTIONS
    // --------------------------------------

    async function loadTransactions() {
        const user = await getUser();

        const { data, error } = await supabase
            .from("transactions")
            .select("*")
            .eq("user_id", user.id)
            .order("transaction_date", {
                ascending: false
            });

        if (error) throw error;

        return (data || []).map(fromDatabase);
    }

    // --------------------------------------
    // 5. SAVE OR UPDATE TRANSACTION
    // --------------------------------------

    async function saveTransaction(transaction) {
        const user = await getUser();

        const record = toDatabase(transaction, user.id);

        const { data, error } = await supabase
            .from("transactions")
            .upsert(record, {
                onConflict: "id,user_id"
            })
            .select()
            .single();

        if (error) throw error;

        return fromDatabase(data);
    }

    // --------------------------------------
    // 6. DELETE TRANSACTION
    // --------------------------------------

    async function deleteTransaction(transactionId) {
        const user = await getUser();

        const { error: noteError } = await supabase
            .from("transaction_notes")
            .delete()
            .eq("transaction_id", transactionId)
            .eq("user_id", user.id);

        if (noteError) throw noteError;

        const { error } = await supabase
            .from("transactions")
            .delete()
            .eq("id", transactionId)
            .eq("user_id", user.id);

        if (error) throw error;

        return true;
    }

    // --------------------------------------
    // 7. NEW TRANSACTION SYNC
    // --------------------------------------

    const transactionForm =
        document.getElementById("transaction-form");

    if (transactionForm) {
        transactionForm.addEventListener("submit", () => {
            const existingIds = new Set(
                getLocalTransactions().map(item => item.id)
            );

            setTimeout(async () => {
                try {
                    const newTransactions =
                        getLocalTransactions().filter(
                            item => !existingIds.has(item.id)
                        );

                    for (const transaction of newTransactions) {
                        await saveTransaction(transaction);

                        console.log(
                            "Spendly Cloud: New transaction saved.",
                            transaction.id
                        );
                    }
                } catch (error) {
                    console.error(
                        "Spendly Cloud: New transaction save failed.",
                        error
                    );
                }
            }, 0);
        }, true);

        console.log(
            "Spendly Cloud: New transaction saving connected."
        );
    }

    // --------------------------------------
    // 8. EDIT TRANSACTION SYNC
    // --------------------------------------

    window.addEventListener(
        "spendly:transaction-edited",
        async event => {
            const transactionId = event.detail?.transactionId;

            if (!transactionId) return;

            try {
                const transaction = getLocalTransactions().find(
                    item => item.id === transactionId
                );

                if (!transaction) {
                    throw new Error(
                        "Edited transaction not found locally."
                    );
                }

                await saveTransaction(transaction);

                console.log(
                    "Spendly Cloud: Transaction edit saved.",
                    transactionId
                );

            } catch (error) {
                console.error(
                    "Spendly Cloud: Transaction edit failed.",
                    error
                );
            }
        }
    );

    // --------------------------------------
    // 9. EXPOSE CLOUD FUNCTIONS
    // --------------------------------------

    window.spendlyTransactionsCloud = {
        loadTransactions,
        saveTransaction,
        deleteTransaction
    };

    console.log(
        "Spendly Transactions Cloud module initialized."
    );

})();
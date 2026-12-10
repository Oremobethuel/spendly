// ==========================================
// SPENDLY - SUPABASE CLOUD DATA LAYER
// ==========================================

(() => {
    "use strict";

    const supabase = window.spendlySupabase;

    if (!supabase) {
        console.error("Spendly Cloud: Supabase client is unavailable.");
        return;
    }

    const TABLES = [
        "profiles",
        "accounts",
        "transactions",
        "transaction_notes",
        "budgets",
        "recurring_transactions",
        "transfers",
        "savings_goals"
    ];

    // --------------------------------------
    // 1. CURRENT USER
    // --------------------------------------

    async function getCurrentUser() {
        const { data, error } = await supabase.auth.getUser();

        if (error) {
            throw error;
        }

        return data.user || null;
    }

    // --------------------------------------
    // 2. CHECK AUTHENTICATION
    // --------------------------------------

    async function requireUser() {
        const user = await getCurrentUser();

        if (!user) {
            throw new Error("Please sign in before accessing cloud data.");
        }

        return user;
    }

    // --------------------------------------
    // 3. LOAD ONE TABLE
    // --------------------------------------

    async function loadTable(tableName) {
        if (!TABLES.includes(tableName)) {
            throw new Error("Unknown Spendly database table.");
        }

        await requireUser();

        const { data, error } = await supabase
            .from(tableName)
            .select("*");

        if (error) {
            throw error;
        }

        return data || [];
    }

    // --------------------------------------
    // 4. LOAD ALL CLOUD DATA
    // --------------------------------------

    async function loadAll() {
        await requireUser();

        const results = await Promise.all(
            TABLES.map(async (tableName) => {
                const { data, error } = await supabase
                    .from(tableName)
                    .select("*");

                if (error) {
                    throw new Error(
                        `Could not load ${tableName}: ${error.message}`
                    );
                }

                return [tableName, data || []];
            })
        );

        return Object.fromEntries(results);
    }

    // --------------------------------------
    // 5. SAVE RECORDS
    // --------------------------------------

    async function saveRecords(tableName, records) {
        if (!TABLES.includes(tableName)) {
            throw new Error("Unknown Spendly database table.");
        }

        if (!Array.isArray(records) || records.length === 0) {
            throw new Error("No records were provided.");
        }

        const user = await requireUser();

        const preparedRecords = records.map((record) => {
            if (!record || typeof record !== "object") {
                throw new Error("Invalid record supplied.");
            }

            if (tableName === "profiles") {
                return {
                    ...record,
                    id: user.id
                };
            }

            return {
                ...record,
                user_id: user.id
            };
        });

        const { data, error } = await supabase
            .from(tableName)
            .upsert(preparedRecords)
            .select();

        if (error) {
            throw error;
        }

        return data || [];
    }

    // --------------------------------------
    // 6. DELETE RECORD BY ID
    // --------------------------------------

    async function deleteRecord(tableName, recordId) {
        if (!TABLES.includes(tableName)) {
            throw new Error("Unknown Spendly database table.");
        }

        if (tableName === "profiles" ||
            tableName === "transaction_notes") {
            throw new Error(
                "Use the appropriate delete function for this table."
            );
        }

        if (!recordId) {
            throw new Error("A record ID is required.");
        }

        const user = await requireUser();

        const { error } = await supabase
            .from(tableName)
            .delete()
            .eq("id", recordId)
            .eq("user_id", user.id);

        if (error) {
            throw error;
        }

        return true;
    }

    // --------------------------------------
    // 7. DELETE TRANSACTION NOTE
    // --------------------------------------

    async function deleteTransactionNote(transactionId) {
        if (!transactionId) {
            throw new Error("A transaction ID is required.");
        }

        const user = await requireUser();

        const { error } = await supabase
            .from("transaction_notes")
            .delete()
            .eq("transaction_id", transactionId)
            .eq("user_id", user.id);

        if (error) {
            throw error;
        }

        return true;
    }

    // --------------------------------------
    // 8. CONNECTION CHECK
    // --------------------------------------

    async function testConnection() {
        const user = await getCurrentUser();

        if (!user) {
            return {
                connected: false,
                message: "No authenticated user found."
            };
        }

        const { error } = await supabase
            .from("profiles")
            .select("id")
            .eq("id", user.id)
            .maybeSingle();

        if (error) {
            throw error;
        }

        return {
            connected: true,
            email: user.email,
            userId: user.id
        };
    }

    // --------------------------------------
    // 9. EXPOSE CLOUD DATA FUNCTIONS
    // --------------------------------------

    window.spendlyCloud = {
        getCurrentUser,
        loadTable,
        loadAll,
        saveRecords,
        deleteRecord,
        deleteTransactionNote,
        testConnection
    };

    console.log("Spendly Cloud: Data layer initialized.");

})();

// ==========================================
// SPENDLY - TRANSACTIONS CLOUD MODULE
// SAFE MIGRATION + CLOUD SYNCHRONIZATION
// ==========================================

(() => {
    "use strict";

    const supabase = window.spendlySupabase;

    const STORAGE_KEY = "spendlyTransactions";
    const LOCAL_BACKUP_KEY = "spendlyLocalTransactionsBackup";

    if (!supabase) {
        console.error("Spendly Cloud: Supabase unavailable.");
        return;
    }

    let activeUserId = null;
    let loadingUserId = null;
    let authGeneration = 0;

    let isApplyingCloudData = false;
    let knownCloudIds = new Set();

    let syncTimer = null;
    let refreshTimer = null;

    let syncQueue = Promise.resolve();
    let realtimeChannel = null;

    // ==========================================
    // 1. AUTHENTICATION
    // ==========================================

    async function getUser() {
        const { data, error } = await supabase.auth.getUser();

        if (error) throw error;

        if (!data.user) {
            throw new Error("Please sign in first.");
        }

        return data.user;
    }

    // ==========================================
    // 2. LOCAL DATA AND BACKUP
    // ==========================================

    function readLocalTransactions() {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);

            if (!stored) return [];

            const parsed = JSON.parse(stored);

            if (!Array.isArray(parsed)) {
                throw new Error("Local transactions are not an array.");
            }

            return parsed;

        } catch (error) {
            console.error(
                "Spendly Cloud: Could not read local transactions.",
                error
            );

            throw error;
        }
    }

    function preserveLocalTransactions() {
        if (localStorage.getItem(LOCAL_BACKUP_KEY) !== null) {
            return;
        }

        const localData = localStorage.getItem(STORAGE_KEY) || "[]";

        localStorage.setItem(LOCAL_BACKUP_KEY, localData);

        console.log(
            "Spendly Cloud: Local transactions backed up."
        );
    }

    function restoreLocalTransactions() {
        const backup = localStorage.getItem(LOCAL_BACKUP_KEY);

        if (backup === null) return;

        try {
            const restored = JSON.parse(backup);

            if (!Array.isArray(restored)) {
                throw new Error("Invalid local transaction backup.");
            }

            transactions = restored;

            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(restored)
            );

            localStorage.removeItem(LOCAL_BACKUP_KEY);

            knownCloudIds.clear();

            refreshDashboard();

            window.dispatchEvent(
                new CustomEvent("spendly:transactions-updated")
            );

            console.log(
                "Spendly Cloud: Original local transactions restored."
            );

        } catch (error) {
            console.error(
                "Spendly Cloud: Could not restore local transactions.",
                error
            );
        }
    }

    // ==========================================
    // 3. VALIDATE TRANSACTIONS
    // ==========================================

    function isValidTransaction(transaction) {
        if (!transaction || typeof transaction !== "object") {
            return false;
        }

        const amount = Number(transaction.amount);

        return Boolean(
            transaction.id &&
            typeof transaction.description === "string" &&
            transaction.description.trim() &&
            Number.isFinite(amount) &&
            amount > 0 &&
            ["income", "expense"].includes(transaction.type) &&
            typeof transaction.category === "string" &&
            transaction.category.trim() &&
            transaction.date
        );
    }

    // ==========================================
    // 4. DATABASE CONVERSION
    // ==========================================

    function toDatabase(transaction, userId) {
        if (!isValidTransaction(transaction)) {
            throw new Error(
                `Invalid transaction data: ${transaction?.id || "Unknown ID"}`
            );
        }

        return {
            id: transaction.id,
            user_id: userId,

            account_id: transaction.accountId || null,
            recurring_id: transaction.recurringId || null,

            description: transaction.description.trim(),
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
                record.payment_method || "Not specified",

            accountId: record.account_id || null,
            recurringId: record.recurring_id || null
        };
    }

    // ==========================================
    // 5. LOAD CLOUD TRANSACTIONS
    // ==========================================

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

    // ==========================================
    // 6. SAVE OR UPDATE ONE TRANSACTION
    // ==========================================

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

        knownCloudIds.add(transaction.id);

        return fromDatabase(data);
    }

    // ==========================================
    // 7. DELETE ONE CLOUD TRANSACTION
    // ==========================================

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

        knownCloudIds.delete(transactionId);

        return true;
    }

    // ==========================================
    // 8. SAFE INITIAL MIGRATION
    // ==========================================

    async function migrateLocalTransactions(
        localTransactions,
        cloudTransactions,
        userId
    ) {
        const cloudIds = new Set(
            cloudTransactions.map(item => item.id)
        );

        const migrated = [];
        const skipped = [];

        // Remove duplicate local IDs without changing
        // the original localStorage data.
        const uniqueLocal = [];
        const seenLocalIds = new Set();

        for (const transaction of localTransactions) {
            if (!transaction?.id) {
                skipped.push(transaction);
                continue;
            }

            if (seenLocalIds.has(transaction.id)) {
                continue;
            }

            seenLocalIds.add(transaction.id);
            uniqueLocal.push(transaction);
        }

        for (const transaction of uniqueLocal) {
            // Cloud copy wins when the same ID exists.
            if (cloudIds.has(transaction.id)) {
                continue;
            }

            if (!isValidTransaction(transaction)) {
                skipped.push(transaction);
                continue;
            }

            const record = toDatabase(transaction, userId);

            const { data, error } = await supabase
                .from("transactions")
                .upsert(record, {
                    onConflict: "id,user_id"
                })
                .select()
                .single();

            if (error) {
                console.error(
                    "Spendly Cloud: Migration failed for transaction:",
                    transaction.id,
                    error
                );

                throw error;
            }

            const savedTransaction = fromDatabase(data);

            migrated.push(savedTransaction);
            cloudIds.add(savedTransaction.id);
        }

        if (skipped.length > 0) {
            console.warn(
                "Spendly Cloud: Some local transactions could not be migrated.",
                skipped
            );
        }

        console.log(
            "Spendly Cloud: Local migration completed.",
            {
                uploaded: migrated.length,
                alreadyInCloud: cloudTransactions.length,
                skipped: skipped.length
            }
        );

        return migrated;
    }

    // ==========================================
    // 9. MERGE LOCAL AND CLOUD DATA
    // ==========================================

    function mergeTransactions(
        cloudTransactions,
        localTransactions
    ) {
        const merged = new Map();

        // Cloud data takes priority for matching IDs.
        for (const transaction of cloudTransactions) {
            merged.set(transaction.id, transaction);
        }

        // Keep local-only records so they are not lost.
        for (const transaction of localTransactions) {
            if (
                transaction?.id &&
                !merged.has(transaction.id)
            ) {
                merged.set(transaction.id, transaction);
            }
        }

        return [...merged.values()].sort((a, b) => {
            return new Date(b.date) - new Date(a.date);
        });
    }

    // ==========================================
    // 10. APPLY TRANSACTIONS TO MAIN APP
    // ==========================================

    function applyTransactions(items, cloudIds) {
        isApplyingCloudData = true;

        try {
            transactions = items;

            knownCloudIds = new Set(cloudIds);

            saveTransactions();

            refreshDashboard();

            console.log(
                "Spendly Cloud: Transactions applied to dashboard.",
                items.length
            );

        } finally {
            isApplyingCloudData = false;
        }
    }

    // ==========================================
    // 11. SYNCHRONIZE LOCAL CHANGES
    // ==========================================

    async function synchronizeTransactions() {
        if (!activeUserId || isApplyingCloudData) return;

        const user = await getUser();

        if (user.id !== activeUserId) return;

        const localTransactions = [...transactions];

        const localIds = new Set(
            localTransactions.map(item => item.id)
        );

        const successfullySaved = new Set();

        for (const transaction of localTransactions) {
            if (!isValidTransaction(transaction)) {
                console.warn(
                    "Spendly Cloud: Skipping invalid transaction.",
                    transaction
                );

                continue;
            }

            const record = toDatabase(transaction, user.id);

            const { error } = await supabase
                .from("transactions")
                .upsert(record, {
                    onConflict: "id,user_id"
                });

            if (error) throw error;

            successfullySaved.add(transaction.id);
        }

        // Only delete records previously known to exist
        // in the cloud and now absent locally.
        const deletedIds = [...knownCloudIds].filter(
            id => !localIds.has(id)
        );

        for (const transactionId of deletedIds) {
            await deleteTransaction(transactionId);
        }

        knownCloudIds = new Set([
            ...successfullySaved
        ]);

        console.log(
            "Spendly Cloud: Transaction synchronization completed."
        );
    }

    function scheduleSynchronization() {
        if (!activeUserId || isApplyingCloudData) return;

        clearTimeout(syncTimer);

        syncTimer = setTimeout(() => {
            syncTimer = null;

            syncQueue = syncQueue
                .then(synchronizeTransactions)
                .catch(error => {
                    console.error(
                        "Spendly Cloud: Synchronization failed.",
                        error
                    );
                });
        }, 500);
    }

    // ==========================================
    // 12. REFRESH FROM CLOUD
    // ==========================================

    async function refreshFromCloud() {
        if (!activeUserId || isApplyingCloudData) return;

        const user = await getUser();

        if (user.id !== activeUserId) return;

        const cloudTransactions = await loadTransactions();

        if (user.id !== activeUserId) return;

        const cloudIds = new Set(
            cloudTransactions.map(item => item.id)
        );

        const localTransactions = [...transactions];

        const merged = mergeTransactions(
            cloudTransactions,
            localTransactions
        );

        applyTransactions(merged, cloudIds);

        console.log(
            "Spendly Cloud: Cloud refresh completed."
        );
    }

    function scheduleCloudRefresh() {
        if (!activeUserId || isApplyingCloudData) return;

        clearTimeout(refreshTimer);

        refreshTimer = setTimeout(() => {
            refreshTimer = null;

            syncQueue = syncQueue
                .then(async () => {
                    if (syncTimer) {
                        scheduleCloudRefresh();
                        return;
                    }

                    await refreshFromCloud();
                })
                .catch(error => {
                    console.error(
                        "Spendly Cloud: Refresh failed.",
                        error
                    );
                });
        }, 800);
    }

    // ==========================================
    // 13. SUPABASE REALTIME
    // ==========================================

    function stopRealtimeListener() {
        if (!realtimeChannel) return;

        supabase.removeChannel(realtimeChannel);

        realtimeChannel = null;
    }

    function startRealtimeListener(userId) {
        stopRealtimeListener();

        realtimeChannel = supabase
            .channel(`spendly-transactions-${userId}`)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "transactions",
                    filter: `user_id=eq.${userId}`
                },
                payload => {
                    console.log(
                        "Spendly Cloud: Remote transaction change detected.",
                        payload.eventType
                    );

                    scheduleCloudRefresh();
                }
            )
            .subscribe(status => {
                console.log(
                    "Spendly Cloud: Realtime status:",
                    status
                );
            });
    }

    // ==========================================
    // 14. AUTHENTICATION CHANGES
    // ==========================================

    async function handleAuthentication(user) {
        const nextUserId = user?.id || null;

        if (
            nextUserId === activeUserId ||
            nextUserId === loadingUserId
        ) {
            return;
        }

        const generation = ++authGeneration;

        clearTimeout(syncTimer);
        clearTimeout(refreshTimer);

        syncTimer = null;
        refreshTimer = null;

        stopRealtimeListener();

        if (!nextUserId) {
            activeUserId = null;
            loadingUserId = null;

            knownCloudIds.clear();

            restoreLocalTransactions();

            console.log(
                "Spendly Cloud: Signed out."
            );

            return;
        }

        loadingUserId = nextUserId;

        try {
            // Back up local data before doing anything.
            preserveLocalTransactions();

            const user = await getUser();

            if (
                generation !== authGeneration ||
                user.id !== nextUserId
            ) {
                return;
            }

            const localTransactions = readLocalTransactions();

            const cloudTransactions = await loadTransactions();

            if (generation !== authGeneration) return;

            // Upload local-only records first.
            await migrateLocalTransactions(
                localTransactions,
                cloudTransactions,
                nextUserId
            );

            if (generation !== authGeneration) return;

            // Fetch the final cloud state after migration.
            const finalCloudTransactions =
                await loadTransactions();

            if (generation !== authGeneration) return;

            const cloudIds = new Set(
                finalCloudTransactions.map(item => item.id)
            );

            const merged = mergeTransactions(
                finalCloudTransactions,
                localTransactions
            );

            activeUserId = nextUserId;
            loadingUserId = null;

            applyTransactions(merged, cloudIds);

            startRealtimeListener(nextUserId);

            console.log(
                "Spendly Cloud: User transactions loaded and migrated.",
                {
                    cloud: finalCloudTransactions.length,
                    dashboard: merged.length
                }
            );

        } catch (error) {
            if (generation === authGeneration) {
                loadingUserId = null;

                // Keep original local data visible.
                console.error(
                    "Spendly Cloud: Initial migration failed. Local data was preserved.",
                    error
                );
            }
        }
    }

    // ==========================================
    // 15. AUTHENTICATION EVENTS
    // ==========================================

    window.addEventListener(
        "spendly:auth-changed",
        event => {
            const user =
                event.detail?.user ||
                event.detail?.session?.user ||
                null;

            handleAuthentication(user);
        }
    );

    async function initializeAuthentication() {
        try {
            const { data, error } =
                await supabase.auth.getSession();

            if (error) throw error;

            await handleAuthentication(
                data.session?.user || null
            );

        } catch (error) {
            console.error(
                "Spendly Cloud: Authentication check failed.",
                error
            );
        }
    }

    // ==========================================
    // 16. LOCAL TRANSACTION EVENTS
    // ==========================================

    window.addEventListener(
        "spendly:transactions-updated",
        () => {
            scheduleSynchronization();
        }
    );

    // ==========================================
    // 17. REFRESH WHEN APP BECOMES ACTIVE
    // ==========================================

    document.addEventListener(
        "visibilitychange",
        () => {
            if (document.visibilityState === "visible") {
                scheduleCloudRefresh();
            }
        }
    );

    window.addEventListener(
        "focus",
        scheduleCloudRefresh
    );

    window.addEventListener(
        "online",
        scheduleCloudRefresh
    );

    // ==========================================
    // 18. PUBLIC CLOUD API
    // ==========================================

    window.spendlyTransactionsCloud = {
        loadTransactions,
        saveTransaction,
        deleteTransaction,
        refreshFromCloud
    };

    console.log(
        "Spendly Transactions Cloud module initialized."
    );

    initializeAuthentication();

})();

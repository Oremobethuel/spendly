
// ==========================================
// SPENDLY - TRANSACTIONS CLOUD MODULE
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
    // 2. LOCAL TRANSACTION BACKUP
    // --------------------------------------

    function preserveLocalTransactions() {
        if (localStorage.getItem(LOCAL_BACKUP_KEY) !== null) {
            return;
        }

        const localData = localStorage.getItem(STORAGE_KEY) || "[]";

        localStorage.setItem(LOCAL_BACKUP_KEY, localData);

        console.log("Spendly Cloud: Local transactions backed up.");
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

            console.log("Spendly Cloud: Local transactions restored.");

        } catch (error) {
            console.error(
                "Spendly Cloud: Could not restore local transactions.",
                error
            );
        }
    }

    // --------------------------------------
    // 3. DATABASE CONVERSION
    // --------------------------------------

    function toDatabase(transaction, userId) {
        return {
            id: transaction.id,
            user_id: userId,

            account_id: transaction.accountId || null,

            // Preserve recurring transaction relationships.
            recurring_id: transaction.recurringId || null,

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
                record.payment_method || "Not specified",

            accountId: record.account_id || null,

            // Restore recurring transaction relationships.
            recurringId: record.recurring_id || null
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
    // 5. SAVE OR UPDATE ONE TRANSACTION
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

        knownCloudIds.add(transaction.id);

        return fromDatabase(data);
    }

    // --------------------------------------
    // 6. DELETE ONE CLOUD TRANSACTION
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

        knownCloudIds.delete(transactionId);

        return true;
    }

    // --------------------------------------
    // 7. APPLY CLOUD DATA TO THE MAIN APP
    // --------------------------------------

    function applyCloudTransactions(cloudTransactions) {
        isApplyingCloudData = true;

        try {
            transactions = cloudTransactions;

            knownCloudIds = new Set(
                cloudTransactions.map(item => item.id)
            );

            saveTransactions();
            refreshDashboard();

            console.log(
                "Spendly Cloud: Cloud transactions loaded into Spendly.",
                cloudTransactions.length
            );

        } finally {
            isApplyingCloudData = false;
        }
    }

    // --------------------------------------
    // 8. SYNCHRONIZE LOCAL CHANGES TO CLOUD
    // --------------------------------------

    async function synchronizeTransactions() {
        if (!activeUserId || isApplyingCloudData) return;

        const user = await getUser();

        if (user.id !== activeUserId) return;

        const localTransactions = [...transactions];

        const localIds = new Set(
            localTransactions.map(item => item.id)
        );

        // Save or update local transactions.
        for (const transaction of localTransactions) {
            const record = toDatabase(transaction, user.id);

            const { error } = await supabase
                .from("transactions")
                .upsert(record, {
                    onConflict: "id,user_id"
                });

            if (error) throw error;
        }

        // Delete cloud records removed locally.
        const deletedIds = [...knownCloudIds].filter(
            id => !localIds.has(id)
        );

        for (const transactionId of deletedIds) {
            await deleteTransaction(transactionId);
        }

        knownCloudIds = localIds;

        console.log(
            "Spendly Cloud: Transaction changes synchronized."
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
        }, 350);
    }

    // --------------------------------------
    // 9. REFRESH FROM CLOUD
    // --------------------------------------

    async function refreshFromCloud() {
        if (!activeUserId || isApplyingCloudData) return;

        const user = await getUser();

        if (user.id !== activeUserId) return;

        const cloudTransactions = await loadTransactions();

        if (user.id !== activeUserId) return;

        applyCloudTransactions(cloudTransactions);

        console.log(
            "Spendly Cloud: Transactions refreshed from cloud."
        );
    }

    function scheduleCloudRefresh() {
        if (!activeUserId || isApplyingCloudData) return;

        clearTimeout(refreshTimer);

        refreshTimer = setTimeout(() => {
            refreshTimer = null;

            syncQueue = syncQueue
                .then(async () => {
                    // Let pending local changes sync first.
                    if (syncTimer) {
                        scheduleCloudRefresh();
                        return;
                    }

                    await refreshFromCloud();
                })
                .catch(error => {
                    console.error(
                        "Spendly Cloud: Cloud refresh failed.",
                        error
                    );
                });
        }, 700);
    }

    // --------------------------------------
    // 10. SUPABASE REALTIME LISTENER
    // --------------------------------------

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
                    table: "transactions"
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

    // --------------------------------------
    // 11. HANDLE SIGN-IN AND SIGN-OUT
    // --------------------------------------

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

        stopRealtimeListener();

        if (!nextUserId) {
            activeUserId = null;
            loadingUserId = null;

            knownCloudIds.clear();

            restoreLocalTransactions();

            console.log(
                "Spendly Cloud: Signed out. Local data restored."
            );

            return;
        }

        loadingUserId = nextUserId;

        try {
            preserveLocalTransactions();

            const cloudTransactions = await loadTransactions();

            if (generation !== authGeneration) return;

            activeUserId = nextUserId;
            loadingUserId = null;

            applyCloudTransactions(cloudTransactions);

            startRealtimeListener(nextUserId);

            console.log(
                "Spendly Cloud: Signed in and synchronized.",
                nextUserId
            );

        } catch (error) {
            if (generation === authGeneration) {
                loadingUserId = null;

                console.error(
                    "Spendly Cloud: Could not load transactions.",
                    error
                );
            }
        }
    }

    // --------------------------------------
    // 12. AUTHENTICATION EVENTS
    // --------------------------------------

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

    // --------------------------------------
    // 13. LOCAL TRANSACTION EVENTS
    // --------------------------------------

    window.addEventListener(
        "spendly:transactions-updated",
        () => {
            scheduleSynchronization();
        }
    );

    // --------------------------------------
    // 14. REFRESH WHEN APP BECOMES ACTIVE
    // --------------------------------------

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
        () => {
            scheduleCloudRefresh();
        }
    );

    window.addEventListener(
        "online",
        () => {
            scheduleCloudRefresh();
        }
    );

    // --------------------------------------
    // 15. EXPOSE CLOUD FUNCTIONS
    // --------------------------------------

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

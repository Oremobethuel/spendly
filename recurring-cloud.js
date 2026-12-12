
 // ==========================================
 // SPENDLY - RECURRING TRANSACTIONS CLOUD SYNC
 // ==========================================

(() => {
    "use strict";

    const supabase = window.spendlySupabase;
    const STORAGE_KEY = "spendlyRecurring";
    const BACKUP_PREFIX = "spendlyLocalRecurringBackup_";

    if (!supabase) {
        console.error("Spendly Recurring Cloud: Supabase client unavailable.");
        return;
    }

    let currentUserId = null;
    let isApplyingCloudData = false;
    let isSyncing = false;
    let syncAgain = false;
    let syncTimer = null;
    let originalSaveFunction = null;

    // Access the existing top-level let in script.js.
    function getRecurringRules() {
        return typeof recurringTransactions !== "undefined"
            && Array.isArray(recurringTransactions)
            ? recurringTransactions
            : [];
    }

    function saveLocally() {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(getRecurringRules())
        );
    }

    function getAnchorDay(rule) {
        const value = Number(rule.anchorDay);

        if (Number.isInteger(value) && value >= 1 && value <= 31) {
            return value;
        }

        const day = Number(
            String(rule.nextDueDate || "").slice(8, 10)
        );

        return day >= 1 && day <= 31 ? day : 1;
    }

    function toDatabase(rule, userId) {
        return {
            id: rule.id,
            user_id: userId,
            description: rule.description,
            amount: Number(rule.amount),
            type: rule.type,
            category: rule.category,
            frequency: rule.frequency,
            next_due_date: rule.nextDueDate,
            anchor_day: getAnchorDay(rule),
            payment_method: rule.paymentMethod || "Not specified",
            account_id: rule.accountId || null
        };
    }

    function fromDatabase(record) {
        return {
            id: record.id,
            description: record.description,
            amount: Number(record.amount),
            type: record.type,
            category: record.category,
            frequency: record.frequency,
            nextDueDate: record.next_due_date,
            anchorDay: record.anchor_day || 1,
            paymentMethod: record.payment_method || "Not specified",
            accountId: record.account_id || null
        };
    }

    function refreshRecurringDisplay() {
        if (typeof displayRecurringTransactions === "function") {
            displayRecurringTransactions();
        }
    }

    function backupLocalRules(userId) {
        const key = BACKUP_PREFIX + userId;

        if (!localStorage.getItem(key)) {
            localStorage.setItem(
                key,
                JSON.stringify(getRecurringRules())
            );
        }
    }

    function restoreLocalRules(userId) {
        const backup = localStorage.getItem(
            BACKUP_PREFIX + userId
        );

        if (!backup) return;

        try {
            const parsed = JSON.parse(backup);

            if (Array.isArray(parsed)) {
                recurringTransactions = parsed;
                saveLocally();
                refreshRecurringDisplay();
            }
        } catch (error) {
            console.error(
                "Spendly Recurring Cloud: Local restore failed.",
                error
            );
        }
    }

    async function uploadRules(userId, rules) {
        if (!rules.length) return;

        const rows = rules.map(rule => toDatabase(rule, userId));

        const { error } = await supabase
            .from("recurring_transactions")
            .upsert(rows, {
                onConflict: "id,user_id"
            });

        if (error) throw error;
    }

    async function removeDeletedRules(userId, rules) {
        const { data, error } = await supabase
            .from("recurring_transactions")
            .select("id")
            .eq("user_id", userId);

        if (error) throw error;

        const localIds = new Set(rules.map(rule => rule.id));

        const deletedIds = (data || [])
            .map(record => record.id)
            .filter(id => !localIds.has(id));

        for (const id of deletedIds) {
            const { error: deleteError } = await supabase
                .from("recurring_transactions")
                .delete()
                .eq("id", id)
                .eq("user_id", userId);

            if (deleteError) throw deleteError;
        }
    }

    async function syncRules() {
        if (!currentUserId || isApplyingCloudData) return;

        if (isSyncing) {
            syncAgain = true;
            return;
        }

        isSyncing = true;

        try {
            const userId = currentUserId;
            const rules = getRecurringRules();

            await uploadRules(userId, rules);
            await removeDeletedRules(userId, rules);

            console.log(
                "Spendly Recurring Cloud: Rules synchronized.",
                rules.length
            );
        } catch (error) {
            console.error(
                "Spendly Recurring Cloud: Synchronization failed.",
                error
            );
        } finally {
            isSyncing = false;

            if (syncAgain) {
                syncAgain = false;
                scheduleSync();
            }
        }
    }

    function scheduleSync() {
        if (!currentUserId || isApplyingCloudData) return;

        clearTimeout(syncTimer);

        syncTimer = setTimeout(syncRules, 500);
    }

    async function loadCloudRules(userId) {
        const { data, error } = await supabase
            .from("recurring_transactions")
            .select("*")
            .eq("user_id", userId);

        if (error) throw error;

        const cloudRules = (data || []).map(fromDatabase);

        isApplyingCloudData = true;

        try {
            if (cloudRules.length > 0) {
                recurringTransactions = cloudRules;
                saveLocally();

                console.log(
                    "Spendly Recurring Cloud: Loaded cloud rules.",
                    cloudRules.length
                );
            } else {
                const localRules = getRecurringRules();

                if (localRules.length > 0) {
                    await uploadRules(userId, localRules);

                    console.log(
                        "Spendly Recurring Cloud: Uploaded existing local rules.",
                        localRules.length
                    );
                }
            }

            refreshRecurringDisplay();

            if (typeof processDueRecurringTransactions === "function") {
                processDueRecurringTransactions();
            }
        } finally {
            isApplyingCloudData = false;
        }
    }

    async function handleSignIn(user) {
        if (!user || !user.id || currentUserId === user.id) return;

        currentUserId = user.id;
        backupLocalRules(user.id);

        try {
            await loadCloudRules(user.id);

            console.log(
                "Spendly Recurring Cloud: Signed in and synchronized.",
                user.id
            );
        } catch (error) {
            console.error(
                "Spendly Recurring Cloud: Initial load failed.",
                error
            );
        }
    }

    function handleSignOut() {
        const previousUserId = currentUserId;
        currentUserId = null;

        clearTimeout(syncTimer);

        if (previousUserId) {
            restoreLocalRules(previousUserId);
        }
    }

    function installSaveHook() {
        if (typeof window.saveRecurringTransactions !== "function") {
            console.error(
                "Spendly Recurring Cloud: saveRecurringTransactions() was not found."
            );
            return;
        }

        if (window.saveRecurringTransactions.__spendlyCloudHook) {
            return;
        }

        originalSaveFunction = window.saveRecurringTransactions;

        function wrappedSave(...args) {
            const result = originalSaveFunction.apply(this, args);

            if (!isApplyingCloudData) {
                scheduleSync();
            }

            return result;
        }

        wrappedSave.__spendlyCloudHook = true;
        window.saveRecurringTransactions = wrappedSave;
    }

    async function initialize() {
        installSaveHook();

        const { data, error } = await supabase.auth.getSession();

        if (error) {
            console.error(
                "Spendly Recurring Cloud: Session check failed.",
                error
            );
            return;
        }

        if (data.session && data.session.user) {
            await handleSignIn(data.session.user);
        }

        supabase.auth.onAuthStateChange((event, session) => {
            if (session && session.user) {
                handleSignIn(session.user);
            } else if (event === "SIGNED_OUT") {
                handleSignOut();
            }
        });
    }

    window.spendlyRecurringCloud = {
        sync: syncRules,
        reload: async function () {
            if (currentUserId) {
                await loadCloudRules(currentUserId);
            }
        }
    };

    initialize();

    console.log("Spendly Recurring Cloud module loaded.");
})();

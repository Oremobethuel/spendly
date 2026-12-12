
// ==========================================
// SPENDLY - BUDGETS CLOUD SYNC
// ==========================================

(() => {
    "use strict";

    const supabase = window.spendlySupabase;
    const STORAGE_KEY = "spendlyBudgets";
    const BACKUP_PREFIX = "spendlyLocalBudgetsBackup_";

    if (!supabase) {
        console.error("Spendly Budgets Cloud: Supabase client unavailable.");
        return;
    }

    let currentUserId = null;
    let isApplyingCloudData = false;
    let isSyncing = false;
    let syncAgain = false;
    let syncTimer = null;
    let originalSaveFunction = null;

    function getBudgets() {
        return typeof budgets !== "undefined" &&
            budgets &&
            typeof budgets === "object" &&
            !Array.isArray(budgets)
            ? budgets
            : {};
    }

    function saveLocally() {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(getBudgets())
        );
    }

    function refreshBudgetDisplay() {
        if (typeof displayBudgets === "function") {
            displayBudgets();
        }

        if (typeof updateMonthlyReport === "function") {
            updateMonthlyReport();
        }
    }

    // Supabase budget_month is a DATE column.
    // Store the first day of the month.
    function getCurrentBudgetMonth() {
        if (typeof getCurrentMonth === "function") {
            return getCurrentMonth() + "-01";
        }

        const today = new Date();

        return [
            today.getFullYear(),
            String(today.getMonth() + 1).padStart(2, "0"),
            "01"
        ].join("-");
    }

    function backupLocalBudgets(userId) {
        const key = BACKUP_PREFIX + userId;

        if (!localStorage.getItem(key)) {
            localStorage.setItem(
                key,
                JSON.stringify(getBudgets())
            );
        }
    }

    function restoreLocalBudgets(userId) {
        const backup = localStorage.getItem(
            BACKUP_PREFIX + userId
        );

        if (!backup) return;

        try {
            const parsed = JSON.parse(backup);

            if (
                parsed &&
                typeof parsed === "object" &&
                !Array.isArray(parsed)
            ) {
                budgets = parsed;
                saveLocally();
                refreshBudgetDisplay();
            }
        } catch (error) {
            console.error(
                "Spendly Budgets Cloud: Local restore failed.",
                error
            );
        }
    }

    function createDatabaseRow(category, amount, userId, month) {
        return {
            id: crypto.randomUUID(),
            user_id: userId,
            category,
            amount: Number(amount),
            budget_month: month
        };
    }

    async function loadCloudBudgets(userId) {
        const month = getCurrentBudgetMonth();

        const { data, error } = await supabase
            .from("budgets")
            .select("*")
            .eq("user_id", userId)
            .eq("budget_month", month);

        if (error) throw error;

        const cloudRows = data || [];

        isApplyingCloudData = true;

        try {
            if (cloudRows.length > 0) {
                const cloudBudgets = {};

                cloudRows.forEach(row => {
                    const amount = Number(row.amount);

                    if (
                        typeof row.category === "string" &&
                        Number.isFinite(amount) &&
                        amount > 0
                    ) {
                        cloudBudgets[row.category] = amount;
                    }
                });

                budgets = cloudBudgets;
                saveLocally();

                console.log(
                    "Spendly Budgets Cloud: Loaded cloud budgets.",
                    cloudRows.length
                );
            } else {
                const localBudgets = getBudgets();
                const entries = Object.entries(localBudgets);

                if (entries.length > 0) {
                    await uploadBudgets(userId, localBudgets, month);

                    console.log(
                        "Spendly Budgets Cloud: Uploaded existing local budgets.",
                        entries.length
                    );
                }
            }

            refreshBudgetDisplay();
        } finally {
            isApplyingCloudData = false;
        }
    }

    async function uploadBudgets(userId, localBudgets, month) {
        const { data, error } = await supabase
            .from("budgets")
            .select("id, category")
            .eq("user_id", userId)
            .eq("budget_month", month);

        if (error) throw error;

        const cloudRows = data || [];
        const localEntries = Object.entries(localBudgets);

        const localCategories = new Set(
            localEntries.map(([category]) => category)
        );

        for (const [category, amount] of localEntries) {
            const existing = cloudRows.find(
                row => row.category === category
            );

            if (existing) {
                const { error: updateError } = await supabase
                    .from("budgets")
                    .update({
                        amount: Number(amount)
                    })
                    .eq("id", existing.id)
                    .eq("user_id", userId);

                if (updateError) throw updateError;
            } else {
                const newRow = createDatabaseRow(
                    category,
                    amount,
                    userId,
                    month
                );

                const { error: insertError } = await supabase
                    .from("budgets")
                    .insert(newRow);

                if (insertError) throw insertError;
            }
        }

        for (const row of cloudRows) {
            if (!localCategories.has(row.category)) {
                const { error: deleteError } = await supabase
                    .from("budgets")
                    .delete()
                    .eq("id", row.id)
                    .eq("user_id", userId);

                if (deleteError) throw deleteError;
            }
        }
    }

    async function syncBudgets() {
        if (!currentUserId || isApplyingCloudData) return;

        if (isSyncing) {
            syncAgain = true;
            return;
        }

        isSyncing = true;

        try {
            const userId = currentUserId;
            const month = getCurrentBudgetMonth();

            await uploadBudgets(
                userId,
                getBudgets(),
                month
            );

            console.log(
                "Spendly Budgets Cloud: Budgets synchronized.",
                month
            );
        } catch (error) {
            console.error(
                "Spendly Budgets Cloud: Synchronization failed.",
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

        syncTimer = setTimeout(syncBudgets, 500);
    }

    function installSaveHook() {
        if (typeof window.saveBudgets !== "function") {
            console.error(
                "Spendly Budgets Cloud: saveBudgets() was not found."
            );
            return;
        }

        if (window.saveBudgets.__spendlyCloudHook) {
            return;
        }

        originalSaveFunction = window.saveBudgets;

        function wrappedSave(...args) {
            const result = originalSaveFunction.apply(this, args);

            if (!isApplyingCloudData) {
                scheduleSync();
            }

            return result;
        }

        wrappedSave.__spendlyCloudHook = true;
        window.saveBudgets = wrappedSave;
    }

    async function handleSignIn(user) {
        if (!user || !user.id || currentUserId === user.id) {
            return;
        }

        currentUserId = user.id;

        backupLocalBudgets(user.id);

        try {
            await loadCloudBudgets(user.id);

            console.log(
                "Spendly Budgets Cloud: Signed in and synchronized.",
                user.id
            );
        } catch (error) {
            console.error(
                "Spendly Budgets Cloud: Initial load failed.",
                error
            );
        }
    }

    function handleSignOut() {
        const previousUserId = currentUserId;

        currentUserId = null;

        clearTimeout(syncTimer);

        if (previousUserId) {
            restoreLocalBudgets(previousUserId);
        }
    }

    async function initialize() {
        installSaveHook();

        const { data, error } = await supabase.auth.getSession();

        if (error) {
            console.error(
                "Spendly Budgets Cloud: Session check failed.",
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

    window.spendlyBudgetsCloud = {
        sync: syncBudgets,

        reload: async function () {
            if (currentUserId) {
                await loadCloudBudgets(currentUserId);
            }
        }
    };

    initialize();

    console.log("Spendly Budgets Cloud module loaded.");
})();

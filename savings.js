// ==========================================
// SPENDLY - SAVINGS GOALS MODULE
// ==========================================

(() => {
    "use strict";

    const STORAGE_KEY = "spendlySavingsGoals";
    const BACKUP_PREFIX = "spendlyLocalSavingsGoalsBackup_";

    const supabase = window.spendlySupabase;

    let savingsGoals = [];
    let currentUserId = null;
    let isApplyingCloudData = false;
    let isSyncing = false;
    let syncAgain = false;
    let syncTimer = null;

    // ==========================================
    // 1. DOM ELEMENTS
    // ==========================================

    const form = document.getElementById("savings-goal-form");
    const nameInput = document.getElementById("goal-name");
    const targetInput = document.getElementById("goal-target");
    const dateInput = document.getElementById("goal-date");
    const list = document.getElementById("savings-goals-list");

    if (!form || !nameInput || !targetInput || !dateInput || !list) {
        console.error("Spendly Savings: Required elements not found.");
        return;
    }

    // ==========================================
    // 2. LOAD AND SAVE
    // ==========================================

    function loadGoals() {
        try {
            const saved = JSON.parse(
                localStorage.getItem(STORAGE_KEY) || "[]"
            );

            savingsGoals = Array.isArray(saved)
                ? saved.filter(goal => {
                    return (
                        goal &&
                        typeof goal.id === "string" &&
                        typeof goal.name === "string" &&
                        Number.isFinite(Number(goal.target)) &&
                        Number(goal.target) > 0 &&
                        Number.isFinite(Number(goal.saved)) &&
                        Number(goal.saved) >= 0 &&
                        typeof goal.targetDate === "string"
                    );
                }).map(goal => ({
                    ...goal,
                    target: Number(goal.target),
                    saved: Number(goal.saved)
                }))
                : [];
        } catch (error) {
            console.error("Could not load savings goals:", error);
            savingsGoals = [];
        }
    }

    function saveGoals() {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(savingsGoals)
        );

        if (!isApplyingCloudData) {
            scheduleCloudSync();
        }
    }

    // ==========================================
    // 3. HELPERS
    // ==========================================

    function formatCurrency(amount) {
        return new Intl.NumberFormat("en-KE", {
            style: "currency",
            currency: "KES",
            maximumFractionDigits: 2
        }).format(amount);
    }

    function formatDate(dateString) {
        const [year, month, day] = dateString.split("-").map(Number);

        return new Date(year, month - 1, day)
            .toLocaleDateString("en-KE", {
                day: "numeric",
                month: "short",
                year: "numeric"
            });
    }

    function isValidDate(value) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
            return false;
        }

        const [year, month, day] = value.split("-").map(Number);
        const date = new Date(year, month - 1, day);

        return (
            date.getFullYear() === year &&
            date.getMonth() === month - 1 &&
            date.getDate() === day
        );
    }

    function refreshDisplay() {
        displayGoals();
    }

    // ==========================================
    // 4. CLOUD DATA MAPPING
    // ==========================================

    function toDatabaseRow(goal, userId) {
        return {
            id: goal.id,
            user_id: userId,
            name: goal.name,
            target: Number(goal.target),
            saved: Number(goal.saved),
            target_date: goal.targetDate,
            created_at: goal.createdAt || new Date().toISOString()
        };
    }

    function fromDatabaseRow(row) {
        return {
            id: row.id,
            name: row.name,
            target: Number(row.target),
            saved: Number(row.saved),
            targetDate: row.target_date,
            createdAt: row.created_at
        };
    }

    // ==========================================
    // 5. LOCAL BACKUP
    // ==========================================

    function backupLocalGoals(userId) {
        const key = BACKUP_PREFIX + userId;

        if (!localStorage.getItem(key)) {
            localStorage.setItem(
                key,
                JSON.stringify(savingsGoals)
            );
        }
    }

    function restoreLocalGoals(userId) {
        const backup = localStorage.getItem(
            BACKUP_PREFIX + userId
        );

        if (!backup) return;

        try {
            const parsed = JSON.parse(backup);

            if (Array.isArray(parsed)) {
                savingsGoals = parsed;
                saveGoals();
                refreshDisplay();
            }
        } catch (error) {
            console.error(
                "Spendly Savings: Local restore failed.",
                error
            );
        }
    }

    // ==========================================
    // 6. LOAD CLOUD SAVINGS GOALS
    // ==========================================

    async function loadCloudGoals(userId) {
        const { data, error } = await supabase
            .from("savings_goals")
            .select("*")
            .eq("user_id", userId);

        if (error) throw error;

        const cloudRows = data || [];

        isApplyingCloudData = true;

        try {
            if (cloudRows.length > 0) {
                savingsGoals = cloudRows.map(fromDatabaseRow);

                localStorage.setItem(
                    STORAGE_KEY,
                    JSON.stringify(savingsGoals)
                );

                console.log(
                    "Spendly Savings Cloud: Loaded cloud goals.",
                    cloudRows.length
                );
            } else if (savingsGoals.length > 0) {
                await uploadGoals(userId);

                console.log(
                    "Spendly Savings Cloud: Uploaded existing local goals.",
                    savingsGoals.length
                );
            }

            refreshDisplay();
        } finally {
            isApplyingCloudData = false;
        }
    }

    // ==========================================
    // 7. UPLOAD AND SYNCHRONIZE GOALS
    // ==========================================

    async function uploadGoals(userId) {
        const { data, error } = await supabase
            .from("savings_goals")
            .select("id")
            .eq("user_id", userId);

        if (error) throw error;

        const cloudRows = data || [];

        const localIds = new Set(
            savingsGoals.map(goal => goal.id)
        );

        // Insert or update every local goal.
        for (const goal of savingsGoals) {
            const row = toDatabaseRow(goal, userId);

            const { error: upsertError } = await supabase
                .from("savings_goals")
                .upsert(row, {
                    onConflict: "id"
                });

            if (upsertError) throw upsertError;
        }

        // Remove cloud goals deleted locally.
        for (const row of cloudRows) {
            if (!localIds.has(row.id)) {
                const { error: deleteError } = await supabase
                    .from("savings_goals")
                    .delete()
                    .eq("id", row.id)
                    .eq("user_id", userId);

                if (deleteError) throw deleteError;
            }
        }
    }

    async function syncGoals() {
        if (!currentUserId || isApplyingCloudData) return;

        if (isSyncing) {
            syncAgain = true;
            return;
        }

        isSyncing = true;

        try {
            await uploadGoals(currentUserId);

            console.log(
                "Spendly Savings Cloud: Goals synchronized."
            );
        } catch (error) {
            console.error(
                "Spendly Savings Cloud: Synchronization failed.",
                error
            );
        } finally {
            isSyncing = false;

            if (syncAgain) {
                syncAgain = false;
                scheduleCloudSync();
            }
        }
    }

    function scheduleCloudSync() {
        if (!currentUserId || isApplyingCloudData) return;

        clearTimeout(syncTimer);

        syncTimer = setTimeout(syncGoals, 500);
    }

    // ==========================================
    // 8. AUTHENTICATION
    // ==========================================

    async function handleSignIn(user) {
        if (!user || !user.id || currentUserId === user.id) {
            return;
        }

        if (currentUserId && currentUserId !== user.id) {
            restoreLocalGoals(currentUserId);
        }

        currentUserId = user.id;

        backupLocalGoals(user.id);

        try {
            await loadCloudGoals(user.id);

            console.log(
                "Spendly Savings Cloud: Signed in and synchronized.",
                user.id
            );
        } catch (error) {
            console.error(
                "Spendly Savings Cloud: Initial load failed.",
                error
            );
        }
    }

    function handleSignOut() {
        const previousUserId = currentUserId;

        currentUserId = null;

        clearTimeout(syncTimer);

        if (previousUserId) {
            restoreLocalGoals(previousUserId);
        }
    }

    async function initializeCloudSync() {
        if (!supabase) {
            console.warn(
                "Spendly Savings: Supabase unavailable. Using local storage."
            );
            return;
        }

        const { data, error } = await supabase.auth.getSession();

        if (error) {
            console.error(
                "Spendly Savings Cloud: Session check failed.",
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

    // ==========================================
    // 9. CREATE A SAVINGS GOAL
    // ==========================================

    form.addEventListener("submit", function (event) {
        event.preventDefault();

        const name = nameInput.value.trim();
        const target = Number(targetInput.value);
        const targetDate = dateInput.value;

        if (!name) {
            alert("Enter a name for your savings goal.");
            return;
        }

        if (!Number.isFinite(target) || target <= 0) {
            alert("Enter a valid savings target.");
            return;
        }

        if (!isValidDate(targetDate)) {
            alert("Choose a valid target date.");
            return;
        }

        savingsGoals.push({
            id: crypto.randomUUID(),
            name,
            target,
            saved: 0,
            targetDate,
            createdAt: new Date().toISOString()
        });

        saveGoals();
        displayGoals();

        form.reset();
    });

    // ==========================================
    // 10. ADD CONTRIBUTION
    // ==========================================

    function addContribution(id) {
        const goal = savingsGoals.find(item => item.id === id);

        if (!goal) return;

        const remaining = Math.max(0, goal.target - goal.saved);

        if (remaining === 0) {
            alert("This savings goal has already been completed!");
            return;
        }

        const value = prompt(
            `How much are you adding to "${goal.name}"?\nRemaining: ${formatCurrency(remaining)}`
        );

        if (value === null) return;

        const amount = Number(value);

        if (!Number.isFinite(amount) || amount <= 0) {
            alert("Enter a valid contribution amount.");
            return;
        }

        goal.saved = Math.min(goal.saved + amount, goal.target);

        saveGoals();
        displayGoals();

        if (goal.saved >= goal.target) {
            alert(`Congratulations! You completed "${goal.name}"!`);
        }
    }

    // ==========================================
    // 11. EDIT A SAVINGS GOAL
    // ==========================================

    function editGoal(id) {
        const goal = savingsGoals.find(item => item.id === id);

        if (!goal) return;

        const newName = prompt("Edit goal name:", goal.name);

        if (newName === null) return;

        const newTargetValue = prompt(
            "Edit target amount (KES):",
            goal.target
        );

        if (newTargetValue === null) return;

        const newDate = prompt(
            "Edit target date (YYYY-MM-DD):",
            goal.targetDate
        );

        if (newDate === null) return;

        const newTarget = Number(newTargetValue);

        if (!newName.trim()) {
            alert("Goal name cannot be empty.");
            return;
        }

        if (!Number.isFinite(newTarget) || newTarget <= 0) {
            alert("Enter a valid target amount.");
            return;
        }

        if (newTarget < goal.saved) {
            alert("Your target cannot be lower than the amount already saved.");
            return;
        }

        if (!isValidDate(newDate)) {
            alert("Enter a valid date in YYYY-MM-DD format.");
            return;
        }

        goal.name = newName.trim();
        goal.target = newTarget;
        goal.targetDate = newDate;

        saveGoals();
        displayGoals();
    }

    // ==========================================
    // 12. DELETE A SAVINGS GOAL
    // ==========================================

    function deleteGoal(id) {
        const goal = savingsGoals.find(item => item.id === id);

        if (!goal) return;

        if (!confirm(`Delete the savings goal "${goal.name}"?`)) {
            return;
        }

        savingsGoals = savingsGoals.filter(item => item.id !== id);

        saveGoals();
        displayGoals();
    }

    // ==========================================
    // 13. SAVINGS GOALS STYLES
    // ==========================================

    function installSavingsGoalStyles() {
        if (document.getElementById("spendly-savings-goal-styles")) {
            return;
        }

        const style = document.createElement("style");
        style.id = "spendly-savings-goal-styles";

        style.textContent = `
            #savings-goals-list {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr));
                align-items: stretch;
                gap: 20px;
                width: 100%;
                margin-top: 20px;
            }

            #savings-goals-list > .empty-message {
                grid-column: 1 / -1;
            }

            #savings-goals-list .savings-goal-card {
                display: flex;
                flex-direction: column;
                align-items: stretch;
                min-width: 0;
                width: 100%;
                padding: 22px;
                gap: 0;
                color: var(--text, #17243b);
                background: var(--surface, #ffffff);
                border: 1px solid var(--border, #e0e7f0);
                border-radius: 16px;
                box-shadow: var(--shadow-sm, 0 2px 8px rgba(16, 27, 51, .05));
                transition: border-color .2s ease, box-shadow .2s ease, transform .2s ease;
            }

            #savings-goals-list .savings-goal-card:hover {
                border-color: var(--primary, #2563eb);
                box-shadow: var(--shadow-md, 0 8px 24px rgba(16, 27, 51, .08));
                transform: translateY(-2px);
            }

            #savings-goals-list .savings-goal-header {
                display: flex;
                align-items: flex-start;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 10px;
                width: 100%;
                margin-bottom: 18px;
            }

            #savings-goals-list .savings-goal-header h3 {
                min-width: 0;
                margin: 0;
                color: var(--text-strong, var(--text, #17243b));
                font-size: 16px;
                font-weight: 800;
                line-height: 1.4;
                overflow-wrap: anywhere;
            }

            #savings-goals-list .savings-status {
                flex: 0 0 auto;
                display: inline-flex;
                align-items: center;
                padding: 5px 10px;
                border-radius: 30px;
                color: var(--primary, #2563eb);
                background: var(--primary-soft, #e9f0ff);
                font-size: 10px;
                font-weight: 800;
            }

            #savings-goals-list .savings-status.completed {
                color: var(--success, #15966b);
                background: var(--success-soft, #e4f6ee);
            }

            #savings-goals-list .savings-goal-amounts {
                display: flex;
                align-items: flex-start;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px 16px;
                width: 100%;
                margin-bottom: 13px;
                color: var(--text, #17243b);
                font-size: 12px;
                font-weight: 650;
                line-height: 1.5;
            }

            #savings-goals-list .savings-goal-amounts span {
                min-width: 0;
                overflow-wrap: anywhere;
            }

            #savings-goals-list .savings-progress-track {
                width: 100%;
                height: 9px;
                margin: 0 0 11px;
                overflow: hidden;
                background: var(--surface-muted, #edf2f8);
                border-radius: 20px;
            }

            #savings-goals-list .savings-progress-fill {
                height: 100%;
                min-width: 0;
                background: linear-gradient(90deg, var(--primary, #2563eb), var(--teal, #0d9488));
                border-radius: inherit;
                transition: width .35s ease;
            }

            #savings-goals-list .savings-progress-text,
            #savings-goals-list .savings-target-date,
            #savings-goals-list .savings-remaining {
                width: 100%;
                margin: 0;
                color: var(--muted, #718096);
                font-size: 12px;
                line-height: 1.6;
                overflow-wrap: anywhere;
            }

            #savings-goals-list .savings-progress-text {
                margin-bottom: 12px;
                color: var(--primary, #2563eb);
                font-weight: 750;
            }

            #savings-goals-list .savings-target-date {
                margin-bottom: 9px;
            }

            #savings-goals-list .savings-remaining {
                margin-bottom: 19px;
                color: var(--text, #17243b);
                font-weight: 700;
            }

            #savings-goals-list .savings-goal-actions {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                align-items: stretch;
                gap: 10px;
                width: 100%;
                margin-top: auto;
                padding-top: 2px;
            }

            #savings-goals-list .savings-goal-actions button {
                min-width: 0;
                min-height: 42px;
                margin: 0;
                padding: 10px 13px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border: 1px solid transparent;
                border-radius: 9px;
                font: inherit;
                font-size: 12px;
                font-weight: 800;
                line-height: 1.3;
                cursor: pointer;
                transition: background .2s ease, color .2s ease, border-color .2s ease, transform .2s ease, box-shadow .2s ease;
            }

            /* Primary action */
            #savings-goals-list .savings-contribute-button {
                grid-column: 1 / -1;
                min-height: 46px;
                color: #ffffff;
                background: var(--primary, #2563eb);
                border-color: var(--primary, #2563eb);
                box-shadow: 0 4px 12px rgba(37, 99, 235, .18);
            }

            #savings-goals-list .savings-contribute-button:hover:not(:disabled) {
                color: #ffffff;
                background: var(--primary-hover, #1d4ed8);
                border-color: var(--primary-hover, #1d4ed8);
                transform: translateY(-1px);
                box-shadow: 0 6px 15px rgba(37, 99, 235, .23);
            }

            /* Secondary action */
            #savings-goals-list .savings-edit-button {
                color: var(--text, #17243b);
                background: var(--surface-soft, #f7f9fc);
                border-color: var(--border-strong, #cbd5e1);
            }

            #savings-goals-list .savings-edit-button:hover:not(:disabled) {
                color: var(--primary, #2563eb);
                background: var(--primary-soft, #e9f0ff);
                border-color: var(--primary, #2563eb);
            }

            /* Destructive action */
            #savings-goals-list .savings-delete-button {
                color: var(--danger, #dc4545);
                background: var(--danger-soft, #fff0f0);
                border-color: color-mix(in srgb, var(--danger, #dc4545) 38%, transparent);
            }

            #savings-goals-list .savings-delete-button:hover:not(:disabled) {
                color: #ffffff;
                background: var(--danger, #dc4545);
                border-color: var(--danger, #dc4545);
            }

            #savings-goals-list .savings-goal-actions button:disabled {
                opacity: .55;
                cursor: not-allowed;
                box-shadow: none;
                transform: none;
            }

            @media (max-width: 520px) {
                #savings-goals-list {
                    grid-template-columns: minmax(0, 1fr);
                    gap: 14px;
                }

                #savings-goals-list .savings-goal-card {
                    padding: 18px;
                }

                #savings-goals-list .savings-goal-actions {
                    gap: 9px;
                }

                #savings-goals-list .savings-goal-actions button {
                    min-height: 42px;
                }
            }

            @media (prefers-reduced-motion: reduce) {
                #savings-goals-list .savings-goal-card,
                #savings-goals-list .savings-goal-actions button {
                    transition: none;
                }
            }
        `;

        document.head.appendChild(style);
    }

    // ==========================================
    // 14. DISPLAY SAVINGS GOALS
    // ==========================================

    function displayGoals() {
        list.innerHTML = "";

        if (savingsGoals.length === 0) {
            const empty = document.createElement("p");

            empty.className = "empty-message";
            empty.textContent =
                "No savings goals yet. Create your first goal above.";

            list.appendChild(empty);
            return;
        }

        savingsGoals.forEach(goal => {
            const percentage = Math.min(
                (goal.saved / goal.target) * 100,
                100
            );

            const remaining = Math.max(
                goal.target - goal.saved,
                0
            );

            const completed = goal.saved >= goal.target;

            const card = document.createElement("article");
            card.className = "savings-goal-card";

            const header = document.createElement("div");
            header.className = "savings-goal-header";

            const title = document.createElement("h3");
            title.textContent = goal.name;

            const status = document.createElement("span");
            status.className = completed
                ? "savings-status completed"
                : "savings-status";

            status.textContent = completed ? "Completed" : "In progress";

            header.append(title, status);

            const amountRow = document.createElement("div");
            amountRow.className = "savings-goal-amounts";

            const savedText = document.createElement("span");
            savedText.textContent = `${formatCurrency(goal.saved)} saved`;

            const targetText = document.createElement("span");
            targetText.textContent = `Target: ${formatCurrency(goal.target)}`;

            amountRow.append(savedText, targetText);

            const track = document.createElement("div");
            track.className = "savings-progress-track";

            const fill = document.createElement("div");
            fill.className = "savings-progress-fill";
            fill.style.width = `${percentage}%`;

            track.appendChild(fill);

            const progressText = document.createElement("p");
            progressText.className = "savings-progress-text";
            progressText.textContent =
                `${percentage.toFixed(1)}% completed`;

            const dateText = document.createElement("p");
            dateText.className = "savings-target-date";
            dateText.textContent =
                `Target date: ${formatDate(goal.targetDate)}`;

            const remainingText = document.createElement("p");
            remainingText.className = "savings-remaining";
            remainingText.textContent = completed
                ? "You've reached your savings target!"
                : `${formatCurrency(remaining)} left to save`;

            const actions = document.createElement("div");
            actions.className = "savings-goal-actions";

            const contributeButton = document.createElement("button");
            contributeButton.className =
                "primary-button savings-contribute-button";
            contributeButton.textContent = completed
                ? "Completed"
                : "Add Contribution";
            contributeButton.disabled = completed;

            contributeButton.addEventListener("click", () => {
                addContribution(goal.id);
            });

            const editButton = document.createElement("button");
            editButton.className = "edit-button savings-edit-button";
            editButton.textContent = "Edit";

            editButton.addEventListener("click", () => {
                editGoal(goal.id);
            });

            const deleteButton = document.createElement("button");
            deleteButton.className = "delete-button savings-delete-button";
            deleteButton.textContent = "Delete";

            deleteButton.addEventListener("click", () => {
                deleteGoal(goal.id);
            });

            actions.append(
                contributeButton,
                editButton,
                deleteButton
            );

            card.append(
                header,
                amountRow,
                track,
                progressText,
                dateText,
                remainingText,
                actions
            );

            list.appendChild(card);
        });
    }

    // ==========================================
    // 15. INITIALIZE
    // ==========================================

    installSavingsGoalStyles();
    loadGoals();
    displayGoals();
    initializeCloudSync();

    window.spendlySavingsCloud = {
        sync: syncGoals,

        reload: async function () {
            if (currentUserId) {
                await loadCloudGoals(currentUserId);
            }
        }
    };

    console.log("Spendly Savings Goals module loaded.");

})();
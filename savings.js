
// ==========================================
// SPENDLY - SAVINGS GOALS MODULE
// ==========================================

(() => {
    "use strict";

    const STORAGE_KEY = "spendlySavingsGoals";

    let savingsGoals = [];

    // ==========================================
    // 1. DOM ELEMENTS
    // ==========================================

    const form = document.getElementById("savings-goal-form");
    const nameInput = document.getElementById("goal-name");
    const targetInput = document.getElementById("goal-target");
    const dateInput = document.getElementById("goal-date");
    const list = document.getElementById("savings-goals-list");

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
                        Number.isFinite(goal.target) &&
                        goal.target > 0 &&
                        Number.isFinite(goal.saved) &&
                        goal.saved >= 0 &&
                        typeof goal.targetDate === "string"
                    );
                })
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

    // ==========================================
    // 4. CREATE A SAVINGS GOAL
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
    // 5. ADD CONTRIBUTION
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
    // 6. EDIT A SAVINGS GOAL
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
    // 7. DELETE A SAVINGS GOAL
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
    // 8. DISPLAY SAVINGS GOALS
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
            contributeButton.className = "primary-button";
            contributeButton.textContent = completed
                ? "Completed"
                : "Add Contribution";
            contributeButton.disabled = completed;

            contributeButton.addEventListener("click", () => {
                addContribution(goal.id);
            });

            const editButton = document.createElement("button");
            editButton.className = "edit-button";
            editButton.textContent = "Edit";

            editButton.addEventListener("click", () => {
                editGoal(goal.id);
            });

            const deleteButton = document.createElement("button");
            deleteButton.className = "delete-button";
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
    // 9. INITIALIZE
    // ==========================================

    loadGoals();
    displayGoals();

})();


// ==========================================
// SPENDLY - MONTHLY SNAPSHOT
// ==========================================

(() => {
    "use strict";

    const TRANSACTIONS_KEY = "spendlyTransactions";

    // ==========================================
    // 1. DATA HELPERS
    // ==========================================

    function getTransactions() {
        try {
            const saved = JSON.parse(
                localStorage.getItem(TRANSACTIONS_KEY)
            );

            return Array.isArray(saved) ? saved : [];

        } catch (error) {
            console.error("Could not load snapshot data:", error);
            return [];
        }
    }

    function formatCurrency(amount) {
        return new Intl.NumberFormat("en-KE", {
            style: "currency",
            currency: "KES",
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(amount);
    }

    function getMonthKey(date) {
        return (
            date.getFullYear() +
            "-" +
            String(date.getMonth() + 1).padStart(2, "0")
        );
    }

    function getMonthLabel(date) {
        return date.toLocaleDateString("en-KE", {
            month: "long",
            year: "numeric"
        });
    }

    // ==========================================
    // 2. SNAPSHOT CALCULATIONS
    // ==========================================

    function createSnapshot() {
        const transactions = getTransactions();

        const today = new Date();

        const currentMonth = getMonthKey(today);

        const previousDate = new Date(
            today.getFullYear(),
            today.getMonth() - 1,
            1
        );

        const previousMonth = getMonthKey(previousDate);

        const current = {
            income: 0,
            expenses: 0,
            categories: {}
        };

        const previous = {
            income: 0,
            expenses: 0
        };

        transactions.forEach(transaction => {
            if (!transaction || !transaction.date) return;

            const amount = Number(transaction.amount);

            if (!Number.isFinite(amount) || amount <= 0) return;

            const transactionMonth = transaction.date.slice(0, 7);

            if (transactionMonth === currentMonth) {
                if (transaction.type === "income") {
                    current.income += amount;
                } else if (transaction.type === "expense") {
                    current.expenses += amount;

                    const category = transaction.category || "Other";

                    current.categories[category] =
                        (current.categories[category] || 0) + amount;
                }
            }

            if (transactionMonth === previousMonth) {
                if (transaction.type === "income") {
                    previous.income += amount;
                } else if (transaction.type === "expense") {
                    previous.expenses += amount;
                }
            }
        });

        const netSavings = current.income - current.expenses;

        const savingsRate = current.income > 0
            ? (netSavings / current.income) * 100
            : 0;

        const topCategory = Object.entries(current.categories)
            .sort((a, b) => b[1] - a[1])[0];

        let trendTitle = "No spending yet";
        let trendDescription = "No expenses recorded this month.";
        let trendDirection = "neutral";

        if (current.expenses > 0 && previous.expenses === 0) {
            trendTitle = "Spending started";
            trendDescription = "Compared with a month with no recorded expenses.";
            trendDirection = "neutral";

        } else if (current.expenses === 0 && previous.expenses === 0) {
            trendTitle = "No spending recorded";
            trendDescription = "There are no expenses in either month.";

        } else if (current.expenses === 0) {
            trendTitle = "No spending this month";
            trendDescription = "Your expenses are down compared with last month.";
            trendDirection = "positive";

        } else {
            const difference = current.expenses - previous.expenses;

            const percentage = Math.abs(
                (difference / previous.expenses) * 100
            );

            if (difference > 0) {
                trendTitle = "Spending increased";
                trendDescription =
                    `Up ${percentage.toFixed(1)}% compared with last month.`;
                trendDirection = "negative";

            } else if (difference < 0) {
                trendTitle = "Spending decreased";
                trendDescription =
                    `Down ${percentage.toFixed(1)}% compared with last month.`;
                trendDirection = "positive";

            } else {
                trendTitle = "Spending unchanged";
                trendDescription = "Your spending matches last month.";
            }
        }

        return {
            monthLabel: getMonthLabel(today),
            income: current.income,
            expenses: current.expenses,
            netSavings,
            savingsRate,
            topCategory: topCategory
                ? topCategory[0]
                : "No expenses recorded",
            topCategoryAmount: topCategory ? topCategory[1] : 0,
            trendTitle,
            trendDescription,
            trendDirection
        };
    }

    // ==========================================
    // 3. SNAPSHOT STYLES
    // ==========================================

    function addSnapshotStyles() {
        if (document.getElementById("spendly-snapshot-styles")) {
            return;
        }

        const style = document.createElement("style");

        style.id = "spendly-snapshot-styles";

        style.textContent = `
            /* MONTHLY SNAPSHOT */

            #monthly-snapshot {
                --snapshot-surface: #ffffff;
                --snapshot-card: #f0f6fc;
                --snapshot-border: #d5e2ef;
                --snapshot-divider: #e2eaf2;
                --snapshot-heading: #102a43;
                --snapshot-text: #486581;
                --snapshot-muted: #627d98;
                --snapshot-accent-bg: #e0f2fe;
                --snapshot-accent-border: #b6d8f0;
                --snapshot-accent-text: #075985;
                --snapshot-accent-hover: #c9e8fb;
                --snapshot-primary: #0878b9;
                --snapshot-primary-hover: #06649c;

                width: 100%;
                margin: 28px 0;
                padding: 26px;
                color: var(--snapshot-heading);
                background: var(--snapshot-surface);
                border: 1px solid var(--snapshot-border);
                border-radius: 20px;
                box-shadow: 0 8px 24px rgba(16, 42, 67, 0.07);
                box-sizing: border-box;
            }

            :root[data-theme="dark"] #monthly-snapshot {
                --snapshot-surface: #172638;
                --snapshot-card: #203449;
                --snapshot-border: #344b61;
                --snapshot-divider: #344b61;
                --snapshot-heading: #edf5fc;
                --snapshot-text: #c0d0df;
                --snapshot-muted: #a7bacd;
                --snapshot-accent-bg: #173b56;
                --snapshot-accent-border: #285b7d;
                --snapshot-accent-text: #a8ddff;
                --snapshot-accent-hover: #204c6b;
                --snapshot-primary: #0878b9;
                --snapshot-primary-hover: #1594d5;
                box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);
            }

            #monthly-snapshot *,
            #monthly-snapshot *::before,
            #monthly-snapshot *::after {
                box-sizing: border-box;
            }

            .snapshot-heading {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 16px;
                margin-bottom: 22px;
                padding-bottom: 18px;
                border-bottom: 1px solid var(--snapshot-divider);
            }

            .snapshot-heading h2 {
                margin: 0 0 5px;
                color: var(--snapshot-heading);
                font-size: 21px;
                font-weight: 750;
                line-height: 1.3;
            }

            .snapshot-heading p {
                margin: 0;
                color: var(--snapshot-muted);
                font-size: 13px;
                line-height: 1.5;
            }

            .snapshot-month {
                flex-shrink: 0;
                padding: 8px 12px;
                color: var(--snapshot-accent-text);
                background: var(--snapshot-accent-bg);
                border: 1px solid var(--snapshot-accent-border);
                border-radius: 8px;
                font-size: 12px;
                font-weight: 700;
            }

            .snapshot-metrics {
                display: grid;
                grid-template-columns: repeat(4, minmax(0, 1fr));
                gap: 16px;
                margin-bottom: 18px;
            }

            .snapshot-metric {
                display: flex;
                min-width: 0;
                min-height: 112px;
                flex-direction: column;
                justify-content: space-between;
                gap: 14px;
                padding: 19px;
                background: var(--snapshot-card);
                border: 1px solid var(--snapshot-border);
                border-radius: 14px;
            }

            .snapshot-metric-label {
                margin: 0;
                color: var(--snapshot-text);
                font-size: 13px;
                font-weight: 650;
                line-height: 1.4;
            }

            .snapshot-metric-value {
                margin: 0;
                color: var(--snapshot-heading);
                font-size: clamp(17px, 2vw, 23px);
                font-weight: 800;
                line-height: 1.25;
                overflow-wrap: anywhere;
            }

            .snapshot-metric-value.income-text,
            .snapshot-metric-value.savings-text {
                color: #00875a;
            }

            .snapshot-metric-value.expense-text {
                color: #dc3545;
            }

            :root[data-theme="dark"] .snapshot-metric-value.income-text,
            :root[data-theme="dark"] .snapshot-metric-value.savings-text {
                color: #54d6a0;
            }

            :root[data-theme="dark"] .snapshot-metric-value.expense-text {
                color: #ff858e;
            }

            .snapshot-insights {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 16px;
                margin-bottom: 20px;
            }

            .snapshot-insight {
                min-width: 0;
                min-height: 145px;
                padding: 21px;
                background: var(--snapshot-card);
                border: 1px solid var(--snapshot-border);
                border-radius: 14px;
            }

            .snapshot-insight-label {
                margin: 0 0 12px;
                color: var(--snapshot-text);
                font-size: 13px;
                font-weight: 650;
                line-height: 1.4;
            }

            .snapshot-insight-title {
                margin: 0 0 7px;
                color: var(--snapshot-heading);
                font-size: 20px;
                font-weight: 750;
                line-height: 1.35;
                overflow-wrap: anywhere;
            }

            .snapshot-insight-description {
                margin: 0;
                color: var(--snapshot-muted);
                font-size: 13px;
                line-height: 1.6;
                overflow-wrap: anywhere;
            }

            .snapshot-trend-title.positive {
                color: #00875a;
            }

            .snapshot-trend-title.negative {
                color: #dc3545;
            }

            .snapshot-trend-title.neutral {
                color: var(--snapshot-text);
            }

            :root[data-theme="dark"] .snapshot-trend-title.positive {
                color: #54d6a0;
            }

            :root[data-theme="dark"] .snapshot-trend-title.negative {
                color: #ff858e;
            }

            .snapshot-actions {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 12px;
                padding-top: 4px;
            }

            .snapshot-link {
                display: inline-flex;
                min-height: 43px;
                align-items: center;
                justify-content: center;
                padding: 11px 17px;
                border: 1px solid var(--snapshot-accent-border);
                border-radius: 9px;
                color: var(--snapshot-accent-text);
                background: var(--snapshot-accent-bg);
                font-size: 13px;
                font-weight: 700;
                line-height: 1.3;
                text-align: center;
                text-decoration: none;
                cursor: pointer;
                transition:
                    background-color 0.2s ease,
                    border-color 0.2s ease,
                    color 0.2s ease,
                    transform 0.2s ease,
                    box-shadow 0.2s ease;
            }

            .snapshot-link:hover {
                background: var(--snapshot-accent-hover);
                transform: translateY(-1px);
            }

            .snapshot-link:focus-visible {
                outline: 3px solid rgba(8, 120, 185, 0.35);
                outline-offset: 3px;
            }

            .snapshot-link.primary {
                color: #ffffff;
                background: var(--snapshot-primary);
                border-color: var(--snapshot-primary);
            }

            .snapshot-link.primary:hover {
                color: #ffffff;
                background: var(--snapshot-primary-hover);
                border-color: var(--snapshot-primary-hover);
            }

            @media (max-width: 900px) {
                .snapshot-metrics {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                }
            }

            @media (max-width: 600px) {
                #monthly-snapshot {
                    margin: 20px 0;
                    padding: 19px;
                    border-radius: 15px;
                }

                .snapshot-heading {
                    align-items: flex-start;
                    flex-direction: column;
                    gap: 12px;
                }

                .snapshot-metrics {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 11px;
                }

                .snapshot-metric {
                    min-height: 100px;
                    padding: 14px;
                }

                .snapshot-insights {
                    grid-template-columns: 1fr;
                    gap: 11px;
                }

                .snapshot-insight {
                    min-height: auto;
                    padding: 17px;
                }

                .snapshot-actions {
                    align-items: stretch;
                    flex-direction: column;
                    gap: 10px;
                }

                .snapshot-link {
                    width: 100%;
                    min-height: 44px;
                }
            }

            @media (max-width: 360px) {
                #monthly-snapshot {
                    padding: 15px;
                }

                .snapshot-metrics {
                    grid-template-columns: 1fr;
                }
            }

            @media (prefers-reduced-motion: reduce) {
                .snapshot-link {
                    transition: none;
                }

                .snapshot-link:hover {
                    transform: none;
                }
            }
        `;

        document.head.appendChild(style);
    }

    // ==========================================
    // 4. SNAPSHOT RENDERING
    // ==========================================

    function createMetricCard(label, value, valueClass = "") {
        const card = document.createElement("article");
        card.className = "snapshot-metric";

        const heading = document.createElement("p");
        heading.className = "snapshot-metric-label";
        heading.textContent = label;

        const amount = document.createElement("h3");
        amount.className = `snapshot-metric-value ${valueClass}`.trim();
        amount.textContent = value;

        card.append(heading, amount);

        return card;
    }

    function createInsightCard(label, title, description, extraClass = "") {
        const card = document.createElement("article");
        card.className = "snapshot-insight";

        const heading = document.createElement("p");
        heading.className = "snapshot-insight-label";
        heading.textContent = label;

        const titleElement = document.createElement("h3");
        titleElement.className = `snapshot-insight-title ${extraClass}`.trim();
        titleElement.textContent = title;

        const descriptionElement = document.createElement("p");
        descriptionElement.className = "snapshot-insight-description";
        descriptionElement.textContent = description;

        card.append(heading, titleElement, descriptionElement);

        return card;
    }

    function renderSnapshot() {
        const summaryGrid = document.querySelector(".summary-grid");

        if (!summaryGrid) return;

        addSnapshotStyles();

        const snapshot = createSnapshot();

        let section = document.getElementById("monthly-snapshot");

        if (!section) {
            section = document.createElement("section");
            section.id = "monthly-snapshot";
            section.setAttribute("aria-labelledby", "snapshot-title");

            summaryGrid.insertAdjacentElement("afterend", section);
        }

        section.replaceChildren();

        // Heading
        const heading = document.createElement("div");
        heading.className = "snapshot-heading";

        const headingContent = document.createElement("div");

        const title = document.createElement("h2");
        title.id = "snapshot-title";
        title.textContent = "Monthly Snapshot";

        const subtitle = document.createElement("p");
        subtitle.textContent = "A quick look at your financial performance.";

        headingContent.append(title, subtitle);

        const month = document.createElement("span");
        month.className = "snapshot-month";
        month.textContent = snapshot.monthLabel;

        heading.append(headingContent, month);

        // Metric cards
        const metrics = document.createElement("div");
        metrics.className = "snapshot-metrics";
        metrics.id = "snapshot-cards";

        metrics.append(
            createMetricCard(
                "Income",
                formatCurrency(snapshot.income),
                "income-text"
            ),
            createMetricCard(
                "Expenses",
                formatCurrency(snapshot.expenses),
                "expense-text"
            ),
            createMetricCard(
                "Net Savings",
                formatCurrency(snapshot.netSavings),
                "savings-text"
            ),
            createMetricCard(
                "Savings Rate",
                `${snapshot.savingsRate.toFixed(1)}%`,
                "savings-text"
            )
        );

        // Insight cards
        const insights = document.createElement("div");
        insights.className = "snapshot-insights";

        insights.append(
            createInsightCard(
                "Top spending category",
                snapshot.topCategory,
                snapshot.topCategoryAmount > 0
                    ? `${formatCurrency(snapshot.topCategoryAmount)} spent this month`
                    : "Record expenses to see your top category."
            ),
            createInsightCard(
                "Spending trend",
                snapshot.trendTitle,
                snapshot.trendDescription,
                `snapshot-trend-title ${snapshot.trendDirection}`
            )
        );

        // Navigation links
        const actions = document.createElement("div");
        actions.className = "snapshot-actions";

        const reportLink = document.createElement("a");
        reportLink.className = "snapshot-link primary";
        reportLink.href = "#reports";
        reportLink.textContent = "View Monthly Report";

        const analyticsLink = document.createElement("a");
        analyticsLink.className = "snapshot-link";
        analyticsLink.href = "#analytics";
        analyticsLink.textContent = "View Analytics";

        actions.append(reportLink, analyticsLink);

        section.append(heading, metrics, insights, actions);
    }

    // ==========================================
    // 5. EVENT LISTENERS
    // ==========================================

    function initialiseSnapshot() {
        renderSnapshot();

        window.addEventListener(
            "spendly:transactions-updated",
            renderSnapshot
        );

        window.addEventListener("storage", event => {
            if (event.key === TRANSACTIONS_KEY) {
                renderSnapshot();
            }
        });

        const budgetForm = document.getElementById("budget-form");

        if (budgetForm) {
            budgetForm.addEventListener("submit", () => {
                setTimeout(renderSnapshot, 100);
            });
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            initialiseSnapshot
        );
    } else {
        initialiseSnapshot();
    }

})();

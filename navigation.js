
// ==========================================
// SPENDLY - SIDEBAR NAVIGATION
// ==========================================

(() => {
    "use strict";

    // 1. NAVIGATION LINKS
    const navigationItems = [
        { id: "overview", label: "Overview", icon: "⌂" },
        { id: "accounts", label: "Accounts & Wallets", icon: "▣" },
        { id: "budgets", label: "Monthly Budgets", icon: "▤" },
        { id: "savings", label: "Savings Goals", icon: "◈" },
        { id: "recurring", label: "Recurring", icon: "↻" },
        { id: "reports", label: "Monthly Report", icon: "▥" },
        { id: "analytics", label: "Analytics", icon: "▧" },
        { id: "add-transaction", label: "Add Transaction", icon: "+" },
        { id: "transactions", label: "Transactions", icon: "⇄" },
        { id: "backup", label: "Backup & Restore", icon: "⬇" }
    ];

    // 2. FIND PAGE ELEMENTS
    const header = document.querySelector(".app-header");
    const main = document.querySelector("main");
    const overview = document.querySelector(".summary-grid");

    if (!header || !main || !overview) {
        console.error(
            "Spendly navigation: Required page elements were not found."
        );
        return;
    }

    // Prevent duplicate sidebars
    if (document.querySelector(".sidebar-nav")) {
        return;
    }

    // Only assign an ID to the overview.
    // All other sections already have IDs in index.html.
    overview.id = "overview";

    // 3. FIND NAVIGATION TARGETS
    const targets = navigationItems
        .map(item => ({
            id: item.id,
            element: document.getElementById(item.id)
        }))
        .filter(item => item.element);

    if (targets.length === 0) {
        console.error("Spendly navigation: No navigation targets found.");
        return;
    }

    // 4. CREATE SIDEBAR
    const sidebar = document.createElement("aside");
    sidebar.className = "sidebar-nav";
    sidebar.setAttribute("aria-label", "Main navigation");

    const brand = document.createElement("div");
    brand.className = "sidebar-brand";

    const brandName = document.createElement("div");
    brandName.className = "sidebar-brand-name";
    brandName.textContent = "Spendly";

    const brandDot = document.createElement("span");
    brandDot.className = "sidebar-brand-dot";

    brandName.appendChild(brandDot);

    const subtitle = document.createElement("div");
    subtitle.className = "sidebar-subtitle";
    subtitle.textContent = "PERSONAL FINANCE";

    brand.appendChild(brandName);
    brand.appendChild(subtitle);

    // 5. CREATE NAVIGATION LINKS
    const navigation = document.createElement("nav");
    navigation.className = "sidebar-links";

    const links = [];

    navigationItems.forEach(item => {
        const target = document.getElementById(item.id);

        // Do not create links to missing sections.
        if (!target) return;

        const link = document.createElement("a");

        link.className = "sidebar-link";
        link.href = `#${item.id}`;
        link.dataset.section = item.id;

        const icon = document.createElement("span");
        icon.className = "sidebar-link-icon";
        icon.textContent = item.icon;
        icon.setAttribute("aria-hidden", "true");

        const label = document.createElement("span");
        label.textContent = item.label;

        link.appendChild(icon);
        link.appendChild(label);

        navigation.appendChild(link);
        links.push(link);

        // Smooth scrolling
        link.addEventListener("click", event => {
            event.preventDefault();

            target.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

            history.replaceState(null, "", `#${item.id}`);

            setActiveLink(item.id);
        });
    });

    sidebar.appendChild(brand);
    sidebar.appendChild(navigation);

    // 6. INSERT SIDEBAR
    header.insertAdjacentElement("afterend", sidebar);

    // 7. ACTIVE LINK HANDLING
    function setActiveLink(sectionId) {
        links.forEach(link => {
            const isActive = link.dataset.section === sectionId;

            link.classList.toggle("active", isActive);

            if (isActive) {
                link.setAttribute("aria-current", "location");
            } else {
                link.removeAttribute("aria-current");
            }
        });
    }

    // 8. OBSERVE VISIBLE SECTIONS
    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(entries => {
            const visibleEntries = entries
                .filter(entry => entry.isIntersecting)
                .sort((a, b) =>
                    b.intersectionRatio - a.intersectionRatio
                );

            if (visibleEntries.length > 0) {
                setActiveLink(visibleEntries[0].target.id);
            }
        }, {
            rootMargin: "-15% 0px -65% 0px",
            threshold: [0, 0.25, 0.5, 0.75]
        });

        targets.forEach(item => {
            observer.observe(item.element);
        });
    }

    // 9. HANDLE BROWSER NAVIGATION
    function updateFromHash() {
        const sectionId = window.location.hash.replace("#", "");

        const exists = targets.some(item => item.id === sectionId);

        setActiveLink(exists ? sectionId : "overview");
    }

    window.addEventListener("hashchange", updateFromHash);
    window.addEventListener("popstate", updateFromHash);

    // 10. INITIAL ACTIVE LINK
    updateFromHash();

    console.log("Spendly navigation loaded successfully.");
})();

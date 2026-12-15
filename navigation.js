
(() => {
    "use strict";

    // ======================================
    // SPENDLY — MATTE BLACK NAVIGATION
    // ======================================

    const items = [
        { id: "overview", label: "Overview", icon: "layout-dashboard" },
        { id: "accounts", label: "Accounts & Wallets", icon: "wallet" },
        { id: "budgets", label: "Monthly Budgets", icon: "chart-no-axes-combined" },
        { id: "savings", label: "Savings Goals", icon: "piggy-bank" },
        { id: "recurring", label: "Recurring", icon: "repeat" },
        { id: "reports", label: "Monthly Report", icon: "file-chart-column" },
        { id: "analytics", label: "Analytics", icon: "chart-pie" },
        { id: "add-transaction", label: "Add Transaction", icon: "plus-circle" },
        { id: "transactions", label: "Transactions", icon: "arrow-left-right" },
        { id: "backup", label: "Backup & Restore", icon: "cloud-upload" }
    ];

    const icons = {
        "layout-dashboard": '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
        "wallet": '<rect x="3" y="6" width="18" height="15" rx="2"/><path d="M3 10h18"/><path d="M16 15h2"/><path d="M7 6V4a2 2 0 0 1 2-2h9"/>',
        "chart-no-axes-combined": '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-5 5"/><path d="M15 9h4v4"/>',
        "piggy-bank": '<path d="M19 5c-2-2-5-2-8-1-2 1-4 3-5 5H4a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h2l2 3h8l2-3h2a2 2 0 0 0 2-2v-4a5 5 0 0 0-3-5Z"/><path d="M16 5V3"/><path d="M10 11h.01"/><path d="M8 19v2"/><path d="M16 19v2"/>',
        "repeat": '<path d="m17 2 4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="m7 22-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
        "file-chart-column": '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M8 17v-3"/><path d="M12 17v-6"/><path d="M16 17v-4"/>',
        "chart-pie": '<path d="M21 12A9 9 0 1 1 12 3v9Z"/><path d="M16 3.5A9 9 0 0 1 20.5 8H16Z"/>',
        "plus-circle": '<circle cx="12" cy="12" r="9"/><path d="M12 8v8"/><path d="M8 12h8"/>',
        "arrow-left-right": '<path d="M17 3l4 4-4 4"/><path d="M3 7h18"/><path d="m7 21-4-4 4-4"/><path d="M21 17H3"/>',
        "cloud-upload": '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M20 16.5a4.5 4.5 0 0 0-1-8.9A7 7 0 0 0 5.2 9.5 4 4 0 0 0 6 17h3"/>',
        "sun": '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.42 1.42"/><path d="m17.65 17.65 1.42 1.42"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.35 17.65-1.42 1.42"/><path d="m19.07 4.93-1.42 1.42"/>',
        "moon": '<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>',
        "panel-left-close": '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/><path d="m16 9-3 3 3 3"/>',
        "panel-left-open": '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/><path d="m14 9 3 3-3 3"/>'
    };

    function createIcon(name, className = "") {
        const svg = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "svg"
        );

        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("width", "20");
        svg.setAttribute("height", "20");
        svg.setAttribute("fill", "none");
        svg.setAttribute("stroke", "currentColor");
        svg.setAttribute("stroke-width", "1.8");
        svg.setAttribute("stroke-linecap", "round");
        svg.setAttribute("stroke-linejoin", "round");
        svg.setAttribute("aria-hidden", "true");

        if (className) {
            svg.setAttribute("class", className);
        }

        const group = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "g"
        );

        group.innerHTML = icons[name] || icons["layout-dashboard"];
        svg.appendChild(group);

        return svg;
    }

    const root = document.documentElement;
    const app = document.querySelector(".app-container");
    const header = document.querySelector(".app-header");
    const overview = document.querySelector(".summary-grid");

    if (!app || !header || !overview || document.querySelector(".sidebar-nav")) {
        console.error(
            "Spendly navigation: Required elements missing or already initialized."
        );
        return;
    }

    overview.id = "overview";

    const THEME_KEY = "spendlyTheme";
    const COLLAPSE_KEY = "spendlySidebarCollapsed";

    // ======================================
    // THEME INITIALIZATION
    // ======================================

    let theme = "light";

    try {
        const saved = localStorage.getItem(THEME_KEY);

        theme = saved === "dark" || saved === "light"
            ? saved
            : (
                window.matchMedia("(prefers-color-scheme: dark)").matches
                    ? "dark"
                    : "light"
            );
    } catch (error) {
        console.warn("Spendly: Theme preference unavailable.", error);
    }

    root.dataset.theme = theme;

    // ======================================
    // SIDEBAR STYLES
    // ======================================

    const style = document.createElement("style");
    style.id = "spendly-navigation-styles";

    style.textContent = `
        .sidebar-nav {
            background: #090909;
            color: #e5e5e5;
            padding: 25px 15px 18px;
            gap: 0;
            border-right: 1px solid #242424;
            scrollbar-width: thin;
            scrollbar-color: #444 transparent;
        }

        .sidebar-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            padding: 0 7px 30px;
        }

        .sidebar-brand {
            padding: 0;
            color: #fafafa;
            font-size: 23px;
            font-weight: 850;
            letter-spacing: -1px;
        }

        .sidebar-brand-name {
            display: flex;
            align-items: center;
            gap: 7px;
        }

        .sidebar-brand-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: #d4d4d4;
            box-shadow: 0 0 10px rgba(255,255,255,.18);
        }

        .sidebar-subtitle {
            margin-top: 5px;
            color: #888;
            font-size: 8px;
            font-weight: 700;
            letter-spacing: 1.2px;
        }

        .sidebar-collapse-button {
            width: 34px;
            height: 34px;
            min-height: 34px;
            padding: 0;
            display: grid;
            place-items: center;
            color: #bdbdbd;
            background: #191919;
            border: 1px solid #333;
            border-radius: 9px;
            cursor: pointer;
            transition: .2s ease;
        }

        .sidebar-collapse-button svg {
            width: 17px;
            height: 17px;
        }

        .sidebar-collapse-button:hover {
            color: #fff;
            background: #292929;
            border-color: #555;
        }

        .sidebar-links {
            display: flex;
            flex-direction: column;
            gap: 5px;
            flex: 1;
        }

        .sidebar-link {
            position: relative;
            min-height: 45px;
            padding: 10px 12px;
            display: flex;
            align-items: center;
            gap: 12px;
            color: #a3a3a3;
            background: transparent;
            border: 1px solid transparent;
            border-radius: 10px;
            font-size: 12.5px;
            font-weight: 600;
            transition: background .2s ease, color .2s ease, border-color .2s ease;
        }

        .sidebar-link:hover {
            color: #fff;
            background: #1c1c1c;
            border-color: #292929;
            transform: none;
        }

        .sidebar-link.active,
        .sidebar-link[aria-current="location"] {
            color: #fff;
            background: #252525;
            border-color: #383838;
            box-shadow: none;
        }

        .sidebar-link.active::before,
        .sidebar-link[aria-current="location"]::before {
            content: "";
            position: absolute;
            left: -15px;
            top: 9px;
            bottom: 9px;
            width: 3px;
            background: #d4d4d4;
            border-radius: 0 4px 4px 0;
        }

        .sidebar-link-icon {
            width: 22px;
            height: 22px;
            min-width: 22px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            color: #858585;
        }

        .sidebar-link-icon svg {
            width: 19px;
            height: 19px;
            display: block;
        }

        .sidebar-link.active .sidebar-link-icon {
            color: #f0f0f0;
        }

        .sidebar-link-label {
            min-width: 0;
            white-space: nowrap;
        }

        .sidebar-footer {
            margin-top: auto;
            padding-top: 15px;
            border-top: 1px solid #292929;
        }

        .sidebar-theme-toggle {
            width: 100%;
            min-height: 43px;
            padding: 9px 11px;
            display: flex;
            align-items: center;
            gap: 10px;
            color: #c4c4c4;
            background: #191919;
            border: 1px solid #333;
            border-radius: 10px;
            font-size: 12px;
            font-weight: 650;
            cursor: pointer;
            transition: .2s ease;
        }

        .sidebar-theme-toggle:hover {
            color: #fff;
            background: #292929;
            border-color: #555;
        }

        .sidebar-theme-icon {
            width: 25px;
            height: 25px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex: 0 0 25px;
            color: #dedede;
            background: #303030;
            border-radius: 7px;
        }

        .sidebar-theme-icon svg {
            width: 16px;
            height: 16px;
        }

        .sidebar-theme-label {
            flex: 1;
            text-align: left;
        }

        @media (min-width: 751px) {
            .app-container.spendly-sidebar-collapsed {
                grid-template-columns: 78px minmax(0, 1fr);
            }

            .sidebar-nav.sidebar-collapsed {
                padding-left: 10px;
                padding-right: 10px;
            }

            .sidebar-collapsed .sidebar-header {
                flex-direction: column;
                justify-content: center;
                padding-left: 0;
                padding-right: 0;
            }

            .sidebar-collapsed .sidebar-brand-name {
                font-size: 0;
            }

            .sidebar-collapsed .sidebar-brand-dot {
                width: 10px;
                height: 10px;
            }

            .sidebar-collapsed .sidebar-subtitle,
            .sidebar-collapsed .sidebar-link-label,
            .sidebar-collapsed .sidebar-theme-label {
                display: none;
            }

            .sidebar-collapsed .sidebar-link {
                justify-content: center;
                padding: 10px 0;
            }

            .sidebar-collapsed .sidebar-link.active::before {
                left: -10px;
            }

            .sidebar-collapsed .sidebar-theme-toggle {
                justify-content: center;
                padding: 9px 0;
            }
        }

        @media (max-width: 750px) {
            .sidebar-nav {
                padding: 12px 14px;
                gap: 8px;
            }

            .sidebar-header {
                padding: 0 4px 7px;
            }

            .sidebar-brand {
                font-size: 20px;
            }

            .sidebar-collapse-button {
                display: none;
            }

            .sidebar-links {
                flex-direction: row;
                gap: 6px;
                overflow-x: auto;
                padding-bottom: 5px;
                scrollbar-width: thin;
            }

            .sidebar-link {
                min-width: max-content;
                min-height: 39px;
                padding: 8px 11px;
                gap: 7px;
                font-size: 11px;
            }

            .sidebar-link-icon,
            .sidebar-link-icon svg {
                width: 16px;
                height: 16px;
                min-width: 16px;
            }

            .sidebar-link.active::before {
                left: 8px;
                right: 8px;
                top: auto;
                bottom: -4px;
                width: auto;
                height: 2px;
            }

            .sidebar-footer {
                padding-top: 7px;
            }

            .sidebar-theme-toggle {
                width: auto;
                min-height: 36px;
                padding: 6px 10px;
            }
        }

        @media (prefers-reduced-motion: reduce) {
            .sidebar-nav *,
            .sidebar-nav *::before,
            .sidebar-nav *::after {
                transition: none !important;
            }
        }
    `;

    document.head.appendChild(style);

    // ======================================
    // BUILD SIDEBAR
    // ======================================

    const sidebar = document.createElement("aside");
    sidebar.className = "sidebar-nav";
    sidebar.setAttribute("aria-label", "Main navigation");

    const sidebarHeader = document.createElement("div");
    sidebarHeader.className = "sidebar-header";

    const brand = document.createElement("div");
    brand.className = "sidebar-brand";

    const brandName = document.createElement("div");
    brandName.className = "sidebar-brand-name";
    brandName.append("SPENDLY");

    const dot = document.createElement("span");
    dot.className = "sidebar-brand-dot";
    dot.setAttribute("aria-hidden", "true");
    brandName.appendChild(dot);

    const subtitle = document.createElement("div");
    subtitle.className = "sidebar-subtitle";
    subtitle.textContent = "BOLD. INTELLIGENT. IN CONTROL.";

    brand.append(brandName, subtitle);

    const collapseButton = document.createElement("button");
    collapseButton.type = "button";
    collapseButton.className = "sidebar-collapse-button";

    sidebarHeader.append(brand, collapseButton);

    const navigation = document.createElement("nav");
    navigation.className = "sidebar-links";
    navigation.setAttribute("aria-label", "Dashboard sections");

    const links = [];
    const targets = [];

    items.forEach(item => {
        const target = document.getElementById(item.id);
        if (!target) return;

        targets.push({ id: item.id, element: target });

        const link = document.createElement("a");
        link.className = "sidebar-link";
        link.href = `#${item.id}`;
        link.dataset.section = item.id;
        link.title = item.label;
        link.setAttribute("aria-label", item.label);

        const icon = document.createElement("span");
        icon.className = "sidebar-link-icon";
        icon.appendChild(createIcon(item.icon));

        const label = document.createElement("span");
        label.className = "sidebar-link-label";
        label.textContent = item.label;

        link.append(icon, label);

        link.addEventListener("click", event => {
            event.preventDefault();

            target.scrollIntoView({
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                    ? "auto"
                    : "smooth",
                block: "start"
            });

            history.replaceState(null, "", `#${item.id}`);
            setActiveLink(item.id);
        });

        navigation.appendChild(link);
        links.push(link);
    });

    // ======================================
    // THEME CONTROL
    // ======================================

    const footer = document.createElement("div");
    footer.className = "sidebar-footer";

    const themeButton = document.createElement("button");
    themeButton.type = "button";
    themeButton.className = "sidebar-theme-toggle";

    function updateThemeButton() {
        const dark = theme === "dark";

        themeButton.replaceChildren();

        const icon = document.createElement("span");
        icon.className = "sidebar-theme-icon";
        icon.appendChild(createIcon(dark ? "sun" : "moon"));

        const label = document.createElement("span");
        label.className = "sidebar-theme-label";
        label.textContent = dark
            ? "Switch to light mode"
            : "Switch to dark mode";

        themeButton.append(icon, label);
        themeButton.setAttribute("aria-label", label.textContent);
        themeButton.setAttribute("aria-pressed", String(dark));
        themeButton.title = label.textContent;
    }

    themeButton.addEventListener("click", () => {
        theme = theme === "dark" ? "light" : "dark";
        root.dataset.theme = theme;

        try {
            localStorage.setItem(THEME_KEY, theme);
        } catch (error) {
            console.warn("Spendly: Could not save theme.", error);
        }

        updateThemeButton();
    });

    updateThemeButton();
    footer.appendChild(themeButton);

    sidebar.append(sidebarHeader, navigation, footer);
    header.insertAdjacentElement("afterend", sidebar);

    // ======================================
    // COLLAPSE CONTROL
    // ======================================

    let collapsed = false;

    try {
        collapsed = localStorage.getItem(COLLAPSE_KEY) === "true";
    } catch (error) {
        console.warn("Spendly: Could not read sidebar setting.", error);
    }

    function setCollapsed(value) {
        collapsed = Boolean(value);

        sidebar.classList.toggle("sidebar-collapsed", collapsed);
        app.classList.toggle("spendly-sidebar-collapsed", collapsed);

        collapseButton.replaceChildren(
            createIcon(
                collapsed ? "panel-left-open" : "panel-left-close"
            )
        );

        collapseButton.title = collapsed
            ? "Expand sidebar"
            : "Collapse sidebar";

        collapseButton.setAttribute(
            "aria-label",
            collapseButton.title
        );

        collapseButton.setAttribute(
            "aria-expanded",
            String(!collapsed)
        );

        try {
            localStorage.setItem(COLLAPSE_KEY, String(collapsed));
        } catch (error) {
            console.warn("Spendly: Could not save sidebar setting.", error);
        }
    }

    collapseButton.addEventListener("click", () => {
        setCollapsed(!collapsed);
    });

    setCollapsed(collapsed);

    // ======================================
    // ACTIVE NAVIGATION
    // ======================================

    function setActiveLink(id) {
        links.forEach(link => {
            const active = link.dataset.section === id;

            link.classList.toggle("active", active);

            if (active) {
                link.setAttribute("aria-current", "location");
            } else {
                link.removeAttribute("aria-current");
            }
        });
    }

    // ======================================
    // SECTION OBSERVER
    // ======================================

    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(entries => {
            const visible = entries
                .filter(entry => entry.isIntersecting)
                .sort(
                    (a, b) => b.intersectionRatio - a.intersectionRatio
                );

            if (visible.length) {
                setActiveLink(visible[0].target.id);
            }
        }, {
            rootMargin: "-15% 0px -65% 0px",
            threshold: [0, 0.25, 0.5, 0.75]
        });

        targets.forEach(item => observer.observe(item.element));
    }

    function updateFromHash() {
        const id = window.location.hash.slice(1);

        setActiveLink(
            targets.some(item => item.id === id)
                ? id
                : "overview"
        );
    }

    window.addEventListener("hashchange", updateFromHash);
    window.addEventListener("popstate", updateFromHash);

    updateFromHash();

    console.log("Spendly: Matte black sidebar navigation loaded.");

})();

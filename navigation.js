
 // ==========================================
 // SPENDLY - NAVIGATION MODULE
 // Modern SVG Icons + Responsive Sidebar
 // ==========================================

(() => {
    "use strict";

    // ------------------------------------------
    // 1. ELEMENTS
    // ------------------------------------------

    const root = document.documentElement;
    const app = document.querySelector(".app-container");
    const main = app?.querySelector("main");
    const backup = document.getElementById("backup");
    const overview = document.querySelector(".summary-grid");

    if (!app || !main || !overview) {
        console.error("Spendly Navigation: Required elements are missing.");
        return;
    }

    if (document.querySelector(".sidebar-nav")) {
        console.warn("Spendly Navigation: Already initialized.");
        return;
    }

    overview.id = "overview";

    if (backup && backup.parentElement !== main) {
        main.appendChild(backup);
    }

    const THEME_KEY = "spendlyTheme";
    const COLLAPSE_KEY = "spendlySidebarCollapsed";

    // ------------------------------------------
    // 2. SVG ICON LIBRARY
    // ------------------------------------------

    const icons = {
        dashboard: `
            <rect x="3" y="3" width="8" height="8" rx="1.5"/>
            <rect x="13" y="3" width="8" height="5" rx="1.5"/>
            <rect x="13" y="10" width="8" height="11" rx="1.5"/>
            <rect x="3" y="13" width="8" height="8" rx="1.5"/>
        `,

        wallet: `
            <rect x="3" y="6" width="18" height="15" rx="2.5"/>
            <path d="M3 9h18"/>
            <path d="M16 14h2"/>
            <path d="M7 6V4.5A1.5 1.5 0 0 1 8.5 3H19"/>
        `,

        budgets: `
            <path d="M4 19V5"/>
            <path d="M4 19h17"/>
            <path d="M7 15l4-4 3 2 6-7"/>
            <path d="M16 6h4v4"/>
        `,

        savings: `
            <path d="M19.5 12.5c0 4.2-3.3 7-7.5 7s-7.5-2.8-7.5-7 3.3-7 7.5-7c2.1 0 4 .7 5.4 2"/>
            <path d="M15 3h5v5"/>
            <path d="M20 3l-5 5"/>
            <path d="M9 12h.01M15 12h.01"/>
        `,

        recurring: `
            <path d="M20 7v5h-5"/>
            <path d="M4 17v-5h5"/>
            <path d="M5.6 9A7 7 0 0 1 18.3 6L20 12"/>
            <path d="M18.4 15A7 7 0 0 1 5.7 18L4 12"/>
        `,

        reports: `
            <path d="M7 3h8l5 5v13H7z"/>
            <path d="M15 3v5h5"/>
            <path d="M10 13h7M10 17h7M10 9h1"/>
        `,

        analytics: `
            <path d="M3 12a9 9 0 1 0 9-9v9z"/>
            <path d="M16 3.5A9 9 0 0 1 20.5 8H12V3"/>
        `,

        add: `
            <circle cx="12" cy="12" r="9"/>
            <path d="M12 8v8M8 12h8"/>
        `,

        transactions: `
            <path d="M16 3l4 4-4 4"/>
            <path d="M4 7h16"/>
            <path d="M8 21l-4-4 4-4"/>
            <path d="M20 17H4"/>
        `,

        backup: `
            <path d="M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 7a4 4 0 0 1 0 8h-1"/>
            <path d="M12 12v9"/>
            <path d="m8.5 17.5 3.5 3.5 3.5-3.5"/>
        `,

        sun: `
            <circle cx="12" cy="12" r="4"/>
            <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42"/>
        `,

        moon: `
            <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5z"/>
        `,

        collapse: `
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <path d="M9 3v18"/>
            <path d="m15 9-3 3 3 3"/>
        `,

        expand: `
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <path d="M9 3v18"/>
            <path d="m13 9 3 3-3 3"/>
        `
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
            svg.classList.add(className);
        }

        svg.innerHTML = icons[name] || icons.dashboard;

        return svg;
    }

    // ------------------------------------------
    // 3. NAVIGATION ITEMS
    // ------------------------------------------

    const navigationItems = [
        { label: "Overview", id: "overview", icon: "dashboard" },
        { label: "Accounts & Wallets", id: "accounts", icon: "wallet" },
        { label: "Monthly Budgets", id: "budgets", icon: "budgets" },
        { label: "Savings Goals", id: "savings", icon: "savings" },
        { label: "Recurring", id: "recurring", icon: "recurring" },
        { label: "Monthly Report", id: "reports", icon: "reports" },
        { label: "Analytics", id: "analytics", icon: "analytics" },
        { label: "Add Transaction", id: "add-transaction", icon: "add" },
        { label: "Transactions", id: "transactions", icon: "transactions" },
        { label: "Backup & Restore", id: "backup", icon: "backup" }
    ];

    // ------------------------------------------
    // 4. THEME MANAGEMENT
    // ------------------------------------------

    function getInitialTheme() {
        const saved = localStorage.getItem(THEME_KEY);

        return saved === "light" || saved === "dark"
            ? saved
            : "dark";
    }

    let currentTheme = getInitialTheme();

    // ------------------------------------------
    // 5. STYLES
    // ------------------------------------------

    const style = document.createElement("style");
    style.id = "spendly-navigation-styles";

    style.textContent = `
        :root {
            --nav-bg: #050505;
            --nav-text: #eeeeee;
            --nav-muted: #a3a3a3;
            --nav-border: #292929;
            --nav-hover: #1c1c1c;
            --nav-active: #242424;
            --nav-active-text: #ffffff;
            --nav-control: #191919;
            --nav-control-border: #333333;
            --nav-accent: #1688ed;
        }

        :root[data-theme="light"] {
            --nav-bg: #f8fafc;
            --nav-text: #17243b;
            --nav-muted: #526176;
            --nav-border: #d5deeb;
            --nav-hover: #edf2f8;
            --nav-active: #e3edff;
            --nav-active-text: #174ea6;
            --nav-control: #ffffff;
            --nav-control-border: #d5deeb;
            --nav-accent: #2563eb;
        }

        html,
        body {
            width: 100%;
            max-width: 100%;
            min-width: 320px;
            margin: 0;
            overflow-x: hidden;
        }

        body {
            display: block !important;
        }

        .sidebar-nav,
        .sidebar-nav * {
            box-sizing: border-box;
        }

        /* SIDEBAR */

        .sidebar-nav {
            position: fixed !important;
            inset: 0 auto 0 0;
            z-index: 10000;
            width: 250px;
            height: 100vh;
            display: flex;
            flex-direction: column;
            padding: 24px 14px 18px;
            overflow-y: auto;
            overflow-x: hidden;
            background: var(--nav-bg) !important;
            color: var(--nav-text) !important;
            border-right: 1px solid var(--nav-border);
            transition: width .25s ease, background .25s ease;
        }

        .sidebar-brand {
            padding: 0 10px;
            margin-bottom: 5px;
            color: var(--nav-text);
            font-size: 24px;
            font-weight: 800;
            white-space: nowrap;
        }

        .sidebar-brand span {
            color: var(--nav-accent);
        }

        .sidebar-subtitle {
            padding: 0 10px;
            margin-bottom: 28px;
            color: var(--nav-muted);
            font-size: 11px;
        }

        .sidebar-section-label {
            padding: 0 10px;
            margin-bottom: 10px;
            color: var(--nav-muted);
            font-size: 10px;
            font-weight: 700;
            letter-spacing: 1.2px;
            text-transform: uppercase;
        }

        .sidebar-links {
            display: flex;
            flex-direction: column;
            gap: 5px;
            flex: 1;
        }

        .sidebar-link {
            display: flex;
            align-items: center;
            gap: 12px;
            width: 100%;
            min-height: 46px;
            padding: 11px 12px;
            border: 1px solid transparent;
            border-radius: 10px;
            background: transparent;
            color: var(--nav-muted);
            font-size: 13px;
            font-weight: 600;
            text-decoration: none;
            white-space: nowrap;
            cursor: pointer;
            transition: background .2s ease,
                        color .2s ease,
                        border-color .2s ease;
        }

        .sidebar-link:hover {
            background: var(--nav-hover);
            color: var(--nav-text);
        }

        .sidebar-link.active {
            background: var(--nav-active);
            color: var(--nav-active-text);
            border-color: var(--nav-border);
            box-shadow: inset 3px 0 0 var(--nav-accent);
        }

        .sidebar-link-icon {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 22px;
            height: 22px;
            flex: 0 0 22px;
        }

        .sidebar-link-icon svg {
            width: 20px;
            height: 20px;
        }

        .sidebar-link-label {
            overflow: hidden;
            text-overflow: ellipsis;
        }

        /* SIDEBAR FOOTER */

        .sidebar-footer {
            display: flex;
            flex-direction: column;
            gap: 9px;
            padding-top: 16px;
            margin-top: 18px;
            border-top: 1px solid var(--nav-border);
        }

        .sidebar-theme-toggle,
        .sidebar-collapse-button {
            display: flex;
            align-items: center;
            justify-content: flex-start;
            gap: 10px;
            width: 100%;
            min-height: 42px;
            padding: 9px 11px;
            border: 1px solid var(--nav-control-border);
            border-radius: 9px;
            background: var(--nav-control);
            color: var(--nav-text);
            font: inherit;
            font-size: 12px;
            font-weight: 600;
            cursor: pointer;
            transition: background .2s ease,
                        border-color .2s ease;
        }

        .sidebar-theme-toggle:hover,
        .sidebar-collapse-button:hover {
            background: var(--nav-hover);
            border-color: var(--nav-accent);
        }

        .sidebar-theme-icon,
        .sidebar-collapse-icon {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 22px;
            height: 22px;
            flex: 0 0 22px;
        }

        .sidebar-theme-label,
        .sidebar-collapse-label {
            flex: 1;
            text-align: left;
        }

        /* MAIN APPLICATION */

        .app-container {
            position: relative !important;
            display: block;
            margin: 0 0 0 250px !important;
            width: calc(100% - 250px) !important;
            max-width: none !important;
            min-width: 0 !important;
            box-sizing: border-box !important;
            left: 0 !important;
            right: auto !important;
            transition: margin-left .25s ease, width .25s ease;
        }

        .app-container main {
            width: 100%;
            max-width: 100%;
            min-width: 0;
            box-sizing: border-box;
        }

        .app-container main > section {
            min-width: 0;
            max-width: 100%;
            box-sizing: border-box;
        }

        /* BACKUP */

        #backup {
            width: 100%;
            min-width: 0;
            max-width: 100%;
            margin-top: 24px;
            box-sizing: border-box;
        }

        #backup .backup-actions {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 18px;
            width: 100%;
            min-width: 0;
        }

        #backup .backup-action-card {
            min-width: 0;
            width: 100%;
            padding: 22px;
            overflow-wrap: anywhere;
            box-sizing: border-box;
        }

        #backup .backup-action-card h3 {
            overflow-wrap: anywhere;
        }

        #backup .backup-action-card p {
            line-height: 1.7;
        }

        #backup .backup-action-card button,
        #backup .backup-action-card label {
            max-width: 100%;
        }

        /* MANUAL COLLAPSE */

        .sidebar-nav.collapsed {
            width: 78px;
            padding-left: 9px;
            padding-right: 9px;
        }

        .sidebar-nav.collapsed .sidebar-brand,
        .sidebar-nav.collapsed .sidebar-subtitle,
        .sidebar-nav.collapsed .sidebar-section-label,
        .sidebar-nav.collapsed .sidebar-link-label,
        .sidebar-nav.collapsed .sidebar-theme-label,
        .sidebar-nav.collapsed .sidebar-collapse-label {
            display: none;
        }

        .sidebar-nav.collapsed .sidebar-link,
        .sidebar-nav.collapsed .sidebar-theme-toggle,
        .sidebar-nav.collapsed .sidebar-collapse-button {
            justify-content: center;
            padding: 10px;
        }

        .sidebar-nav.collapsed .sidebar-link-icon,
        .sidebar-nav.collapsed .sidebar-theme-icon,
        .sidebar-nav.collapsed .sidebar-collapse-icon {
            display: inline-flex;
        }

        .app-container.sidebar-is-collapsed {
            margin-left: 78px !important;
            width: calc(100% - 78px) !important;
        }

        /* MEDIUM DESKTOP */

        @media (min-width: 761px) and (max-width: 1100px) {
            .sidebar-nav:not(.collapsed) {
                width: 200px;
            }

            .app-container:not(.sidebar-is-collapsed) {
                margin-left: 200px !important;
                width: calc(100% - 200px) !important;
            }

            #backup .backup-actions {
                grid-template-columns: minmax(0, 1fr);
            }
        }

        /* TABLET AND MOBILE */

        @media (max-width: 760px) {
            .sidebar-nav,
            .sidebar-nav.collapsed {
                position: relative !important;
                inset: auto;
                width: 100%;
                height: auto;
                min-height: 0;
                padding: 14px;
                border-right: none;
                border-bottom: 1px solid var(--nav-border);
                overflow: visible;
            }

            .sidebar-brand {
                display: block !important;
                font-size: 22px;
                margin-bottom: 4px;
            }

            .sidebar-subtitle {
                display: block !important;
                margin-bottom: 14px;
            }

            .sidebar-section-label {
                display: none !important;
            }

            .sidebar-links {
                display: flex;
                flex-direction: row;
                flex-wrap: wrap;
                gap: 6px;
            }

            .sidebar-link,
            .sidebar-nav.collapsed .sidebar-link {
                width: auto;
                min-height: 36px;
                padding: 7px 9px;
                font-size: 11px;
            }

            .sidebar-nav.collapsed .sidebar-link-label {
                display: inline;
            }

            .sidebar-footer {
                flex-direction: row;
                margin-top: 12px;
                padding-top: 10px;
            }

            .sidebar-theme-toggle,
            .sidebar-collapse-button {
                flex: 1;
                justify-content: center;
            }

            .app-container,
            .app-container.sidebar-is-collapsed {
                margin: 0 !important;
                width: 100% !important;
                max-width: 100% !important;
            }

            #backup .backup-actions {
                grid-template-columns: minmax(0, 1fr);
            }

            #backup .backup-action-card {
                width: 100%;
                padding: 18px;
            }
        }

        @media (max-width: 380px) {
            .sidebar-link {
                font-size: 10px;
                padding: 7px;
            }

            #backup .backup-action-card {
                padding: 14px;
            }
        }

        @media (prefers-reduced-motion: reduce) {
            .sidebar-nav,
            .sidebar-link,
            .app-container {
                transition: none;
            }
        }
    `;

    document.head.appendChild(style);

    // ------------------------------------------
    // 6. BUILD SIDEBAR
    // ------------------------------------------

    const sidebar = document.createElement("nav");
    sidebar.className = "sidebar-nav";
    sidebar.setAttribute("aria-label", "Main navigation");

    const brand = document.createElement("div");
    brand.className = "sidebar-brand";
    brand.innerHTML = 'Spendly<span>.</span>';

    const subtitle = document.createElement("div");
    subtitle.className = "sidebar-subtitle";
    subtitle.textContent = "Your money, under control.";

    const sectionLabel = document.createElement("div");
    sectionLabel.className = "sidebar-section-label";
    sectionLabel.textContent = "Workspace";

    const linksContainer = document.createElement("div");
    linksContainer.className = "sidebar-links";

    const links = [];

    navigationItems.forEach(item => {
        const link = document.createElement("a");

        link.className = "sidebar-link";
        link.href = `#${item.id}`;
        link.dataset.section = item.id;

        const iconContainer = document.createElement("span");
        iconContainer.className = "sidebar-link-icon";
        iconContainer.appendChild(createIcon(item.icon));

        const label = document.createElement("span");
        label.className = "sidebar-link-label";
        label.textContent = item.label;

        link.append(iconContainer, label);
        linksContainer.appendChild(link);
        links.push(link);
    });

    // ------------------------------------------
    // 7. FOOTER CONTROLS
    // ------------------------------------------

    const footer = document.createElement("div");
    footer.className = "sidebar-footer";

    // THEME BUTTON

    const themeButton = document.createElement("button");
    themeButton.type = "button";
    themeButton.className = "sidebar-theme-toggle";

    const themeIcon = document.createElement("span");
    themeIcon.className = "sidebar-theme-icon";

    const themeLabel = document.createElement("span");
    themeLabel.className = "sidebar-theme-label";

    themeButton.append(themeIcon, themeLabel);

    // COLLAPSE BUTTON

    const collapseButton = document.createElement("button");
    collapseButton.type = "button";
    collapseButton.className = "sidebar-collapse-button";

    const collapseIcon = document.createElement("span");
    collapseIcon.className = "sidebar-collapse-icon";

    const collapseLabel = document.createElement("span");
    collapseLabel.className = "sidebar-collapse-label";

    collapseButton.append(collapseIcon, collapseLabel);

    footer.append(themeButton, collapseButton);

    sidebar.append(
        brand,
        subtitle,
        sectionLabel,
        linksContainer,
        footer
    );

    app.parentNode.insertBefore(sidebar, app);

    // ------------------------------------------
    // 8. THEME FUNCTIONALITY
    // ------------------------------------------

    function updateThemeButton() {
        const isDark = currentTheme === "dark";

        themeIcon.replaceChildren(
            createIcon(isDark ? "sun" : "moon")
        );

        themeLabel.textContent = isDark
            ? "Switch to light mode"
            : "Switch to dark mode";

        themeButton.setAttribute(
            "aria-label",
            themeLabel.textContent
        );

        themeButton.setAttribute(
            "aria-pressed",
            String(!isDark)
        );

        themeButton.title = themeLabel.textContent;
    }

    function applyTheme(theme) {
        currentTheme = theme;

        root.dataset.theme = theme;
        document.body.dataset.theme = theme;
        root.style.colorScheme = theme;

        localStorage.setItem(THEME_KEY, theme);

        updateThemeButton();

        window.dispatchEvent(
            new CustomEvent("spendly:themechange", {
                detail: { theme }
            })
        );
    }

    themeButton.addEventListener("click", () => {
        applyTheme(
            currentTheme === "dark" ? "light" : "dark"
        );
    });

    applyTheme(currentTheme);

    // ------------------------------------------
    // 9. SIDEBAR COLLAPSE FUNCTIONALITY
    // ------------------------------------------

    let manuallyCollapsed =
        localStorage.getItem(COLLAPSE_KEY) === "true";

    function updateCollapseButton() {
        collapseIcon.replaceChildren(
            createIcon(
                manuallyCollapsed ? "expand" : "collapse"
            )
        );

        collapseLabel.textContent = manuallyCollapsed
            ? "Expand sidebar"
            : "Collapse sidebar";

        collapseButton.setAttribute(
            "aria-label",
            collapseLabel.textContent
        );

        collapseButton.setAttribute(
            "aria-expanded",
            String(!manuallyCollapsed)
        );

        collapseButton.title = collapseLabel.textContent;
    }

    function setCollapsed(collapsed) {
        manuallyCollapsed = collapsed;

        sidebar.classList.toggle(
            "collapsed",
            manuallyCollapsed
        );

        app.classList.toggle(
            "sidebar-is-collapsed",
            manuallyCollapsed
        );

        localStorage.setItem(
            COLLAPSE_KEY,
            String(manuallyCollapsed)
        );

        updateCollapseButton();
    }

    // Restore saved state.
    setCollapsed(manuallyCollapsed);

    collapseButton.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();

        setCollapsed(!manuallyCollapsed);
    });

    // ------------------------------------------
    // 10. ACTIVE NAVIGATION
    // ------------------------------------------

    const sections = navigationItems
        .map(item => document.getElementById(item.id))
        .filter(Boolean);

    function setActiveLink(sectionId) {
        links.forEach(link => {
            const active = link.dataset.section === sectionId;

            link.classList.toggle("active", active);

            if (active) {
                link.setAttribute("aria-current", "location");
            } else {
                link.removeAttribute("aria-current");
            }
        });
    }

    links.forEach(link => {
        link.addEventListener("click", event => {
            const sectionId = link.dataset.section;
            const target = document.getElementById(sectionId);

            if (!target) return;

            event.preventDefault();

            target.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

            history.replaceState(
                null,
                "",
                `${location.pathname}${location.search}#${sectionId}`
            );

            setActiveLink(sectionId);
        });
    });

    // ------------------------------------------
    // 11. SECTION TRACKING
    // ------------------------------------------

    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(entries => {
            const visible = entries
                .filter(entry => entry.isIntersecting)
                .sort((a, b) =>
                    b.intersectionRatio - a.intersectionRatio
                );

            if (visible.length) {
                setActiveLink(visible[0].target.id);
            }
        }, {
            rootMargin: "-15% 0px -65% 0px",
            threshold: [0, 0.1, 0.25, 0.5]
        });

        sections.forEach(section => observer.observe(section));
    }

    // ------------------------------------------
    // 12. REMOVE OLD BACKUP DEEP LINK
    // ------------------------------------------

    if (location.hash === "#backup") {
        history.replaceState(
            null,
            "",
            location.pathname + location.search
        );

        window.scrollTo(0, 0);
    }

    // ------------------------------------------
    // 13. INITIAL NAVIGATION STATE
    // ------------------------------------------

    const initialHash = location.hash.slice(1);

    if (sections.some(section => section.id === initialHash)) {
        setActiveLink(initialHash);
    } else {
        setActiveLink("overview");
    }

    console.log(
        "Spendly Navigation: Initialized successfully."
    );

})();

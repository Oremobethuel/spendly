// ==========================================
// SPENDLY - RESPONSIVE NAVIGATION MODULE
// Desktop Sidebar + Mobile Hamburger Drawer
// ==========================================

(() => {
    "use strict";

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
    // 1. ICON LIBRARY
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
            <path d="M3 9h18M16 14h2"/>
            <path d="M7 6V4.5A1.5 1.5 0 0 1 8.5 3H19"/>
        `,
        budgets: `
            <path d="M4 19V5M4 19h17"/>
            <path d="M7 15l4-4 3 2 6-7"/>
            <path d="M16 6h4v4"/>
        `,
        savings: `
            <path d="M19.5 12.5c0 4.2-3.3 7-7.5 7s-7.5-2.8-7.5-7 3.3-7 7.5-7c2.1 0 4 .7 5.4 2"/>
            <path d="M15 3h5v5M20 3l-5 5"/>
            <path d="M9 12h.01M15 12h.01"/>
        `,
        recurring: `
            <path d="M20 7v5h-5M4 17v-5h5"/>
            <path d="M5.6 9A7 7 0 0 1 18.3 6L20 12"/>
            <path d="M18.4 15A7 7 0 0 1 5.7 18L4 12"/>
        `,
        reports: `
            <path d="M7 3h8l5 5v13H7z"/>
            <path d="M15 3v5h5M10 13h7M10 17h7M10 9h1"/>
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
            <path d="M16 3l4 4-4 4M4 7h16"/>
            <path d="M8 21l-4-4 4-4M20 17H4"/>
        `,
        backup: `
            <path d="M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 7a4 4 0 0 1 0 8h-1"/>
            <path d="M12 12v9m-3.5-3.5L12 21l3.5-3.5"/>
        `,
        sun: `
            <circle cx="12" cy="12" r="4"/>
            <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l-1.42-1.42M17.65 6.35l1.42-1.42"/>
        `,
        moon: `
            <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5z"/>
        `,
        collapse: `
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <path d="M9 3v18m6-12-3 3 3 3"/>
        `,
        expand: `
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <path d="M9 3v18m4-12 3 3-3 3"/>
        `,
        menu: `
            <path d="M4 6h16M4 12h16M4 18h16"/>
        `,
        close: `
            <path d="m18 6-12 12M6 6l12 12"/>
        `
    };

    function createIcon(name) {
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

        svg.innerHTML = icons[name] || icons.dashboard;

        return svg;
    }

    // ------------------------------------------
    // 2. NAVIGATION DESTINATIONS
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
    // 3. THEME
    // ------------------------------------------

    function getInitialTheme() {
        const saved = localStorage.getItem(THEME_KEY);

        return saved === "light" || saved === "dark"
            ? saved
            : "dark";
    }

    let currentTheme = getInitialTheme();

    // ------------------------------------------
    // 4. NAVIGATION STYLES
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

        /* DESKTOP SIDEBAR */

        .sidebar-nav {
            position: fixed !important;
            inset: 0 auto 0 0;
            z-index: 10000;
            width: 250px;
            height: 100vh;
            height: 100dvh;
            display: flex;
            flex-direction: column;
            padding: 24px 14px 18px;
            overflow-y: auto;
            overflow-x: hidden;
            background: var(--nav-bg) !important;
            color: var(--nav-text) !important;
            border-right: 1px solid var(--nav-border);
            transition: width .25s ease, transform .25s ease;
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
            transition: background .2s ease, color .2s ease,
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

        .sidebar-mobile-heading,
        .mobile-menu-bar,
        .mobile-menu-backdrop {
            display: none;
        }

        /* APPLICATION CONTENT */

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

        /* DESKTOP COLLAPSE */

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

        .app-container.sidebar-is-collapsed {
            margin-left: 78px !important;
            width: calc(100% - 78px) !important;
        }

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

        /* MOBILE HAMBURGER NAVIGATION */

        @media (max-width: 760px) {

            html,
            body {
                width: 100%;
                max-width: 100%;
                overflow-x: hidden !important;
            }

            html.spendly-menu-open,
            html.spendly-menu-open body {
                overflow: hidden !important;
            }

            /* MOBILE TOP BAR */

            .mobile-menu-bar {
                position: sticky;
                top: 0;
                z-index: 9998;
                display: flex;
                align-items: center;
                justify-content: space-between;
                width: 100%;
                height: 64px;
                min-height: 64px;
                padding: 0 17px;
                background: var(--nav-bg);
                color: var(--nav-text);
                border-bottom: 1px solid var(--nav-border);
                box-sizing: border-box;
            }

            .mobile-menu-brand {
                color: var(--nav-text);
                font-size: 22px;
                font-weight: 850;
                letter-spacing: -1px;
            }

            .mobile-menu-brand span {
                color: var(--nav-accent);
            }

            .mobile-menu-open-button,
            .mobile-menu-close-button {
                width: 42px;
                height: 42px;
                min-height: 42px;
                padding: 9px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border: 1px solid var(--nav-control-border);
                border-radius: 10px;
                background: var(--nav-control);
                color: var(--nav-text);
                cursor: pointer;
            }

            .mobile-menu-open-button svg,
            .mobile-menu-close-button svg {
                width: 22px;
                height: 22px;
            }

            /* MOBILE DRAWER */

            .sidebar-nav,
            .sidebar-nav.collapsed {
                position: fixed !important;
                inset: 0 auto 0 0 !important;
                z-index: 10001 !important;
                display: flex !important;
                flex-direction: column !important;
                width: min(86vw, 330px) !important;
                max-width: 330px !important;
                height: 100vh !important;
                height: 100dvh !important;
                min-height: 0 !important;
                padding: 20px 16px 24px !important;
                overflow-x: hidden !important;
                overflow-y: auto !important;
                background: var(--nav-bg) !important;
                border-right: 1px solid var(--nav-border) !important;
                border-bottom: 0 !important;
                transform: translateX(-105%);
                visibility: hidden;
                transition: transform .25s ease, visibility .25s ease;
                box-shadow: 12px 0 35px rgba(0,0,0,.35);
            }

            .sidebar-nav.mobile-open {
                transform: translateX(0);
                visibility: visible;
            }

            .sidebar-mobile-heading {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                padding: 0 4px 15px;
                margin-bottom: 8px;
                border-bottom: 1px solid var(--nav-border);
            }

            .sidebar-nav .sidebar-brand,
            .sidebar-nav.collapsed .sidebar-brand {
                display: block !important;
                padding: 0 !important;
                margin: 0 !important;
                text-align: left !important;
                font-size: 24px;
            }

            .sidebar-nav .sidebar-subtitle,
            .sidebar-nav.collapsed .sidebar-subtitle {
                display: block !important;
                padding: 0 4px !important;
                margin: 0 0 22px !important;
                color: var(--nav-muted);
            }

            .sidebar-nav .sidebar-section-label {
                display: block !important;
                margin-bottom: 10px;
            }

            .sidebar-nav .sidebar-links {
                display: flex !important;
                flex-direction: column !important;
                flex-wrap: nowrap !important;
                gap: 5px !important;
                flex: 1;
                overflow: visible !important;
                padding: 0 !important;
            }

            .sidebar-nav .sidebar-link,
            .sidebar-nav.collapsed .sidebar-link {
                display: flex !important;
                align-items: center !important;
                justify-content: flex-start !important;
                width: 100% !important;
                min-width: 0 !important;
                min-height: 46px !important;
                padding: 11px 12px !important;
                font-size: 13px !important;
                white-space: nowrap;
            }

            .sidebar-nav .sidebar-link-label,
            .sidebar-nav.collapsed .sidebar-link-label {
                display: inline !important;
                overflow: visible;
            }

            .sidebar-nav .sidebar-link-icon {
                display: inline-flex !important;
                width: 22px !important;
                min-width: 22px !important;
            }

            .sidebar-nav .sidebar-footer {
                display: flex !important;
                flex-direction: column !important;
                gap: 9px;
                margin-top: 20px !important;
                padding-top: 16px !important;
                border-top: 1px solid var(--nav-border);
            }

            .sidebar-nav .sidebar-theme-toggle {
                display: flex !important;
                justify-content: flex-start !important;
                width: 100% !important;
            }

            .sidebar-nav .sidebar-collapse-button {
                display: none !important;
            }

            /* BACKDROP */

            .mobile-menu-backdrop {
                position: fixed;
                inset: 0;
                z-index: 10000;
                display: block;
                background: rgba(0,0,0,.58);
                opacity: 0;
                visibility: hidden;
                pointer-events: none;
                transition: opacity .25s ease, visibility .25s ease;
            }

            .mobile-menu-backdrop.visible {
                opacity: 1;
                visibility: visible;
                pointer-events: auto;
            }

            /* RESET APP POSITIONING */

            .app-container,
            .app-container.sidebar-is-collapsed {
                display: block !important;
                position: relative !important;
                margin: 0 !important;
                padding: 0 !important;
                width: 100% !important;
                max-width: 100% !important;
                min-width: 0 !important;
                left: auto !important;
                right: auto !important;
            }

            /* COMPACT MOBILE ACCOUNT HEADER */

            .app-header {
                position: relative !important;
                top: auto !important;
                margin-top: 0 !important;
                min-height: 0 !important;
                padding: 8px 12px !important;
                display: flex !important;
                flex-direction: column !important;
                flex-wrap: nowrap !important;
                align-items: flex-start !important;
                gap: 6px !important;
            }

            /* The mobile bar already displays the Spendly brand. */
            .app-header > div:first-child {
                display: none !important;
            }

            .current-date {
                display: inline-flex !important;
                align-items: center !important;
                width: fit-content !important;
                max-width: 100% !important;
                margin: 0 !important;
                padding: 6px 10px !important;
                font-size: 10px !important;
                line-height: 1.2 !important;
                white-space: nowrap !important;
            }

            .spendly-auth-actions {
                display: flex !important;
                flex-direction: row !important;
                align-items: center !important;
                justify-content: space-between !important;
                flex-wrap: nowrap !important;
                gap: 8px !important;
                width: 100% !important;
                min-width: 0 !important;
                margin: 0 !important;
            }

            .spendly-auth-actions > :first-child {
                flex: 1 1 auto !important;
                min-width: 0 !important;
                overflow: hidden !important;
                text-overflow: ellipsis !important;
                white-space: nowrap !important;
            }

            .spendly-auth-actions button {
                flex: 0 0 auto !important;
                margin: 0 !important;
            }

            /* MAIN CONTENT */

            main {
                width: 100% !important;
                max-width: 100% !important;
                min-width: 0 !important;
                margin: 0 !important;
                padding: 18px 15px 25px !important;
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
            #backup .backup-action-card {
                padding: 14px;
            }
        }

        @media (prefers-reduced-motion: reduce) {
            .sidebar-nav,
            .mobile-menu-backdrop,
            .app-container {
                transition: none !important;
            }
        }
    `;

    document.head.appendChild(style);

    // ------------------------------------------
    // 5. BUILD SIDEBAR
    // ------------------------------------------

    const sidebar = document.createElement("nav");
    sidebar.className = "sidebar-nav";
    sidebar.setAttribute("aria-label", "Main navigation");
    sidebar.setAttribute("id", "spendly-main-navigation");

    const brand = document.createElement("div");
    brand.className = "sidebar-brand";
    brand.innerHTML = "Spendly<span>.</span>";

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

    // MOBILE DRAWER HEADING

    const mobileHeading = document.createElement("div");
    mobileHeading.className = "sidebar-mobile-heading";

    mobileHeading.appendChild(brand);

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "mobile-menu-close-button";
    closeButton.setAttribute("aria-label", "Close navigation menu");
    closeButton.appendChild(createIcon("close"));

    mobileHeading.appendChild(closeButton);

    // ------------------------------------------
    // 6. SIDEBAR FOOTER
    // ------------------------------------------

    const footer = document.createElement("div");
    footer.className = "sidebar-footer";

    const themeButton = document.createElement("button");
    themeButton.type = "button";
    themeButton.className = "sidebar-theme-toggle";

    const themeIcon = document.createElement("span");
    themeIcon.className = "sidebar-theme-icon";

    const themeLabel = document.createElement("span");
    themeLabel.className = "sidebar-theme-label";

    themeButton.append(themeIcon, themeLabel);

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
        mobileHeading,
        subtitle,
        sectionLabel,
        linksContainer,
        footer
    );

    // INSERT SIDEBAR BEFORE APP

    app.parentNode.insertBefore(sidebar, app);

    // ------------------------------------------
    // 7. MOBILE MENU BAR
    // ------------------------------------------

    const mobileBar = document.createElement("div");
    mobileBar.className = "mobile-menu-bar";

    const mobileBrand = document.createElement("div");
    mobileBrand.className = "mobile-menu-brand";
    mobileBrand.innerHTML = "Spendly<span>.</span>";

    const openButton = document.createElement("button");
    openButton.type = "button";
    openButton.className = "mobile-menu-open-button";
    openButton.setAttribute("aria-label", "Open navigation menu");
    openButton.setAttribute("aria-controls", sidebar.id);
    openButton.setAttribute("aria-expanded", "false");
    openButton.appendChild(createIcon("menu"));

    mobileBar.append(mobileBrand, openButton);

    const backdrop = document.createElement("div");
    backdrop.className = "mobile-menu-backdrop";
    backdrop.setAttribute("aria-hidden", "true");

    app.parentNode.insertBefore(mobileBar, sidebar);
    document.body.appendChild(backdrop);

    // ------------------------------------------
    // 8. MOBILE MENU OPEN / CLOSE
    // ACCESSIBILITY + FOCUS MANAGEMENT
    // ------------------------------------------

    const mobileQuery = window.matchMedia("(max-width: 760px)");

    let menuOpen = false;

    function showSidebarToAssistiveTechnology() {
        sidebar.removeAttribute("aria-hidden");
        sidebar.removeAttribute("inert");
    }

    function hideMobileSidebar() {
        // The desktop sidebar remains visible and accessible,
        // even when its visual width is collapsed.
        if (!mobileQuery.matches) {
            showSidebarToAssistiveTechnology();
            return;
        }

        // Move focus out before making the mobile drawer inert.
        if (sidebar.contains(document.activeElement)) {
            openButton.focus();
        }

        sidebar.setAttribute("aria-hidden", "true");
        sidebar.setAttribute("inert", "");
    }

    function openMobileMenu() {
        if (!mobileQuery.matches) return;

        menuOpen = true;

        // Restore accessibility before opening the drawer.
        showSidebarToAssistiveTechnology();

        sidebar.classList.add("mobile-open");
        backdrop.classList.add("visible");
        root.classList.add("spendly-menu-open");

        openButton.setAttribute("aria-expanded", "true");
        openButton.setAttribute("aria-label", "Close navigation menu");

        closeButton.focus();
    }

    function closeMobileMenu(returnFocus = true) {
        menuOpen = false;

        // On mobile, move focus out before hiding the drawer.
        if (mobileQuery.matches) {
            if (
                returnFocus ||
                sidebar.contains(document.activeElement)
            ) {
                openButton.focus();
            }
        }

        sidebar.classList.remove("mobile-open");
        backdrop.classList.remove("visible");
        root.classList.remove("spendly-menu-open");

        openButton.setAttribute("aria-expanded", "false");
        openButton.setAttribute("aria-label", "Open navigation menu");

        if (mobileQuery.matches) {
            hideMobileSidebar();
        } else {
            // Never apply aria-hidden or inert to the desktop sidebar.
            showSidebarToAssistiveTechnology();
        }
    }

    openButton.addEventListener("click", openMobileMenu);

    closeButton.addEventListener("click", () => {
        closeMobileMenu();
    });

    backdrop.addEventListener("click", () => {
        closeMobileMenu();
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && menuOpen) {
            closeMobileMenu();
        }
    });

    function handleViewportChange() {
        if (!mobileQuery.matches) {
            closeMobileMenu(false);
            showSidebarToAssistiveTechnology();
        } else if (menuOpen) {
            showSidebarToAssistiveTechnology();
        } else {
            hideMobileSidebar();
        }
    }

    if (mobileQuery.addEventListener) {
        mobileQuery.addEventListener("change", handleViewportChange);
    } else {
        mobileQuery.addListener(handleViewportChange);
    }

    handleViewportChange();

    // ------------------------------------------
    // 9. THEME MANAGEMENT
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
    // 10. DESKTOP COLLAPSE
    // ------------------------------------------

    let manuallyCollapsed =
        localStorage.getItem(COLLAPSE_KEY) === "true";

    function updateCollapseButton() {
        collapseIcon.replaceChildren(
            createIcon(manuallyCollapsed ? "expand" : "collapse")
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

        sidebar.classList.toggle("collapsed", manuallyCollapsed);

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

    setCollapsed(manuallyCollapsed);

    collapseButton.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();

        setCollapsed(!manuallyCollapsed);
    });

    // ------------------------------------------
    // 11. ACTIVE NAVIGATION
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

            closeMobileMenu();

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
    // 12. TRACK VISIBLE SECTION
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
    // 13. INITIAL NAVIGATION STATE
    // ------------------------------------------

    const initialHash = location.hash.slice(1);

    if (sections.some(section => section.id === initialHash)) {
        setActiveLink(initialHash);
    } else {
        setActiveLink("overview");
    }

    console.log(
        "Spendly Navigation: Responsive navigation initialized."
    );

})();
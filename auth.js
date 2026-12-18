
// ==========================================
// SPENDLY - SECURE SUPABASE AUTHENTICATION
// ==========================================

(() => {
    "use strict";

    const supabase = window.spendlySupabase;

    if (!supabase) {
        console.error("Spendly Auth: Supabase client unavailable.");
        return;
    }

    // ==========================================
    // 1. ENVIRONMENT-AWARE APPLICATION URLS
    // ==========================================

    const APP_BASE_URL =
        window.location.hostname === "oremobethuel.github.io"
            ? new URL("/spendly/", window.location.origin).href
            : new URL(".", window.location.href).href;

    const DASHBOARD_URL = new URL("index.html", APP_BASE_URL).href;
    const LOGIN_URL = new URL("login.html", APP_BASE_URL).href;

    const isLoginPage = Boolean(
        document.getElementById("spendly-auth-form")
    );

    let currentSession = null;
    let redirecting = false;
    let initialSessionDispatched = false;
    let authEventVersion = 0;

    // ==========================================
    // 2. USER DATA MANAGER INTEGRATION
    // ==========================================

    function setUserDataSession(session) {
        const manager = window.SpendlyUserData;

        if (!manager || typeof manager.setSession !== "function") {
            console.error(
                "Spendly Auth: User data manager unavailable. " +
                "Check that user-data-manager.js loads before auth.js."
            );
            return false;
        }

        manager.setSession(session);
        return true;
    }

    function invalidateUserDataSession() {
        const manager = window.SpendlyUserData;

        if (manager && typeof manager.invalidateSession === "function") {
            manager.invalidateSession();
        }
    }

    // ==========================================
    // 3. SHARED AUTHENTICATION HELPERS
    // ==========================================

    function dispatchAuthEvent(event, session) {
        window.dispatchEvent(
            new CustomEvent("spendly:auth-changed", {
                detail: {
                    event,
                    session,
                    user: session?.user || null
                }
            })
        );
    }

    function dispatchInitialSession(session) {
        if (initialSessionDispatched) return;

        initialSessionDispatched = true;
        dispatchAuthEvent("INITIAL_SESSION", session);
    }

    function redirectTo(url) {
        if (redirecting) return;

        redirecting = true;
        window.location.replace(url);
    }

    function handleNoSession() {
        currentSession = null;
        invalidateUserDataSession();
    }

    // ==========================================
    // 4. LOGIN PAGE
    // ==========================================

    if (isLoginPage) {
        const form = document.getElementById("spendly-auth-form");
        const emailInput = document.getElementById("spendly-auth-email");
        const passwordInput = document.getElementById("spendly-auth-password");
        const submitButton = document.getElementById("spendly-login-button");
        const status = document.getElementById("spendly-auth-status");

        const loginTab = document.getElementById("login-tab");
        const signupTab = document.getElementById("signup-tab");
        const heading = document.getElementById("auth-heading");
        const description = document.getElementById("auth-description");

        let currentMode = "login";

        function showStatus(message, type = "") {
            if (!status) return;

            status.textContent = message;
            status.className = "auth-status";

            if (type) {
                status.classList.add(type);
            }
        }

        function setLoading(loading) {
            if (!submitButton || redirecting) return;

            submitButton.disabled = loading;

            submitButton.textContent = loading
                ? "Please wait..."
                : currentMode === "signup"
                    ? "Create Spendly Account"
                    : "Sign In to Spendly";
        }

        function setMode(mode, clearStatus = true) {
            currentMode = mode;
            form.dataset.mode = mode;

            loginTab.classList.toggle("active", mode === "login");
            signupTab.classList.toggle("active", mode === "signup");

            loginTab.setAttribute(
                "aria-selected",
                String(mode === "login")
            );

            signupTab.setAttribute(
                "aria-selected",
                String(mode === "signup")
            );

            heading.textContent = mode === "signup"
                ? "Create your account"
                : "Welcome back";

            description.textContent = mode === "signup"
                ? "Create your account and start managing your money."
                : "Sign in to continue to your Spendly dashboard.";

            passwordInput.autocomplete = mode === "signup"
                ? "new-password"
                : "current-password";

            if (clearStatus) {
                showStatus("");
            }

            setLoading(false);
        }

        loginTab.addEventListener("click", () => {
            setMode("login");
        });

        signupTab.addEventListener("click", () => {
            setMode("signup");
        });

        // ==========================================
        // 5. LOGIN AND REGISTRATION
        // ==========================================

        form.addEventListener("submit", async event => {
            event.preventDefault();

            if (redirecting || submitButton.disabled) return;

            const email = emailInput.value.trim();
            const password = passwordInput.value;

            if (!email || !password) {
                showStatus(
                    "Please enter your email address and password.",
                    "error"
                );
                return;
            }

            if (password.length < 6) {
                showStatus(
                    "Your password must contain at least 6 characters.",
                    "error"
                );
                return;
            }

            setLoading(true);

            try {
                if (currentMode === "login") {
                    showStatus("Signing in...");

                    const { data, error } =
                        await supabase.auth.signInWithPassword({
                            email,
                            password
                        });

                    if (error) throw error;

                    if (!data.session) {
                        throw new Error(
                            "Login completed without an active session. Please try again."
                        );
                    }

                    passwordInput.value = "";

                    showStatus(
                        "Login successful. Opening Spendly...",
                        "success"
                    );

                    redirectTo(DASHBOARD_URL);

                } else {
                    showStatus("Creating your account...");

                    const { data, error } =
                        await supabase.auth.signUp({
                            email,
                            password,
                            options: {
                                emailRedirectTo: LOGIN_URL
                            }
                        });

                    if (error) throw error;

                    passwordInput.value = "";

                    if (data.session) {
                        showStatus(
                            "Account created successfully. Opening Spendly...",
                            "success"
                        );

                        redirectTo(DASHBOARD_URL);

                    } else {
                        setMode("login", false);

                        showStatus(
                            "Account created! Check your email and confirm your address before signing in.",
                            "success"
                        );
                    }
                }

            } catch (error) {
                console.error(
                    "Spendly Authentication Error:",
                    error
                );

                showStatus(
                    error.message ||
                    "Authentication failed. Please try again.",
                    "error"
                );

            } finally {
                setLoading(false);
            }
        });

        // ==========================================
        // 6. CHECK EXISTING LOGIN SESSION
        // ==========================================

        async function checkLoginSession() {
            try {
                const { data, error } =
                    await supabase.auth.getSession();

                if (error) throw error;

                if (data.session?.user) {
                    redirectTo(DASHBOARD_URL);
                }

            } catch (error) {
                console.error(
                    "Spendly Login Session Error:",
                    error
                );

                showStatus(
                    "Could not verify your session. Please refresh the page.",
                    "error"
                );
            }
        }

        // ==========================================
        // 7. LOGIN AUTH STATE LISTENER
        // ==========================================

        supabase.auth.onAuthStateChange((event, session) => {
            if (
                session?.user &&
                (
                    event === "SIGNED_IN" ||
                    event === "INITIAL_SESSION"
                )
            ) {
                redirectTo(DASHBOARD_URL);
            }
        });

        checkLoginSession();

        console.log(
            "Spendly: Login authentication initialized."
        );

        return;
    }

    // ==========================================
    // 8. DASHBOARD HEADER DESIGN
    // ==========================================

    const header = document.querySelector(".app-header");

    function installHeaderStyles() {
        if (!header) return;

        header.classList.add("spendly-header-layout");

        if (document.getElementById("spendly-header-responsive-styles")) {
            return;
        }

        const style = document.createElement("style");

        style.id = "spendly-header-responsive-styles";

        style.textContent = `

            /* ======================================
               SPENDLY RESPONSIVE ACCOUNT HEADER
               ====================================== */

            .app-header.spendly-header-layout {
                display: grid !important;
                grid-template-columns: minmax(180px, 1fr) auto auto !important;
                align-items: center !important;
                justify-content: initial !important;
                gap: 16px 20px !important;
                min-height: 88px !important;
                padding: 17px 34px !important;
                flex-wrap: nowrap !important;
            }

            .app-header.spendly-header-layout > div:first-child {
                display: block !important;
                min-width: 0 !important;
            }

            .app-header.spendly-header-layout .current-date {
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                width: fit-content !important;
                max-width: 100% !important;
                margin: 0 !important;
                white-space: nowrap !important;
            }

            /* AUTHENTICATION CONTROLS */

            .app-header.spendly-header-layout .spendly-session-controls {
                display: flex !important;
                align-items: center !important;
                justify-content: flex-end !important;
                gap: 12px !important;
                min-width: 0 !important;
                width: auto !important;
                margin: 0 !important;
            }

            .app-header.spendly-header-layout .spendly-session-email {
                display: block !important;
                min-width: 0 !important;
                max-width: 260px !important;
                overflow: hidden !important;
                text-overflow: ellipsis !important;
                white-space: nowrap !important;
                color: var(--text) !important;
                font-size: 12px !important;
                font-weight: 650 !important;
            }

            .app-header.spendly-header-layout .spendly-logout-button {
                flex: 0 0 auto !important;
                min-height: 38px !important;
                padding: 8px 15px !important;
                border: 1px solid var(--border-strong) !important;
                border-radius: var(--radius-sm) !important;
                background: var(--surface) !important;
                color: var(--text) !important;
                font-size: 12px !important;
                font-weight: 700 !important;
                white-space: nowrap !important;
                cursor: pointer !important;
                transition: var(--transition) !important;
            }

            .app-header.spendly-header-layout .spendly-logout-button:hover:not(:disabled) {
                color: var(--danger) !important;
                border-color: var(--danger) !important;
            }

            .app-header.spendly-header-layout .spendly-logout-button:disabled {
                opacity: 0.65 !important;
                cursor: not-allowed !important;
            }

            /* ======================================
               TABLET AND MOBILE
               ====================================== */

            @media (max-width: 900px) {

                .app-header.spendly-header-layout {
                    display: flex !important;
                    flex-direction: column !important;
                    align-items: stretch !important;
                    justify-content: flex-start !important;
                    flex-wrap: nowrap !important;
                    gap: 8px !important;
                    width: 100% !important;
                    min-height: 0 !important;
                    padding: 12px 16px !important;
                }

                /* The mobile navigation bar already
                   displays the Spendly brand. */

                .app-header.spendly-header-layout > div:first-child {
                    display: none !important;
                }

                .app-header.spendly-header-layout .current-date {
                    display: flex !important;
                    flex-direction: column !important;
                    align-items: flex-start !important;
                    justify-content: center !important;
                    width: fit-content !important;
                    max-width: 100% !important;
                    padding: 7px 11px !important;
                    margin: 0 !important;
                    font-size: 11px !important;
                    line-height: 1.35 !important;
                    white-space: normal !important;
                    text-align: left !important;
                }

                .app-header.spendly-header-layout .current-date::before {
                    content: "TODAY";
                    display: block;
                    margin-bottom: 2px;
                    color: var(--muted);
                    font-size: 9px;
                    font-weight: 800;
                    letter-spacing: 1px;
                }

                .app-header.spendly-header-layout .spendly-session-controls {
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

                .app-header.spendly-header-layout .spendly-session-email {
                    flex: 1 1 auto !important;
                    min-width: 0 !important;
                    max-width: none !important;
                    overflow: hidden !important;
                    text-overflow: ellipsis !important;
                    white-space: nowrap !important;
                    font-size: 11px !important;
                }

                .app-header.spendly-header-layout .spendly-logout-button {
                    flex: 0 0 auto !important;
                    min-height: 36px !important;
                    padding: 7px 12px !important;
                    margin: 0 !important;
                    font-size: 11px !important;
                }
            }

            /* SMALL PHONES */

            @media (max-width: 380px) {

                .app-header.spendly-header-layout {
                    padding: 10px 12px !important;
                    gap: 7px !important;
                }

                .app-header.spendly-header-layout .spendly-session-controls {
                    gap: 6px !important;
                }

                .app-header.spendly-header-layout .spendly-session-email {
                    font-size: 10px !important;
                }

                .app-header.spendly-header-layout .spendly-logout-button {
                    padding: 6px 9px !important;
                    font-size: 10px !important;
                }
            }
        `;

        document.head.appendChild(style);
    }

    // navigation.js injects its mobile styles during its
    // deferred execution. Install our header styles after
    // that so the responsive header rules take priority.

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            installHeaderStyles,
            { once: true }
        );
    } else {
        installHeaderStyles();
    }

    // ==========================================
    // 9. DASHBOARD SESSION CONTROLS
    // ==========================================

    function createSessionControls(user) {
        if (!header) return;

        header.classList.add("spendly-header-layout");

        let controls = header.querySelector(
            ".spendly-session-controls"
        );

        if (!controls) {
            controls = document.createElement("div");
            controls.className = "spendly-session-controls";

            const email = document.createElement("span");
            email.className = "spendly-session-email";
            email.id = "spendly-session-email";

            const logoutButton = document.createElement("button");
            logoutButton.type = "button";
            logoutButton.className = "spendly-logout-button";
            logoutButton.textContent = "Sign Out";

            logoutButton.addEventListener("click", async () => {
                if (logoutButton.disabled) return;

                logoutButton.disabled = true;
                logoutButton.textContent = "Signing out...";

                try {
                    const { error } = await supabase.auth.signOut();

                    if (error) throw error;

                    handleNoSession();
                    redirectTo(LOGIN_URL);

                } catch (error) {
                    console.error(
                        "Spendly Logout Error:",
                        error
                    );

                    logoutButton.disabled = false;
                    logoutButton.textContent = "Sign Out";

                    alert(
                        error.message ||
                        "Could not sign out. Please try again."
                    );
                }
            });

            controls.appendChild(email);
            controls.appendChild(logoutButton);

            header.appendChild(controls);
        }

        const emailElement = controls.querySelector(
            "#spendly-session-email"
        );

        if (emailElement) {
            emailElement.textContent =
                user.email || "Signed-in user";
        }
    }

    // ==========================================
    // 10. HANDLE VERIFIED SESSION
    // ==========================================

    function handleSession(session) {
        if (!session?.user) {
            handleNoSession();
            return;
        }

        // Establish the user-data boundary before notifying
        // other application modules about authentication.
        const managerReady = setUserDataSession(session);

        if (!managerReady) {
            document.documentElement.classList.add(
                "spendly-auth-pending"
            );
            return;
        }

        currentSession = session;

        createSessionControls(session.user);

        document.documentElement.classList.remove(
            "spendly-auth-pending"
        );

        console.log(
            "Spendly: Dashboard authentication verified."
        );
    }

    // ==========================================
    // 11. DASHBOARD AUTH STATE LISTENER
    // ==========================================

    supabase.auth.onAuthStateChange((event, session) => {
        authEventVersion++;

        if (event === "INITIAL_SESSION") {
            if (session?.user) {
                handleSession(session);
                dispatchInitialSession(session);
            } else {
                handleNoSession();
                dispatchInitialSession(null);
                redirectTo(LOGIN_URL);
            }

            return;
        }

        if (event === "SIGNED_OUT" || !session?.user) {
            handleNoSession();
            dispatchAuthEvent(event, null);
            redirectTo(LOGIN_URL);
            return;
        }

        handleSession(session);
        dispatchAuthEvent(event, session);
    });

    // ==========================================
    // 12. VERIFY DASHBOARD SESSION
    // ==========================================

    async function initializeDashboardAuth() {
        const startingVersion = authEventVersion;

        try {
            const { data, error } =
                await supabase.auth.getSession();

            if (error) throw error;

            // An auth event occurred while getSession() was running.
            // Do not allow an older result to overwrite newer state.
            if (startingVersion !== authEventVersion) {
                return;
            }

            if (!data.session?.user) {
                handleNoSession();
                redirectTo(LOGIN_URL);
                return;
            }

            handleSession(data.session);
            dispatchInitialSession(data.session);

        } catch (error) {
            console.error(
                "Spendly Dashboard Auth Error:",
                error
            );

            handleNoSession();
            redirectTo(LOGIN_URL);
        }
    }

    // ==========================================
    // 13. PUBLIC AUTHENTICATION HELPERS
    // ==========================================

    window.spendlyAuth = {
        getCurrentUser() {
            return currentSession?.user || null;
        },

        getCurrentSession() {
            return currentSession;
        },

        async signOut() {
            const { error } = await supabase.auth.signOut();

            if (error) throw error;

            handleNoSession();
            redirectTo(LOGIN_URL);
        }
    };

    // ==========================================
    // 14. START AUTHENTICATION
    // ==========================================

    initializeDashboardAuth();

    console.log(
        "Spendly: Dashboard authentication initialized."
    );

})();

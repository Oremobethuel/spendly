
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

    const DASHBOARD_URL = "index.html";
    const LOGIN_URL = "login.html";

    const isLoginPage = Boolean(
        document.getElementById("spendly-auth-form")
    );

    let currentSession = null;
    let redirecting = false;
    let initialSessionDispatched = false;

    // ==========================================
    // 1. SHARED AUTHENTICATION HELPERS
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
        if (!session || initialSessionDispatched) return;

        initialSessionDispatched = true;

        dispatchAuthEvent("INITIAL_SESSION", session);
    }

    function redirectTo(url) {
        if (redirecting) return;

        redirecting = true;
        window.location.replace(url);
    }

    // ==========================================
    // 2. LOGIN PAGE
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
        // 3. LOGIN AND REGISTRATION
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
                            password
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
        // 4. CHECK EXISTING LOGIN SESSION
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
        // 5. LOGIN AUTH STATE LISTENER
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
    // 6. DASHBOARD SESSION CONTROLS
    // ==========================================

    const header = document.querySelector(".app-header");

    function createSessionControls(user) {
        if (!header) return;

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
    // 7. HANDLE VERIFIED SESSION
    // ==========================================

    function handleSession(session) {
        if (!session?.user) {
            currentSession = null;
            return;
        }

        currentSession = session;

        createSessionControls(session.user);

        // Reveal the dashboard after a valid session is found.
        document.documentElement.classList.remove(
            "spendly-auth-pending"
        );

        console.log(
            "Spendly: Dashboard authentication verified."
        );
    }

    // ==========================================
    // 8. DASHBOARD AUTH STATE LISTENER
    // ==========================================

    supabase.auth.onAuthStateChange((event, session) => {

        if (event === "INITIAL_SESSION") {
            if (session?.user) {
                handleSession(session);
                dispatchInitialSession(session);
            } else {
                currentSession = null;
                redirectTo(LOGIN_URL);
            }

            return;
        }

        dispatchAuthEvent(event, session);

        if (event === "SIGNED_OUT") {
            currentSession = null;
            redirectTo(LOGIN_URL);
            return;
        }

        if (!session?.user) {
            currentSession = null;
            redirectTo(LOGIN_URL);
            return;
        }

        handleSession(session);
    });

    // ==========================================
    // 9. VERIFY DASHBOARD SESSION
    // ==========================================

    async function initializeDashboardAuth() {
        try {
            const { data, error } =
                await supabase.auth.getSession();

            if (error) throw error;

            if (!data.session?.user) {
                currentSession = null;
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

            // Keep the dashboard hidden if verification fails.
            redirectTo(LOGIN_URL);
        }
    }

    // ==========================================
    // 10. PUBLIC AUTHENTICATION HELPERS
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

            redirectTo(LOGIN_URL);
        }
    };

    // ==========================================
    // 11. START AUTHENTICATION
    // ==========================================

    initializeDashboardAuth();

    console.log(
        "Spendly: Dashboard authentication initialized."
    );

})();

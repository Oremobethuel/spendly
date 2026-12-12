
// ==========================================
// SPENDLY - SUPABASE AUTHENTICATION
// ==========================================

(() => {
    "use strict";

    const supabase = window.spendlySupabase;

    if (!supabase) {
        console.error(
            "Spendly Auth: Supabase client is unavailable."
        );
        return;
    }

    const main = document.querySelector("main");

    if (!main) {
        console.error(
            "Spendly Auth: Main element was not found."
        );
        return;
    }

    // ==========================================
    // 1. CREATE AUTHENTICATION INTERFACE
    // ==========================================

    const authSection = document.createElement("section");

    authSection.id = "spendly-auth";
    authSection.className = "section-card";

    authSection.innerHTML = `
        <div class="section-heading">
            <div>
                <h2>Your Spendly Account</h2>
                <p>Sign in to access your personal account.</p>
            </div>
        </div>

        <div id="spendly-auth-form-area">
            <form id="spendly-auth-form">

                <div class="form-group">
                    <label for="spendly-auth-email">
                        Email address
                    </label>

                    <input
                        type="email"
                        id="spendly-auth-email"
                        placeholder="you@example.com"
                        autocomplete="email"
                        required
                    >
                </div>

                <div class="form-group">
                    <label for="spendly-auth-password">
                        Password
                    </label>

                    <input
                        type="password"
                        id="spendly-auth-password"
                        placeholder="Enter your password"
                        autocomplete="current-password"
                        minlength="6"
                        required
                    >
                </div>

                <div class="spendly-auth-actions">
                    <button
                        type="submit"
                        class="primary-button"
                        id="spendly-login-button"
                    >
                        Log In
                    </button>

                    <button
                        type="button"
                        class="secondary-button"
                        id="spendly-signup-button"
                    >
                        Create Account
                    </button>
                </div>

            </form>
        </div>

        <div id="spendly-auth-user" hidden>
            <p>You are signed in as:</p>

            <h3 id="spendly-auth-user-email"></h3>

            <button
                type="button"
                class="secondary-button"
                id="spendly-logout-button"
            >
                Sign Out
            </button>
        </div>

        <p
            id="spendly-auth-status"
            class="backup-status"
            role="status"
            aria-live="polite"
        ></p>
    `;

    const welcomePanel = main.querySelector(".welcome-panel");

    if (welcomePanel) {
        main.insertBefore(authSection, welcomePanel);
    } else {
        main.prepend(authSection);
    }

    // ==========================================
    // 2. ELEMENT REFERENCES
    // ==========================================

    const authForm = document.getElementById(
        "spendly-auth-form"
    );

    const emailInput = document.getElementById(
        "spendly-auth-email"
    );

    const passwordInput = document.getElementById(
        "spendly-auth-password"
    );

    const loginButton = document.getElementById(
        "spendly-login-button"
    );

    const signupButton = document.getElementById(
        "spendly-signup-button"
    );

    const logoutButton = document.getElementById(
        "spendly-logout-button"
    );

    const formArea = document.getElementById(
        "spendly-auth-form-area"
    );

    const userArea = document.getElementById(
        "spendly-auth-user"
    );

    const userEmail = document.getElementById(
        "spendly-auth-user-email"
    );

    const statusMessage = document.getElementById(
        "spendly-auth-status"
    );

    // ==========================================
    // 3. AUTHENTICATION STATUS
    // ==========================================

    function showStatus(message, isError = false) {
        statusMessage.textContent = message;

        statusMessage.style.color = isError
            ? "#dc2626"
            : "#15803d";
    }

    function setLoading(isLoading) {
        loginButton.disabled = isLoading;
        signupButton.disabled = isLoading;
        logoutButton.disabled = isLoading;

        loginButton.textContent = isLoading
            ? "Please wait..."
            : "Log In";

        signupButton.textContent = isLoading
            ? "Please wait..."
            : "Create Account";
    }

    function updateInterface(session) {
        const user = session?.user;

        if (user) {
            formArea.hidden = true;
            userArea.hidden = false;

            userEmail.textContent =
                user.email || "Signed-in user";

            showStatus("Your Spendly account is active.");
        } else {
            formArea.hidden = false;
            userArea.hidden = true;

            userEmail.textContent = "";
        }
    }

    // ==========================================
    // 4. LOG IN
    // ==========================================

    authForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const email = emailInput.value.trim();
        const password = passwordInput.value;

        setLoading(true);
        showStatus("Signing in...");

        try {
            const { error } =
                await supabase.auth.signInWithPassword({
                    email,
                    password
                });

            if (error) {
                throw error;
            }

            passwordInput.value = "";

            showStatus("Successfully signed in!");

        } catch (error) {
            console.error("Spendly Login Error:", error);

            showStatus(error.message, true);

        } finally {
            setLoading(false);
        }
    });

    // ==========================================
    // 5. CREATE ACCOUNT
    // ==========================================

    signupButton.addEventListener("click", async () => {
        const email = emailInput.value.trim();
        const password = passwordInput.value;

        if (!email || !password) {
            showStatus(
                "Enter your email address and password first.",
                true
            );
            return;
        }

        if (password.length < 6) {
            showStatus(
                "Your password must contain at least 6 characters.",
                true
            );
            return;
        }

        setLoading(true);
        showStatus("Creating your account...");

        try {
            const { data, error } =
                await supabase.auth.signUp({
                    email,
                    password
                });

            if (error) {
                throw error;
            }

            passwordInput.value = "";

            if (data.session) {
                showStatus("Account created successfully!");
            } else {
                showStatus(
                    "Account created! Check your email for the confirmation link before logging in."
                );
            }

        } catch (error) {
            console.error("Spendly Signup Error:", error);

            showStatus(error.message, true);

        } finally {
            setLoading(false);
        }
    });

    // ==========================================
    // 6. SIGN OUT
    // ==========================================

    logoutButton.addEventListener("click", async () => {
        setLoading(true);
        showStatus("Signing out...");

        try {
            const { error } = await supabase.auth.signOut();

            if (error) {
                throw error;
            }

            showStatus("You have signed out successfully.");

        } catch (error) {
            console.error("Spendly Logout Error:", error);

            showStatus(error.message, true);

        } finally {
            setLoading(false);
        }
    });

    // ==========================================
    // 7. CHECK EXISTING SESSION
    // ==========================================

    async function initializeAuth() {
        try {
            const { data, error } =
                await supabase.auth.getSession();

            if (error) {
                throw error;
            }

            updateInterface(data.session);

        } catch (error) {
            console.error(
                "Spendly Session Error:",
                error
            );

            showStatus(
                "Could not check your login status. Please refresh.",
                true
            );
        }
    }

    // ==========================================
    // 8. LISTEN FOR AUTH CHANGES
    // ==========================================

    supabase.auth.onAuthStateChange(
        (event, session) => {
            updateInterface(session);

            window.dispatchEvent(
                new CustomEvent("spendly:auth-changed", {
                    detail: {
                        event,
                        session,
                        user: session?.user || null
                    }
                })
            );

            console.log(
                "Spendly Auth: Authentication state changed:",
                event
            );
        }
    );

    // ==========================================
    // 9. INITIALIZE
    // ==========================================

    initializeAuth();

    console.log(
        "Spendly Authentication module loaded successfully."
    );

})();

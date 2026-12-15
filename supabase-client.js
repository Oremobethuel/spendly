
// ==========================================
// SPENDLY - SUPABASE CLIENT
// ==========================================

(() => {
    "use strict";

    // --------------------------------------
    // 1. READ CONFIGURATION
    // --------------------------------------

    const config = window.SPENDLY_CONFIG;

    if (!window.supabase) {
        console.error("Spendly: Supabase library is unavailable.");
        return;
    }

    if (!config || !config.url || !config.publishableKey) {
        console.error("Spendly: Supabase configuration is missing.");
        return;
    }

    // --------------------------------------
    // 2. INITIALIZE SUPABASE
    // --------------------------------------

    window.spendlySupabase = window.supabase.createClient(
        config.url,
        config.publishableKey
    );

    console.log("Spendly: Supabase client initialized.");

    // --------------------------------------
    // 3. DETECT LOGIN PAGE
    // --------------------------------------

    const isLoginPage = Boolean(
        document.getElementById("spendly-auth-form")
    );

    if (isLoginPage) {
        console.log(
            "Spendly: Login page detected. Dashboard modules skipped."
        );

        return;
    }

    // --------------------------------------
    // 4. LOAD PRODUCTION CLOUD MODULES
    // --------------------------------------

    // Developer testing interface intentionally excluded.
    // Core cloud functionality remains enabled.

    const cloudModules = [
        "supabase-data.js",
        "budgets-cloud.js",
        "recurring-cloud.js",
        "transactions-cloud.js"
    ];

    function loadModule(index) {
        if (index >= cloudModules.length) {
            console.log(
                "Spendly: All production cloud modules loaded successfully."
            );

            return;
        }

        const script = document.createElement("script");

        script.src = cloudModules[index];

        script.onload = () => {
            console.log(
                `Spendly: Loaded ${cloudModules[index]}`
            );

            loadModule(index + 1);
        };

        script.onerror = () => {
            console.error(
                `Spendly: Failed to load ${cloudModules[index]}`
            );
        };

        document.body.appendChild(script);
    }

    loadModule(0);

})();

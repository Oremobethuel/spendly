
// ==========================================
// SPENDLY - SUPABASE CLIENT
// ==========================================

(() => {
    "use strict";

    if (!window.supabase) {
        console.error("Spendly: Supabase library could not be loaded.");
        return;
    }

    const config = window.SPENDLY_CONFIG;

    if (!config || !config.url || !config.publishableKey) {
        console.error("Spendly: Supabase configuration is missing.");
        return;
    }

    try {
        window.spendlySupabase = window.supabase.createClient(
            config.url,
            config.publishableKey
        );

        console.log(
            "Spendly: Supabase client initialized successfully."
        );

        const scripts = [
            "supabase-data.js",
            "budgets-cloud.js",
            "recurring-cloud.js",
            "transactions-cloud.js",
            "cloud-test.js"
        ];

        function loadNextScript(index) {
            if (index >= scripts.length) {
                return;
            }

            const script = document.createElement("script");
            script.src = scripts[index];

            script.onload = () => {
                console.log(
                    "Spendly: " + scripts[index] +
                    " loaded successfully."
                );

                loadNextScript(index + 1);
            };

            script.onerror = () => {
                console.error(
                    "Spendly: Failed to load " + scripts[index]
                );
            };

            document.head.appendChild(script);
        }

        loadNextScript(0);

    } catch (error) {
        console.error(
            "Spendly: Supabase initialization failed:",
            error
        );
    }
})();

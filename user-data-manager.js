
// ==========================================
// SPENDLY - CENTRAL USER DATA MANAGER
// USER ISOLATION + SAFE LOCAL STORAGE
// ==========================================

(() => {
    "use strict";

    // --------------------------------------
    // 1. CONFIGURATION
    // --------------------------------------

    const VERSION = 1;

    const LEGACY_SNAPSHOT_KEY =
        "spendlyLegacyDataSnapshot_v1";

    // Only these known financial storage keys may be
    // accessed through the user-specific storage API.
    const ALLOWED_KEYS = new Set([
        "spendlyTransactions",
        "spendlyBudgets",
        "spendlyRecurring",
        "spendlySavingsGoals",
        "spendlyAccounts",
        "spendlyTransfers",
        "spendlyTransactionNotes",
        "spendlyAccountPrivacySettings",
        "spendlyHideAccountAmounts"
    ]);

    // --------------------------------------
    // 2. SESSION STATE
    // --------------------------------------

    let activeUserId = null;
    let sessionReady = false;
    let sessionGeneration = 0;

    let sessionStatus = "initializing";

    // --------------------------------------
    // 3. VALIDATION
    // --------------------------------------

    function validateStorageKey(key) {
        if (
            typeof key !== "string" ||
            !ALLOWED_KEYS.has(key)
        ) {
            throw new Error(
                "Spendly Data Manager: Unapproved storage key."
            );
        }

        return key;
    }

    function validateUserId(userId) {
        if (
            typeof userId !== "string" ||
            !userId.trim()
        ) {
            throw new Error(
                "Spendly Data Manager: A valid user ID is required."
            );
        }

        return userId;
    }

    function getScopedKey(userId, storageKey) {
        validateUserId(userId);
        validateStorageKey(storageKey);

        return (
            "spendly:user:" +
            encodeURIComponent(userId) +
            ":" +
            storageKey
        );
    }

    function getActiveScopedKey(storageKey) {
        if (!sessionReady || !activeUserId) {
            throw new Error(
                "Spendly Data Manager: No authenticated user is ready."
            );
        }

        return getScopedKey(activeUserId, storageKey);
    }

    // --------------------------------------
    // 4. SESSION MANAGEMENT
    // --------------------------------------

    function getSessionState() {
        return {
            userId: activeUserId,
            ready: sessionReady,
            generation: sessionGeneration,
            status: sessionStatus
        };
    }

    function setSession(session) {
        const nextUserId =
            session &&
            session.user &&
            typeof session.user.id === "string"
                ? session.user.id
                : null;

        const previousUserId = activeUserId;

        const identityChanged =
            previousUserId !== nextUserId;

        if (identityChanged) {
            sessionGeneration++;
        }

        activeUserId = nextUserId;
        sessionReady = true;

        sessionStatus = nextUserId
            ? "authenticated"
            : "signed-out";

        const detail = {
            previousUserId,
            userId: activeUserId,
            ready: sessionReady,
            generation: sessionGeneration,
            status: sessionStatus,
            changed: identityChanged
        };

        window.dispatchEvent(
            new CustomEvent(
                "spendly:user-data-session-changed",
                { detail }
            )
        );

        console.log(
            "Spendly Data Manager: Session updated.",
            sessionStatus
        );

        return getSessionState();
    }

    function invalidateSession() {
        const previousUserId = activeUserId;

        sessionGeneration++;
        activeUserId = null;
        sessionReady = true;
        sessionStatus = "signed-out";

        window.dispatchEvent(
            new CustomEvent(
                "spendly:user-data-session-changed",
                {
                    detail: {
                        previousUserId,
                        userId: null,
                        ready: true,
                        generation: sessionGeneration,
                        status: sessionStatus,
                        changed: previousUserId !== null
                    }
                }
            )
        );

        return getSessionState();
    }

    function isCurrentUser(userId, generation) {
        return (
            sessionReady &&
            Boolean(activeUserId) &&
            activeUserId === userId &&
            (
                generation === undefined ||
                generation === sessionGeneration
            )
        );
    }

    function requireActiveUser() {
        if (!sessionReady || !activeUserId) {
            throw new Error(
                "Spendly: Please sign in before accessing personal financial data."
            );
        }

        return activeUserId;
    }

    // --------------------------------------
    // 5. USER-SPECIFIC STORAGE
    // --------------------------------------

    function read(storageKey, fallbackValue = null) {
        const key = getActiveScopedKey(storageKey);

        try {
            const saved = localStorage.getItem(key);

            if (saved === null) {
                return fallbackValue;
            }

            return JSON.parse(saved);

        } catch (error) {
            console.error(
                "Spendly Data Manager: Could not read user data:",
                storageKey,
                error
            );

            throw error;
        }
    }

    function write(storageKey, value) {
        const key = getActiveScopedKey(storageKey);

        try {
            localStorage.setItem(
                key,
                JSON.stringify(value)
            );

            return true;

        } catch (error) {
            console.error(
                "Spendly Data Manager: Could not save user data:",
                storageKey,
                error
            );

            throw error;
        }
    }

    function remove(storageKey) {
        const key = getActiveScopedKey(storageKey);

        localStorage.removeItem(key);

        return true;
    }

    function has(storageKey) {
        const key = getActiveScopedKey(storageKey);

        return localStorage.getItem(key) !== null;
    }

    // --------------------------------------
    // 6. EXPLICIT USER-SCOPED ACCESS
    // --------------------------------------

    function readForUser(userId, storageKey, fallbackValue = null) {
        const key = getScopedKey(userId, storageKey);

        try {
            const saved = localStorage.getItem(key);

            return saved === null
                ? fallbackValue
                : JSON.parse(saved);

        } catch (error) {
            console.error(
                "Spendly Data Manager: Could not read scoped data:",
                error
            );

            throw error;
        }
    }

    function writeForUser(userId, storageKey, value) {
        const key = getScopedKey(userId, storageKey);

        localStorage.setItem(
            key,
            JSON.stringify(value)
        );

        return true;
    }

    function hasForUser(userId, storageKey) {
        const key = getScopedKey(userId, storageKey);

        return localStorage.getItem(key) !== null;
    }

    // --------------------------------------
    // 7. LEGACY DATA PROTECTION
    // --------------------------------------

    function hasLegacySnapshot() {
        return (
            localStorage.getItem(LEGACY_SNAPSHOT_KEY) !== null
        );
    }

    function captureLegacySnapshot() {
        // Never replace an existing snapshot.
        const existing = localStorage.getItem(
            LEGACY_SNAPSHOT_KEY
        );

        if (existing !== null) {
            return {
                created: false,
                alreadyExists: true,
                key: LEGACY_SNAPSHOT_KEY
            };
        }

        const legacyKeys = Array.from(ALLOWED_KEYS);

        const legacyData = {};

        legacyKeys.forEach(key => {
            const value = localStorage.getItem(key);

            if (value !== null) {
                // Preserve the original raw JSON string.
                legacyData[key] = value;
            }
        });

        const snapshot = {
            format: "spendly-legacy-snapshot",
            version: VERSION,
            createdAt: new Date().toISOString(),
            data: legacyData
        };

        // This writes a separate snapshot only.
        // Original storage keys are never modified.
        localStorage.setItem(
            LEGACY_SNAPSHOT_KEY,
            JSON.stringify(snapshot)
        );

        return {
            created: true,
            alreadyExists: false,
            key: LEGACY_SNAPSHOT_KEY,
            recordGroups: Object.keys(legacyData)
        };
    }

    function readLegacySnapshot() {
        const saved = localStorage.getItem(
            LEGACY_SNAPSHOT_KEY
        );

        if (saved === null) {
            return null;
        }

        try {
            const snapshot = JSON.parse(saved);

            if (
                !snapshot ||
                snapshot.format !== "spendly-legacy-snapshot" ||
                snapshot.version !== VERSION ||
                !snapshot.data ||
                typeof snapshot.data !== "object"
            ) {
                throw new Error(
                    "The legacy snapshot has an invalid format."
                );
            }

            return snapshot;

        } catch (error) {
            console.error(
                "Spendly Data Manager: Legacy snapshot could not be read:",
                error
            );

            throw error;
        }
    }

    // --------------------------------------
    // 8. SAFE ASYNC USER OPERATIONS
    // --------------------------------------

    async function runForActiveUser(callback) {
        if (typeof callback !== "function") {
            throw new Error(
                "Spendly Data Manager: A callback is required."
            );
        }

        const userId = requireActiveUser();
        const generation = sessionGeneration;

        const result = await callback({
            userId,
            generation
        });

        if (!isCurrentUser(userId, generation)) {
            throw new Error(
                "Spendly: The active account changed during this operation."
            );
        }

        return result;
    }

    // --------------------------------------
    // 9. PUBLIC API
    // --------------------------------------

    window.SpendlyUserData = Object.freeze({
        version: VERSION,

        getSessionState,
        getActiveUserId: () => activeUserId,
        isReady: () => sessionReady,
        isAuthenticated: () => (
            sessionReady && Boolean(activeUserId)
        ),

        setSession,
        invalidateSession,
        isCurrentUser,
        requireActiveUser,

        getScopedKey,

        read,
        write,
        remove,
        has,

        readForUser,
        writeForUser,
        hasForUser,

        hasLegacySnapshot,
        captureLegacySnapshot,
        readLegacySnapshot,

        runForActiveUser
    });

    console.log(
        "Spendly Data Manager: User isolation foundation loaded."
    );

})();

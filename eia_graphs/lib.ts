function deepFreeze<K, V>(obj: Map<K, V>): ReadonlyMap<K, V>;
function deepFreeze<T>(obj: Set<T>): ReadonlySet<T>;
function deepFreeze<T>(obj: T): Readonly<T>;
function deepFreeze<T>(obj: T): T {
    if (obj === null || typeof obj !== "object") {
        return obj;
    }

    // Handle Map
    if (obj instanceof Map) {
        obj.forEach((value) => {
            deepFreeze(value);
        });
        return Object.freeze(obj);
    }

    // Handle Set
    if (obj instanceof Set) {
        obj.forEach((value) => {
            deepFreeze(value);
        });
        return Object.freeze(obj);
    }

    // Recursively freeze properties (including arrays)
    Object.keys(obj).forEach((key) => {
        deepFreeze((obj as any)[key]);
    });

    return Object.freeze(obj);
}

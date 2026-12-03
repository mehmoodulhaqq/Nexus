
const STORAGE_PREFIX = "nexus:guest:";
const STORAGE_VERSION = 1;

function getStorageKey(key: string): string {
  return `${STORAGE_PREFIX}v${STORAGE_VERSION}:${key}`;
}

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function createGuestId(): string {
  if (!isBrowser()) {
    throw new Error("Guest IDs can only be created in the browser.");
  }

  return crypto.randomUUID();
}

export function readGuestValue<T>(key: string, fallback: T): T {
  if (!isBrowser()) {
    return fallback;
  }

  try {
    const value = window.localStorage.getItem(getStorageKey(key));

    if (!value) {
      return fallback;
    }

    return JSON.parse(value) as T;
  } catch (error) {
    console.error(`Could not read guest storage key "${key}".`, error);
    return fallback;
  }
}

export function writeGuestValue<T>(key: string, value: T): void {
  if (!isBrowser()) {
    throw new Error("Guest storage is only available in the browser.");
  }

  try {
    window.localStorage.setItem(
      getStorageKey(key),
      JSON.stringify(value),
    );
  } catch (error) {
    if (
      error instanceof DOMException &&
      (error.name === "QuotaExceededError" ||
        error.name === "NS_ERROR_DOM_QUOTA_REACHED")
    ) {
      throw new Error(
        "Your browser storage is full. Remove some data or attachments and try again.",
      );
    }

    throw new Error("Could not save your guest workspace data.");
  }
}

export function removeGuestValue(key: string): void {
  if (!isBrowser()) {
    return;
  }

  window.localStorage.removeItem(getStorageKey(key));
}

export function subscribeToGuestStorage(
  key: string,
  callback: () => void,
): () => void {
  if (!isBrowser()) {
    return () => {};
  }

  const storageKey = getStorageKey(key);

  function handleStorageChange(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) {
      callback();
    }
  }

  window.addEventListener("storage", handleStorageChange);

  return () => {
    window.removeEventListener("storage", handleStorageChange);
  };
}

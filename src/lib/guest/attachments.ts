
import { createGuestId } from "@/lib/guest/storage";

const DATABASE_NAME = "nexus-guest-attachments";
const DATABASE_VERSION = 1;
const STORE_NAME = "attachments";

export interface GuestAttachment {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  projectId: string | null;
  createdAt: string;
}

interface StoredGuestAttachment extends GuestAttachment {
  blob: Blob;
}

function isBrowser(): boolean {
  return typeof window !== "undefined" && "indexedDB" in window;
}

function openDatabase(): Promise<IDBDatabase> {
  if (!isBrowser()) {
    return Promise.reject(
      new Error("Guest file storage is only available in the browser."),
    );
  }

  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(
      DATABASE_NAME,
      DATABASE_VERSION,
    );

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, {
          keyPath: "id",
        });
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      reject(
        request.error ??
          new Error("Could not open guest file storage."),
      );
    };

    request.onblocked = () => {
      reject(
        new Error(
          "Guest file storage is blocked by another open tab. Close other Nexus tabs and try again.",
        ),
      );
    };
  });
}

function waitForTransaction(
  transaction: IDBTransaction,
): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();

    transaction.onerror = () => {
      reject(
        transaction.error ??
          new Error("Guest file storage transaction failed."),
      );
    };

    transaction.onabort = () => {
      reject(
        transaction.error ??
          new Error("Guest file storage transaction was aborted."),
      );
    };
  });
}

export async function saveGuestAttachment(
  file: File,
  projectId: string | null = null,
): Promise<GuestAttachment> {
  const database = await openDatabase();

  try {
    const attachment: StoredGuestAttachment = {
      id: createGuestId(),
      fileName: file.name,
      fileType: file.type || "application/octet-stream",
      fileSize: file.size,
      projectId,
      createdAt: new Date().toISOString(),
      blob: file,
    };

    const transaction = database.transaction(
      STORE_NAME,
      "readwrite",
    );

    transaction.objectStore(STORE_NAME).put(attachment);

    await waitForTransaction(transaction);

    return {
      id: attachment.id,
      fileName: attachment.fileName,
      fileType: attachment.fileType,
      fileSize: attachment.fileSize,
      projectId: attachment.projectId,
      createdAt: attachment.createdAt,
    };
  } finally {
    database.close();
  }
}

export async function getGuestAttachment(
  id: string,
): Promise<{
  attachment: GuestAttachment;
  blob: Blob;
} | null> {
  const database = await openDatabase();

  try {
    const transaction = database.transaction(
      STORE_NAME,
      "readonly",
    );

    const request = transaction.objectStore(STORE_NAME).get(id);

    const result = await new Promise<
      StoredGuestAttachment | undefined
    >((resolve, reject) => {
      request.onsuccess = () => {
        resolve(request.result as StoredGuestAttachment | undefined);
      };

      request.onerror = () => {
        reject(
          request.error ??
            new Error("Could not retrieve the guest attachment."),
        );
      };
    });

    if (!result) {
      return null;
    }

    const { blob, ...attachment } = result;

    return {
      attachment,
      blob,
    };
  } finally {
    database.close();
  }
}

export async function getGuestAttachments(
  projectId?: string,
): Promise<GuestAttachment[]> {
  const database = await openDatabase();

  try {
    const transaction = database.transaction(
      STORE_NAME,
      "readonly",
    );

    const request = transaction.objectStore(STORE_NAME).getAll();

    const results = await new Promise<StoredGuestAttachment[]>(
      (resolve, reject) => {
        request.onsuccess = () => {
          resolve(
            request.result as StoredGuestAttachment[],
          );
        };

        request.onerror = () => {
          reject(
            request.error ??
              new Error("Could not list guest attachments."),
          );
        };
      },
    );

    return results
      .filter((item) =>
        projectId === undefined
          ? true
          : item.projectId === projectId,
      )
      .map((item) => ({
        id: item.id,
        fileName: item.fileName,
        fileType: item.fileType,
        fileSize: item.fileSize,
        projectId: item.projectId,
        createdAt: item.createdAt,
      }))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime(),
      );
  } finally {
    database.close();
  }
}

export async function deleteGuestAttachment(
  id: string,
): Promise<void> {
  const database = await openDatabase();

  try {
    const transaction = database.transaction(
      STORE_NAME,
      "readwrite",
    );

    transaction.objectStore(STORE_NAME).delete(id);

    await waitForTransaction(transaction);
  } finally {
    database.close();
  }
}

export async function deleteGuestAttachments(
  ids: string[],
): Promise<void> {
  if (ids.length === 0) return;

  const database = await openDatabase();

  try {
    const transaction = database.transaction(
      STORE_NAME,
      "readwrite",
    );
    const completion = waitForTransaction(transaction);
    const store = transaction.objectStore(STORE_NAME);

    for (const id of ids) {
      store.delete(id);
    }

    await completion;
  } finally {
    database.close();
  }
}

export async function createGuestAttachmentUrl(
  id: string,
): Promise<string | null> {
  const result = await getGuestAttachment(id);

  if (!result) {
    return null;
  }

  return URL.createObjectURL(result.blob);
}

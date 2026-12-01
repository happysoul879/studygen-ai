
const DATABASE_NAME = "STUDYGEN_DATABASE";
const DATABASE_VERSION = 1;
const STORE_NAME = "conversations";
const CONVERSATION_ID = "main";

let databasePromise = null;

// Open or create the database.
function openDatabase() {
  if (databasePromise) {
    return databasePromise;
  }

  databasePromise = new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("Your browser does not support IndexedDB."));
      return;
    }

    const request = indexedDB.open(
      DATABASE_NAME,
      DATABASE_VERSION
    );

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, {
          keyPath: "id"
        });
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      databasePromise = null;
      reject(request.error || new Error("Could not open the database."));
    };

    request.onblocked = () => {
      reject(new Error("Database upgrade is blocked by another browser tab."));
    };
  });

  return databasePromise;
}

// Save the conversation.
export async function saveConversation(messages) {
  const database = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      STORE_NAME,
      "readwrite"
    );

    const store = transaction.objectStore(STORE_NAME);

    store.put({
      id: CONVERSATION_ID,
      messages,
      updatedAt: new Date().toISOString()
    });

    transaction.oncomplete = () => resolve(true);

    transaction.onerror = () => {
      reject(transaction.error || new Error("Could not save conversation."));
    };

    transaction.onabort = () => {
      reject(transaction.error || new Error("Conversation save was cancelled."));
    };
  });
}

// Load the saved conversation.
export async function loadConversation() {
  const database = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      STORE_NAME,
      "readonly"
    );

    const request = transaction
      .objectStore(STORE_NAME)
      .get(CONVERSATION_ID);

    request.onsuccess = () => {
      resolve(request.result?.messages || []);
    };

    request.onerror = () => {
      reject(request.error || new Error("Could not load conversation."));
    };
  });
}

// Delete the saved conversation.
export async function clearConversation() {
  const database = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      STORE_NAME,
      "readwrite"
    );

    transaction.objectStore(STORE_NAME).delete(CONVERSATION_ID);

    transaction.oncomplete = () => resolve(true);

    transaction.onerror = () => {
      reject(transaction.error || new Error("Could not clear conversation."));
    };

    transaction.onabort = () => {
      reject(transaction.error || new Error("Conversation deletion was cancelled."));
    };
  });
}

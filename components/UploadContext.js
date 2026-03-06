"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

const UploadContext = createContext(null);
const STORAGE_DB_NAME = "bgremover-upload-queue";
const STORAGE_STORE_NAME = "uploads";
const STORAGE_KEY = "current";

const defaultSettings = {
  quality: "preview",
  background: "transparent",
  format: "png",
};

const generateId = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

const isBlobUrl = (value) =>
  typeof value === "string" && value.startsWith("blob:");

function openUploadsDb() {
  if (typeof window === "undefined" || !window.indexedDB) {
    return Promise.resolve(null);
  }

  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(STORAGE_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORAGE_STORE_NAME)) {
        db.createObjectStore(STORAGE_STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error("Failed to open upload storage"));
  });
}

async function readPersistedUploads() {
  const db = await openUploadsDb();
  if (!db) return [];

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORAGE_STORE_NAME, "readonly");
    const store = transaction.objectStore(STORAGE_STORE_NAME);
    const request = store.get(STORAGE_KEY);

    request.onsuccess = () =>
      resolve(Array.isArray(request.result) ? request.result : []);
    request.onerror = () =>
      reject(request.error || new Error("Failed to read upload storage"));
    transaction.oncomplete = () => db.close();
    transaction.onerror = () =>
      reject(transaction.error || new Error("Failed to read upload storage"));
  });
}

async function writePersistedUploads(records) {
  const db = await openUploadsDb();
  if (!db) return;

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORAGE_STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORAGE_STORE_NAME);
    store.put(records, STORAGE_KEY);
    transaction.oncomplete = () => {
      db.close();
      resolve();
    };
    transaction.onerror = () =>
      reject(transaction.error || new Error("Failed to save uploads"));
  });
}

function serializeUpload(item) {
  if (!(item?.file instanceof Blob)) return null;

  return {
    id: item.id || generateId(),
    file: item.file,
    name: item.name || item.file.name,
    size: item.size || item.file.size,
    type: item.type || item.file.type,
    lastModified: item.file.lastModified || Date.now(),
    status: item.status || "pending",
    error: item.error || "",
    settings: { ...defaultSettings, ...item.settings },
    resultBlob: item.resultBlob instanceof Blob ? item.resultBlob : null,
    resultOriginalBlob:
      item.resultOriginalBlob instanceof Blob ? item.resultOriginalBlob : null,
    editedAt: item.editedAt ?? null,
  };
}

function deserializeUpload(item) {
  if (!(item?.file instanceof Blob)) return null;

  const file =
    item.file instanceof File
      ? item.file
      : new File([item.file], item.name || "upload", {
          type: item.type || item.file.type || "application/octet-stream",
          lastModified: item.lastModified || Date.now(),
        });
  const resultBlob = item.resultBlob instanceof Blob ? item.resultBlob : null;
  const resultOriginalBlob =
    item.resultOriginalBlob instanceof Blob ? item.resultOriginalBlob : null;

  return {
    id: item.id || generateId(),
    file,
    name: item.name || file.name,
    size: resultBlob?.size ?? item.size ?? file.size,
    type: item.type || file.type,
    previewUrl: URL.createObjectURL(file),
    resultUrl: resultBlob ? URL.createObjectURL(resultBlob) : null,
    resultOriginalUrl: resultOriginalBlob
      ? URL.createObjectURL(resultOriginalBlob)
      : null,
    resultBlob,
    resultOriginalBlob,
    resultDataUrl: null,
    resultOriginalDataUrl: null,
    status: item.status || "pending",
    error: item.error || "",
    settings: { ...defaultSettings, ...item.settings },
    editedAt: item.editedAt ?? null,
  };
}

function createPersistedEntry(file) {
  if (!(file instanceof Blob)) return null;
  return {
    id: generateId(),
    file,
    name: file.name,
    size: file.size,
    type: file.type,
    lastModified: file.lastModified || Date.now(),
    status: "pending",
    error: "",
    settings: { ...defaultSettings },
    resultBlob: null,
    resultOriginalBlob: null,
    editedAt: null,
  };
}

function createUploadEntry(file) {
  return {
    id: generateId(),
    file,
    name: file.name,
    size: file.size,
    type: file.type,
    previewUrl: URL.createObjectURL(file),
    resultUrl: null,
    resultOriginalUrl: null,
    resultBlob: null,
    resultOriginalBlob: null,
    resultDataUrl: null,
    resultOriginalDataUrl: null,
    status: "pending",
    error: "",
    settings: { ...defaultSettings },
  };
}

export function UploadProvider({ children }) {
  const [uploads, setUploads] = useState([]);
  const [hydrated, setHydrated] = useState(false);
  const uploadsRef = useRef(uploads);

  useEffect(() => {
    uploadsRef.current = uploads;
  }, [uploads]);

  const revokeUrls = useCallback((list) => {
    list.forEach((item) => {
      if (isBlobUrl(item.previewUrl)) URL.revokeObjectURL(item.previewUrl);
      if (isBlobUrl(item.resultUrl)) URL.revokeObjectURL(item.resultUrl);
      if (isBlobUrl(item.resultOriginalUrl))
        URL.revokeObjectURL(item.resultOriginalUrl);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;

    readPersistedUploads()
      .then((storedUploads) => {
        if (cancelled || !storedUploads.length) return;
        const restoredUploads = storedUploads
          .map(deserializeUpload)
          .filter(Boolean);
        if (restoredUploads.length) {
          setUploads(restoredUploads);
        }
      })
      .catch((error) => {
        console.error("Failed to restore queued uploads", error);
      })
      .finally(() => {
        if (!cancelled) {
          setHydrated(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return undefined;
    const persistedUploads = uploads.map(serializeUpload).filter(Boolean);
    writePersistedUploads(persistedUploads).catch((error) => {
      console.error("Failed to persist queued uploads", error);
    });
    return undefined;
  }, [uploads, hydrated]);

  const addUploads = useCallback((files) => {
    if (!files?.length) return [];
    let created = [];
    setUploads((prev) => {
      created = files.map((file) => createUploadEntry(file));
      return [...prev, ...created];
    });
    return created;
  }, []);

  const persistUploadsForRedirect = useCallback(async (files) => {
    if (!files?.length) return;
    const existing = uploadsRef.current.map(serializeUpload).filter(Boolean);
    const created = files
      .map((file) => createPersistedEntry(file))
      .filter(Boolean);
    await writePersistedUploads([...existing, ...created]);
  }, []);

  const updateUpload = useCallback((id, updater) => {
    setUploads((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next =
          typeof updater === "function"
            ? updater(item)
            : { ...item, ...updater };

        const preservingOriginalResult =
          item.resultUrl &&
          item.resultOriginalUrl &&
          item.resultUrl === item.resultOriginalUrl &&
          next.resultOriginalUrl === item.resultOriginalUrl;

        if (
          item.resultUrl &&
          item.resultUrl !== next.resultUrl &&
          next.resultUrl &&
          !preservingOriginalResult &&
          isBlobUrl(item.resultUrl)
        ) {
          URL.revokeObjectURL(item.resultUrl);
        }

        if (
          !next.resultUrl &&
          item.resultUrl &&
          item.resultUrl !== next.resultUrl &&
          !preservingOriginalResult &&
          isBlobUrl(item.resultUrl)
        ) {
          URL.revokeObjectURL(item.resultUrl);
        }

        if (
          item.resultOriginalUrl &&
          item.resultOriginalUrl !== next.resultOriginalUrl &&
          next.resultOriginalUrl &&
          isBlobUrl(item.resultOriginalUrl)
        ) {
          URL.revokeObjectURL(item.resultOriginalUrl);
        }

        if (
          !next.resultOriginalUrl &&
          item.resultOriginalUrl &&
          item.resultOriginalUrl !== next.resultOriginalUrl &&
          isBlobUrl(item.resultOriginalUrl)
        ) {
          URL.revokeObjectURL(item.resultOriginalUrl);
        }

        return next;
      }),
    );
  }, []);

  const removeUpload = useCallback((id) => {
    setUploads((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        if (isBlobUrl(target.previewUrl))
          URL.revokeObjectURL(target.previewUrl);
        if (isBlobUrl(target.resultUrl)) URL.revokeObjectURL(target.resultUrl);
        if (isBlobUrl(target.resultOriginalUrl))
          URL.revokeObjectURL(target.resultOriginalUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
  }, []);

  const clearUploads = useCallback(() => {
    revokeUrls(uploadsRef.current);
    setUploads([]);
  }, [revokeUrls]);

  const value = useMemo(
    () => ({
      uploads,
      addUploads,
      persistUploadsForRedirect,
      updateUpload,
      removeUpload,
      clearUploads,
      defaultSettings,
    }),
    [
      uploads,
      addUploads,
      persistUploadsForRedirect,
      updateUpload,
      removeUpload,
      clearUploads,
    ],
  );

  return (
    <UploadContext.Provider value={value}>{children}</UploadContext.Provider>
  );
}

export function useUploadContext() {
  const context = useContext(UploadContext);
  if (!context) {
    throw new Error("useUploadContext must be used within an UploadProvider");
  }
  return context;
}

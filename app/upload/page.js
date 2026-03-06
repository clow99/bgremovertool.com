"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useUploadContext } from "@/components/UploadContext";
import SiteHeader from "@/components/SiteHeader";
import SubscribeButton from "@/components/SubscribeButton";
import dynamic from "next/dynamic";

const ImageEditorModal = dynamic(
  () => import("@/components/ImageEditorModal"),
  {
    ssr: false,
  },
);

const backgroundOptions = [
  { value: "transparent", label: "Transparent (PNG only)" },
  { value: "white", label: "Solid white" },
];

const formatOptions = [
  { value: "png", label: "PNG (keeps transparency)" },
  { value: "jpg", label: "JPG (smaller file size)" },
];

const qualityOptions = [
  { value: "preview", label: "Preview (1 credit, fastest)" },
  { value: "full", label: "Full quality (1 credit, best edges)" },
];

const formatBytes = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const extractError = async (response, fallback) => {
  try {
    const data = await response.json();
    if (data?.error) return data.error;
  } catch (_) {
    /* noop */
  }
  return fallback;
};

const sanitizeFileName = (name) =>
  name
    .replace(/[^a-z0-9-_]/gi, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

const blobToDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to convert blob to data URL"));
      }
    };
    reader.onerror = () =>
      reject(new Error("Failed to convert blob to data URL"));
    reader.readAsDataURL(blob);
  });

const getDownloadFileName = (name, format) => {
  const baseName =
    sanitizeFileName(name.replace(/\.[^/.]+$/, "")) || "bgremover-output";
  const extension = format === "jpg" ? "jpg" : "png";
  return `${baseName}.${extension}`;
};

export default function UploadSettingsPage() {
  const router = useRouter();
  const { uploads, updateUpload, removeUpload, clearUploads } =
    useUploadContext();
  const { data: session, status } = useSession();
  const [processing, setProcessing] = useState(false);
  const [globalError, setGlobalError] = useState("");
  const [creditsRemaining, setCreditsRemaining] = useState(null);
  const [editingUploadId, setEditingUploadId] = useState(null);

  const editingUpload = useMemo(
    () => uploads.find((item) => item.id === editingUploadId) || null,
    [uploads, editingUploadId],
  );

  const broadcastCredits = useCallback((value) => {
    const numeric = Number(value);
    const normalized = Number.isFinite(numeric)
      ? Math.max(0, Math.trunc(numeric))
      : 0;
    setCreditsRemaining(normalized);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("credits:update", { detail: normalized }),
      );
      window.dispatchEvent(new CustomEvent("credits:refresh"));
    }
  }, []);

  useEffect(() => {
    if (status === "authenticated") {
      let cancelled = false;
      const load = async () => {
        try {
          const response = await fetch("/api/credits", { cache: "no-store" });
          if (!response.ok) throw new Error("Failed to load credits");
          const data = await response.json();
          if (!cancelled) {
            broadcastCredits(data?.credits ?? 0);
          }
        } catch (_) {
          if (!cancelled) {
            broadcastCredits(0);
          }
        }
      };
      load();
      return () => {
        cancelled = true;
      };
    }
    if (status === "unauthenticated") {
      broadcastCredits(0);
    }
  }, [status, broadcastCredits]);

  const totalSize = useMemo(
    () => uploads.reduce((sum, item) => sum + item.size, 0),
    [uploads],
  );

  const handleSettingChange = (id, key, value) => {
    updateUpload(id, (item) => ({
      ...item,
      settings: {
        ...item.settings,
        [key]: value,
      },
    }));
  };

  const handleEditorClose = useCallback(() => {
    setEditingUploadId(null);
  }, []);

  const handleEditorSave = useCallback(
    async (id, blob) => {
      if (!id || !blob) return;
      const url = URL.createObjectURL(blob);
      const dataUrl = await blobToDataUrl(blob);
      updateUpload(id, (item) => ({
        ...item,
        resultUrl: url,
        resultBlob: blob,
        resultDataUrl: dataUrl,
        size: blob.size,
        status: "done",
        editedAt: Date.now(),
      }));
      setEditingUploadId(null);
    },
    [updateUpload],
  );

  const handleRestoreOriginal = useCallback(
    (id) => {
      const target = uploads.find((item) => item.id === id);
      if (!target?.resultOriginalUrl) return;
      updateUpload(id, (item) => ({
        ...item,
        resultUrl: item.resultOriginalUrl,
        resultBlob: item.resultOriginalBlob,
        resultDataUrl: item.resultOriginalDataUrl,
        size:
          target.resultOriginalBlob?.size ??
          item.resultOriginalBlob?.size ??
          item.size,
        status: "done",
      }));
    },
    [updateUpload, uploads],
  );

  const handleProcess = async () => {
    if (status !== "authenticated") {
      signIn("google", { callbackUrl: "/upload" });
      return;
    }

    setProcessing(true);
    setGlobalError("");

    for (const upload of uploads) {
      updateUpload(upload.id, (item) => ({
        ...item,
        status: "processing",
        error: "",
        resultUrl: null,
        resultBlob: null,
        resultDataUrl: null,
      }));

      const params = new URLSearchParams({
        quality: upload.settings.quality,
        background: upload.settings.background,
        format: upload.settings.format,
      });

      try {
        const form = new FormData();
        form.append("file", upload.file);
        form.append("name", upload.name);

        const response = await fetch(`/api/remove-bg?${params.toString()}`, {
          method: "POST",
          body: form,
        });

        const creditsHeader = response.headers.get("x-credits-remaining");
        if (creditsHeader !== null) {
          const nextCredits = Number(creditsHeader);
          if (!Number.isNaN(nextCredits)) {
            broadcastCredits(nextCredits);
          }
        }

        if (!response.ok) {
          const message = await extractError(
            response,
            "Failed to process the image",
          );
          throw new Error(message);
        }

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const dataUrl = await blobToDataUrl(blob);
        const originalBlob = blob.slice(0, blob.size, blob.type);
        const originalDataUrl = await blobToDataUrl(originalBlob);

        updateUpload(upload.id, (item) => {
          const nextOriginalUrl =
            item.resultOriginalUrl ?? URL.createObjectURL(originalBlob);
          const nextOriginalBlob = item.resultOriginalBlob ?? originalBlob;
          const nextOriginalDataUrl =
            item.resultOriginalDataUrl ?? originalDataUrl;
          return {
            ...item,
            status: "done",
            resultUrl: url,
            resultBlob: blob,
            resultDataUrl: dataUrl,
            resultOriginalUrl: nextOriginalUrl,
            resultOriginalBlob: nextOriginalBlob,
            resultOriginalDataUrl: nextOriginalDataUrl,
            size: blob.size,
            error: "",
          };
        });
      } catch (error) {
        const message =
          error.message ||
          "Something went wrong while removing the background.";
        updateUpload(upload.id, (item) => ({
          ...item,
          status: "error",
          error: message,
        }));
        if (message === "Out of credits") {
          setGlobalError(
            "You are out of credits. Visit the pricing page to purchase more credits.",
          );
          broadcastCredits(0);
          break;
        } else {
          setGlobalError(
            (prev) =>
              prev ||
              "Some images could not be processed. Check the cards below for details.",
          );
        }
      }
    }

    setProcessing(false);
  };

  const handleClear = () => {
    clearUploads();
    setEditingUploadId(null);
    router.push("/#demo");
  };

  if (uploads.length === 0) {
    return (
      <div className="container mx-auto px-6 sm:px-10">
        <SiteHeader />
        <main className="flex min-h-[60vh] flex-col items-center justify-center gap-6 py-24 text-center text-slate-300">
          <p>No images queued yet.</p>
          <p className="max-w-md text-sm text-slate-400">
            Choose JPG or PNG files from the landing page and we&apos;ll keep
            them ready here while you sign in and process them.
          </p>
          <Link
            href="/#demo"
            className="rounded-full border border-white/20 px-5 py-2 text-sm font-semibold text-white transition hover:border-white/40"
          >
            Choose images
          </Link>
        </main>
        {editingUpload && (
          <ImageEditorModal
            key={editingUpload.id}
            upload={editingUpload}
            onClose={handleEditorClose}
            onSave={(blob) => handleEditorSave(editingUpload.id, blob)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="container mx-auto px-6 sm:px-10">
      <SiteHeader />
      <main className="space-y-10 py-12 sm:py-16">
        <div className="space-y-3">
          <Link
            href="/#demo"
            className="text-sm text-slate-400 transition hover:text-slate-200"
          >
            ← Back to landing
          </Link>
          <div>
            <h1 className="text-3xl font-semibold text-white sm:text-4xl">
              Adjust background removal settings
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              {uploads.length} image{uploads.length === 1 ? "" : "s"} queued •{" "}
              {formatBytes(totalSize)} total
            </p>
            <p className="text-xs text-slate-300">
              Credits needed for this batch:{" "}
              <span className="font-semibold text-white">{uploads.length}</span>
            </p>
            {Number.isFinite(creditsRemaining) && (
              <p className="text-xs text-slate-300">
                Credits remaining:{" "}
                <span className="font-semibold text-white">
                  {creditsRemaining}
                </span>
              </p>
            )}
            {status === "authenticated" && (
              <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4 text-xs text-slate-300">
                <p className="font-semibold text-white">Need more credits?</p>
                <p className="mt-1 text-slate-400">
                  Top up instantly with credit packs while you keep editing.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <SubscribeButton
                    priceKey="creator-pack"
                    label="Buy 250 credits"
                    successLabel="Credits added!"
                    variant="outline"
                    size="sm"
                    className="justify-center"
                  />
                  <SubscribeButton
                    priceKey="studio-pack"
                    label="Buy 750 credits"
                    successLabel="Credits added!"
                    variant="outline"
                    size="sm"
                    className="justify-center"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {status !== "authenticated" && (
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
            <h2 className="text-lg font-semibold text-white">
              Sign in to process your images
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Unlock your 20 free credits and keep track of usage by signing in
              with Google.
            </p>
            <button
              onClick={() => signIn("google", { callbackUrl: "/upload" })}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-indigo-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400"
            >
              Continue with Google
            </button>
          </div>
        )}

        {globalError && (
          <p className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {globalError}
          </p>
        )}

        <div className="grid auto-rows-fr gap-6 xl:grid-cols-2 2xl:grid-cols-3">
          {uploads.map((upload) => {
            const previewSrc = upload.resultUrl ?? upload.previewUrl;
            let previewLabel = "Original preview";
            if (upload.resultUrl) {
              previewLabel =
                upload.resultOriginalUrl &&
                upload.resultOriginalUrl !== upload.resultUrl
                  ? "Edited preview"
                  : "Processed preview";
            } else if (!previewSrc) {
              previewLabel = "No preview available";
            }

            return (
              <div
                key={upload.id}
                className="flex h-full flex-col rounded-3xl border border-white/10 bg-white/5 p-6"
              >
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">
                    {previewLabel}
                  </p>
                  <div className="relative aspect-square overflow-hidden rounded-2xl border border-white/10 bg-slate-900/70">
                    {previewSrc ? (
                      <Image
                        src={previewSrc}
                        alt={upload.name}
                        fill
                        className="object-contain"
                        sizes="(max-width: 768px) 100vw, 320px"
                        unoptimized
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs text-slate-500">
                        No preview
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">
                    {upload.name} • {formatBytes(upload.size)}
                  </p>
                </div>

                <div className="mt-6 flex flex-1 flex-col gap-4">
                  <div className="grid gap-4">
                    <label className="space-y-2">
                      <span className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">
                        Quality
                      </span>
                      <span className="block text-[11px] font-medium text-slate-500">
                        {upload.settings.quality === "full"
                          ? "Full (1 credit)"
                          : "Preview (1 credit, fastest)"}
                      </span>
                      <select
                        value={upload.settings.quality}
                        onChange={(event) =>
                          handleSettingChange(
                            upload.id,
                            "quality",
                            event.target.value,
                          )
                        }
                        className="w-full rounded-2xl border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
                      >
                        {qualityOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-2">
                      <span className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">
                        Background
                      </span>
                      <span className="block text-[11px] font-medium text-slate-500">
                        {upload.settings.background === "white"
                          ? "Solid white fill"
                          : "Transparent (PNG only)"}
                      </span>
                      <select
                        value={upload.settings.background}
                        onChange={(event) =>
                          handleSettingChange(
                            upload.id,
                            "background",
                            event.target.value,
                          )
                        }
                        className="w-full rounded-2xl border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
                      >
                        {backgroundOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-2">
                      <span className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">
                        Output format
                      </span>
                      <span className="block text-[11px] font-medium text-slate-500">
                        {upload.settings.format.toUpperCase()}
                      </span>
                      <select
                        value={upload.settings.format}
                        onChange={(event) =>
                          handleSettingChange(
                            upload.id,
                            "format",
                            event.target.value,
                          )
                        }
                        className="w-full rounded-2xl border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
                      >
                        {formatOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
                    <span
                      className={`rounded-full border px-3 py-1 uppercase tracking-[0.28em] ${
                        upload.status === "done"
                          ? "border-emerald-400/40 text-emerald-200"
                          : upload.status === "processing"
                            ? "border-indigo-400/40 text-indigo-200"
                            : upload.status === "error"
                              ? "border-rose-400/40 text-rose-200"
                              : "border-white/15 text-slate-400"
                      }`}
                    >
                      {upload.status}
                    </span>
                    <button
                      onClick={() => removeUpload(upload.id)}
                      disabled={processing}
                      className="rounded-full border border-white/15 px-3 py-1 text-xs text-slate-300 transition hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:border-white/10 disabled:text-slate-500"
                    >
                      Remove
                    </button>
                  </div>

                  {upload.error && (
                    <p className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                      {upload.error}
                    </p>
                  )}

                  <div className="mt-auto flex flex-wrap items-center gap-3">
                    {upload.resultUrl ? (
                      <>
                        <a
                          href={upload.resultUrl}
                          download={getDownloadFileName(
                            upload.name,
                            upload.settings.format,
                          )}
                          className="rounded-full bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-900 transition hover:bg-emerald-400"
                        >
                          Download result
                        </a>
                        <a
                          href={upload.resultUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-white transition hover:border-white/40"
                        >
                          Preview in new tab
                        </a>
                        <button
                          onClick={() => setEditingUploadId(upload.id)}
                          type="button"
                          className="rounded-full border border-indigo-400/40 px-4 py-2 text-xs font-semibold text-indigo-100 transition hover:border-indigo-300 hover:text-white"
                        >
                          Edit result
                          <span className="ml-1 text-[10px] uppercase tracking-[0.2em] text-indigo-200/70">
                            Erase/Restore
                          </span>
                        </button>
                        {upload.resultOriginalUrl &&
                          upload.resultOriginalUrl !== upload.resultUrl && (
                            <button
                              onClick={() => handleRestoreOriginal(upload.id)}
                              type="button"
                              className="rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-white/40 hover:text-white"
                            >
                              Revert to original
                            </button>
                          )}
                      </>
                    ) : (
                      <p className="text-xs text-slate-500">
                        Results will appear here after processing.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleProcess}
            disabled={processing || uploads.length === 0}
            className="rounded-full bg-indigo-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-indigo-500/50"
          >
            {status !== "authenticated"
              ? "Sign in to process"
              : processing
                ? "Processing…"
                : "Process images"}
          </button>
          <button
            onClick={handleClear}
            disabled={processing}
            className="rounded-full border border-white/15 px-5 py-3 text-sm font-semibold text-slate-300 transition hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:border-white/10 disabled:text-slate-500"
          >
            Clear all
          </button>
        </div>
      </main>
      {editingUpload && (
        <ImageEditorModal
          key={editingUpload.id}
          upload={editingUpload}
          onClose={handleEditorClose}
          onSave={(blob) => handleEditorSave(editingUpload.id, blob)}
        />
      )}
    </div>
  );
}

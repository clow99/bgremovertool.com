"use client";
import Image from "next/image";
import { useEffect, useState } from "react";

export default function UploadWidget() {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [fullUrl, setFullUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [fullLoading, setFullLoading] = useState(false);
  const [error, setError] = useState("");
  const [fullError, setFullError] = useState("");

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (fullUrl) URL.revokeObjectURL(fullUrl);
    };
  }, [previewUrl, fullUrl]);

  const onFileChange = (e) => {
    const f = e.target.files?.[0];
    if (f) setFile(f);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setFullError("");
    if (!file) return;
    setLoading(true);

    if (window.umami) window.umami.track("background-removal-started");

    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/remove-bg?quality=preview", {
        method: "POST",
        body: form,
      });
      if (!res.ok) throw new Error("Failed to remove background");
      const blob = await res.blob();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (fullUrl) {
        URL.revokeObjectURL(fullUrl);
        setFullUrl(null);
      }
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);

      if (window.umami) window.umami.track("background-removal-success");
    } catch (err) {
      if (window.umami) window.umami.track("background-removal-error");
      setError(err.message || "Error");
    } finally {
      setLoading(false);
    }
  };

  const onDownloadFull = async () => {
    if (!file) return;
    setFullError("");
    setFullLoading(true);

    if (window.umami) window.umami.track("full-quality-download-started");

    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/remove-bg?quality=full", {
        method: "POST",
        body: form,
      });
      if (res.status === 402) {
        if (window.umami) window.umami.track("insufficient-credits");
        setFullError("You need credits to download the full-quality image.");
        return;
      }
      if (!res.ok) throw new Error("Failed to generate full-quality image");
      const blob = await res.blob();
      if (fullUrl) URL.revokeObjectURL(fullUrl);
      const url = URL.createObjectURL(blob);
      setFullUrl(url);

      const link = document.createElement("a");
      link.href = url;
      link.download = `bgremover-full-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      if (window.umami) window.umami.track("full-quality-download-success");
    } catch (err) {
      if (window.umami) window.umami.track("full-quality-download-error");
      setFullError(err.message || "Error generating full-quality download");
    } finally {
      setFullLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="space-y-3">
        <input
          type="file"
          accept="image/*"
          onChange={onFileChange}
          className="block w-full text-sm file:mr-3 file:py-2 file:px-3 file:rounded file:border-0 file:bg-gray-200 file:text-gray-900 hover:file:bg-gray-300 dark:file:bg-gray-800 dark:file:text-gray-100 dark:hover:file:bg-gray-700"
        />
        <button
          disabled={!file || loading}
          className="px-4 py-2 rounded bg-gray-900 text-white disabled:opacity-50 dark:bg-gray-100 dark:text-gray-900"
        >
          {loading ? "Processing…" : "Remove Background"}
        </button>
      </form>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {previewUrl && (
        <div className="space-y-2">
          <div className="relative aspect-square w-full overflow-hidden rounded border border-gray-200 dark:border-gray-800">
            <Image
              src={previewUrl}
              alt="Result"
              fill
              className="object-contain"
              sizes="(max-width: 768px) 100vw, 400px"
              unoptimized
              priority
            />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <a
              href={previewUrl}
              download="bgremover-preview.png"
              className="underline text-sm text-gray-900 dark:text-gray-100"
              onClick={() => {
                if (window.umami) window.umami.track("preview-download");
              }}
            >
              Download preview (500px)
            </a>
            <button
              onClick={onDownloadFull}
              disabled={fullLoading}
              className="rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-900 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {fullLoading
                ? "Preparing full quality…"
                : "Download full quality (1 credit)"}
            </button>
          </div>
          {fullError && <p className="text-sm text-red-400">{fullError}</p>}
          {fullUrl && (
            <a
              href={fullUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-emerald-300 underline"
            >
              View full-quality image
            </a>
          )}
        </div>
      )}
    </div>
  );
}

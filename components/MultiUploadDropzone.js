"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { useUploadContext } from "./UploadContext";

const MAX_FILES = 10;
const MAX_FILE_SIZE = 25 * 1024 * 1024;

export default function MultiUploadDropzone() {
  const [isDragging, setIsDragging] = useState(false);
  const [message, setMessage] = useState("");
  const fileInputRef = useRef(null);
  const router = useRouter();
  const { uploads, addUploads, persistUploadsForRedirect } = useUploadContext();
  const { status } = useSession();

  const buildFiles = useCallback(
    (fileList) => {
      if (!fileList?.length) return [];
      const existingCount = uploads.length;
      let availableSlots = Math.max(0, MAX_FILES - existingCount);
      const accepted = [];
      const issues = [];

      Array.from(fileList).forEach((file) => {
        if (!file.type.startsWith("image/")) {
          issues.push(`${file.name} is not an image and was skipped.`);
          return;
        }

        if (file.size > MAX_FILE_SIZE) {
          issues.push(`${file.name} exceeds 25 MB.`);
          return;
        }

        if (availableSlots <= 0) {
          issues.push(`Only ${MAX_FILES} images can be queued at once.`);
          return;
        }

        availableSlots -= 1;
        accepted.push(file);
      });

      if (issues.length) {
        setMessage(issues.join(" "));
      } else {
        setMessage("");
      }

      return accepted;
    },
    [uploads.length],
  );

  const handleAccepted = useCallback(
    async (files) => {
      if (!files.length) return;
      if (status === "loading") {
        setMessage("Hang tight while we check your account…");
        return;
      }

      if (status !== "authenticated") {
        setMessage("Saving your files, then continuing to Google sign-in…");
        if (window.umami) window.umami.track("upload-requires-signin");
        try {
          await persistUploadsForRedirect(files);
        } catch (error) {
          console.error("Failed to preserve uploads before sign-in", error);
          setMessage(
            "We couldn't keep those files ready for sign-in. Please try again.",
          );
          return;
        }
        signIn("google", { callbackUrl: "/upload" });
        return;
      }

      setMessage("");
      if (window.umami)
        window.umami.track("batch-upload-started", { count: files.length });
      addUploads(files);
      router.push("/upload");
    },
    [addUploads, persistUploadsForRedirect, router, status],
  );

  const handleDragOver = useCallback(
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!isDragging) setIsDragging(true);
    },
    [isDragging],
  );

  const handleDragLeave = useCallback((event) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.currentTarget.contains(event.relatedTarget)) return;
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      setIsDragging(false);
      const files = buildFiles(event.dataTransfer?.files);
      handleAccepted(files);
    },
    [buildFiles, handleAccepted],
  );

  const handleFileInputChange = useCallback(
    (event) => {
      const files = buildFiles(event.target.files);
      handleAccepted(files);
      event.target.value = "";
    },
    [buildFiles, handleAccepted],
  );

  const handleBrowseClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  return (
    <div className="space-y-4">
      <input
        type="file"
        accept="image/*"
        multiple
        ref={fileInputRef}
        onChange={handleFileInputChange}
        className="hidden"
      />

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleBrowseClick}
        className={`relative flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed transition ${
          isDragging
            ? "border-emerald-400 bg-emerald-400/10"
            : "border-white/15 bg-white/5 hover:border-white/25 hover:bg-white/10"
        }`}
      >
        <div className="pointer-events-none flex flex-col items-center gap-3 px-8 py-12 text-center">
          <div className="rounded-full bg-indigo-500/10 px-4 py-1 text-xs font-semibold uppercase tracking-[0.28em] text-indigo-200">
            Batch upload
          </div>
          <h3 className="text-xl font-semibold text-white">
            Drag &amp; drop up to {MAX_FILES} images
          </h3>
          <p className="max-w-xl text-sm text-slate-300">
            PNG or JPG under 25 MB each. We&apos;ll take you to advanced
            settings after you choose your files.
          </p>
          <button
            type="button"
            className="rounded-full border border-white/20 px-4 py-2 text-sm font-medium text-white transition hover:border-white/40"
          >
            Browse files
          </button>
        </div>
      </div>

      {message && <p className="text-sm text-rose-400">{message}</p>}
    </div>
  );
}

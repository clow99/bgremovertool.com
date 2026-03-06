"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

const BRUSH_MIN = 5;
const BRUSH_MAX = 200;
const DEFAULT_BRUSH = 40;

function preventScroll(e) {
  if (e.target.closest("[data-editor-ignore-scroll]")) return;
  e.preventDefault();
}

function loadImageElement(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Failed to load image"));
    image.src = url;
  });
}

function drawImageToCanvas(image, width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height);
}

export default function ImageEditorModal({ upload, onClose, onSave }) {
  const canvasRef = useRef(null);
  const ctxRef = useRef(null);
  const workingDataRef = useRef(null);
  const baseDataRef = useRef(null);
  const isDrawingRef = useRef(false);
  const pointerIdRef = useRef(null);

  const [mounted, setMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [mode, setMode] = useState("erase");
  const [brushSize, setBrushSize] = useState(DEFAULT_BRUSH);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const supportsAlpha = useMemo(
    () => (upload?.settings?.format ?? "png") !== "jpg",
    [upload],
  );
  const uploadId = upload?.id ?? null;

  useEffect(() => {
    if (!uploadId) return;
    setMode("erase");
    setBrushSize(DEFAULT_BRUSH);
  }, [uploadId]);

  useEffect(() => {
    setMounted(true);
    if (typeof document !== "undefined") {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      const opts = { passive: false };
      document.addEventListener("wheel", preventScroll, opts);
      return () => {
        document.body.style.overflow = originalOverflow;
        document.removeEventListener("wheel", preventScroll, opts);
      };
    }
  }, []);

  useEffect(() => {
    if (!upload) return undefined;
    let cancelled = false;
    const tempUrls = [];
    const attempts = [];

    const toSource = (kind, value) => (value ? { kind, value } : null);

    const loadWithFallback = async (label, sources) => {
      let lastError = null;
      for (let index = 0; index < sources.length; index += 1) {
        const source = sources[index];
        if (!source) continue;
        let url = null;
        let created = false;
        try {
          if (source.kind === "blob") {
            if (!(source.value instanceof Blob)) {
              continue;
            }
            url = URL.createObjectURL(source.value);
            tempUrls.push(url);
            created = true;
          } else if (source.kind === "url") {
            if (typeof source.value !== "string" || !source.value) {
              continue;
            }
            url = source.value;
          } else {
            continue;
          }

          const image = await loadImageElement(url);
          return { image, url };
        } catch (error) {
          lastError = error;
          if (created && url) {
            URL.revokeObjectURL(url);
            const indexToRemove = tempUrls.indexOf(url);
            if (indexToRemove >= 0) tempUrls.splice(indexToRemove, 1);
          }
        }
      }

      throw lastError || new Error("Unable to load image source.");
    };

    const load = async () => {
      if (cancelled) return;
      setIsLoading(true);
      setError("");
      try {
        const displayResult = await loadWithFallback("display", [
          toSource("url", upload.resultDataUrl),
          toSource("url", upload.resultUrl),
          toSource("blob", upload.resultBlob),
          toSource("url", upload.previewUrl),
        ]);
        const baseResult = await loadWithFallback("base", [
          toSource("url", upload.resultOriginalDataUrl),
          toSource("url", upload.resultOriginalUrl),
          toSource("blob", upload.resultOriginalBlob),
          toSource("url", displayResult.url),
          toSource("url", upload.previewUrl),
        ]);

        if (cancelled) return;

        const canvas = canvasRef.current;
        if (!canvas) return;

        const displayImage = displayResult.image;
        const baseUsesDisplay = baseResult.url === displayResult.url;
        const baseImage = baseUsesDisplay ? displayImage : baseResult.image;

        const width = displayImage.naturalWidth || displayImage.width;
        const height = displayImage.naturalHeight || displayImage.height;

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(displayImage, 0, 0, width, height);

        const workingData = ctx.getImageData(0, 0, width, height);
        const baseData = baseUsesDisplay
          ? workingData
          : drawImageToCanvas(baseImage, width, height);

        ctxRef.current = ctx;
        workingDataRef.current = new ImageData(
          new Uint8ClampedArray(workingData.data),
          width,
          height,
        );
        baseDataRef.current = new ImageData(
          new Uint8ClampedArray(baseData.data),
          width,
          height,
        );
      } catch (loadError) {
        console.error(loadError);
        if (!cancelled) {
          setError("Unable to load the image for editing.");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
      tempUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [upload]);

  useEffect(() => {
    const handlePointerUp = () => {
      isDrawingRef.current = false;
    };
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, []);

  useEffect(() => {
    if (!upload) return undefined;
    const handleKey = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [upload, onClose]);

  const applyBrush = useCallback(
    (point) => {
      const canvas = canvasRef.current;
      const working = workingDataRef.current;
      const base = baseDataRef.current;
      const ctx = ctxRef.current;
      if (!canvas || !working || !base || !ctx) return;

      const radius = brushSize / 2;
      const startX = Math.max(0, Math.floor(point.x - radius));
      const endX = Math.min(working.width - 1, Math.ceil(point.x + radius));
      const startY = Math.max(0, Math.floor(point.y - radius));
      const endY = Math.min(working.height - 1, Math.ceil(point.y + radius));

      const workingData = working.data;
      const baseDataArr = base.data;
      const radiusSq = radius * radius;

      for (let y = startY; y <= endY; y += 1) {
        for (let x = startX; x <= endX; x += 1) {
          const dx = x - point.x;
          const dy = y - point.y;
          if (dx * dx + dy * dy > radiusSq) continue;
          const index = (y * working.width + x) * 4;
          if (mode === "erase") {
            if (supportsAlpha) {
              workingData[index + 3] = 0;
            } else {
              workingData[index] = 255;
              workingData[index + 1] = 255;
              workingData[index + 2] = 255;
              workingData[index + 3] = 255;
            }
          } else {
            workingData[index] = baseDataArr[index];
            workingData[index + 1] = baseDataArr[index + 1];
            workingData[index + 2] = baseDataArr[index + 2];
            workingData[index + 3] = baseDataArr[index + 3];
          }
        }
      }

      ctx.putImageData(working, 0, 0);
    },
    [brushSize, mode, supportsAlpha],
  );

  const getCanvasPoint = useCallback((event) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    return { x, y };
  }, []);

  const handlePointerDown = useCallback(
    (event) => {
      event.preventDefault();
      const canvas = canvasRef.current;
      if (canvas?.setPointerCapture) {
        try {
          canvas.setPointerCapture(event.pointerId);
          pointerIdRef.current = event.pointerId;
        } catch (captureError) {
          console.warn("Pointer capture failed", captureError);
        }
      }
      const point = getCanvasPoint(event);
      if (!point) return;
      isDrawingRef.current = true;
      applyBrush(point);
    },
    [applyBrush, getCanvasPoint],
  );

  const handlePointerMove = useCallback(
    (event) => {
      if (!isDrawingRef.current) return;
      event.preventDefault();
      const point = getCanvasPoint(event);
      if (!point) return;
      applyBrush(point);
    },
    [applyBrush, getCanvasPoint],
  );

  const handlePointerUp = useCallback(() => {
    isDrawingRef.current = false;
    const canvas = canvasRef.current;
    if (pointerIdRef.current !== null && canvas?.releasePointerCapture) {
      try {
        canvas.releasePointerCapture(pointerIdRef.current);
      } catch (releaseError) {
        console.warn("Pointer capture release failed", releaseError);
      }
    }
    pointerIdRef.current = null;
  }, []);

  const handleReset = useCallback(() => {
    const working = workingDataRef.current;
    const base = baseDataRef.current;
    const ctx = ctxRef.current;
    if (!working || !base || !ctx) return;
    working.data.set(base.data);
    ctx.putImageData(working, 0, 0);
  }, []);

  const exportCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) throw new Error("Missing canvas reference");
    const mime = supportsAlpha ? "image/png" : "image/jpeg";

    return new Promise((resolve, reject) => {
      let targetCanvas = canvas;
      if (!supportsAlpha) {
        const tmp = document.createElement("canvas");
        tmp.width = canvas.width;
        tmp.height = canvas.height;
        const tmpCtx = tmp.getContext("2d");
        tmpCtx.fillStyle = "#ffffff";
        tmpCtx.fillRect(0, 0, tmp.width, tmp.height);
        tmpCtx.drawImage(canvas, 0, 0);
        targetCanvas = tmp;
      }
      targetCanvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("Failed to export edited image"));
          } else {
            resolve(blob);
          }
        },
        mime,
        supportsAlpha ? undefined : 0.92,
      );
    });
  }, [supportsAlpha]);

  const handleSave = useCallback(async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const blob = await exportCanvas();
      await Promise.resolve(onSave(blob));
    } catch (saveError) {
      console.error(saveError);
      setError("Unable to save the edited image.");
    } finally {
      setIsSaving(false);
    }
  }, [exportCanvas, isSaving, onSave]);

  if (!upload || !mounted) {
    return null;
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 px-6 py-8 text-slate-100">
      <div className="relative flex w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-slate-900/95 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Edit result</h2>
            <p className="text-xs text-slate-400">
              Use the erase brush to hide pixels and the restore brush to bring
              them back.
            </p>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="rounded-full border border-white/20 px-3 py-1 text-xs text-slate-300 transition hover:border-white/40 hover:text-white"
          >
            Close
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-6 p-6 lg:flex-row">
          <div
            className="flex-1 overflow-auto rounded-2xl border border-white/10 bg-slate-950/60 p-4"
            data-editor-ignore-scroll
          >
            {isLoading ? (
              <div className="flex h-72 items-center justify-center text-sm text-slate-400">
                Loading image…
              </div>
            ) : (
              <canvas
                ref={canvasRef}
                className="h-full w-full max-h-[70vh] cursor-crosshair object-contain"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
                onContextMenu={(event) => event.preventDefault()}
              />
            )}
          </div>

          <div className="flex w-full max-w-xs flex-col gap-4">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">
                Brush mode
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setMode("erase")}
                  className={`rounded-xl px-3 py-2 text-sm font-medium transition ${
                    mode === "erase"
                      ? "bg-rose-500/20 text-rose-200 border border-rose-400/40"
                      : "border border-white/10 text-slate-200 hover:border-white/30"
                  }`}
                >
                  Erase
                </button>
                <button
                  type="button"
                  onClick={() => setMode("restore")}
                  className={`rounded-xl px-3 py-2 text-sm font-medium transition ${
                    mode === "restore"
                      ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/40"
                      : "border border-white/10 text-slate-200 hover:border-white/30"
                  }`}
                >
                  Restore
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <label className="flex flex-col gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">
                  Brush size
                </span>
                <input
                  type="range"
                  min={BRUSH_MIN}
                  max={BRUSH_MAX}
                  value={brushSize}
                  onChange={(event) => setBrushSize(Number(event.target.value))}
                  className="accent-indigo-400"
                />
                <span className="text-xs text-slate-300">
                  {Math.round(brushSize)} px
                </span>
              </label>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-xs text-slate-300">
              <p>Tips:</p>
              <ul className="mt-2 list-disc space-y-1 pl-4">
                <li>Hold and drag to paint with the current brush.</li>
                <li>
                  Switch to Restore to bring back details from the original
                  cutout.
                </li>
                <li>
                  Reset returns the image to the original processed result.
                </li>
              </ul>
            </div>

            <div className="mt-auto flex flex-col gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-white/30 hover:text-white"
              >
                Reset to original
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving || isLoading}
                className="rounded-full bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-indigo-500/50"
              >
                {isSaving ? "Saving…" : "Save edits"}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:border-white/30 hover:text-white"
              >
                Cancel
              </button>
              {error && <p className="mt-1 text-xs text-rose-300">{error}</p>}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

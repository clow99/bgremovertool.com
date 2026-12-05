"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import styles from "./image-editor.module.css";

const BRUSH_MIN = 5;
const BRUSH_MAX = 200;
const DEFAULT_BRUSH = 40;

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
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const ctxRef = useRef(null);
  const workingDataRef = useRef(null);
  const baseDataRef = useRef(null);
  const isDrawingRef = useRef(false);
  const pointerIdRef = useRef(null);

  const [mounted, setMounted] = useState(false);
  const [imageState, setImageState] = useState("loading");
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
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!mounted || !dialog) return;
    const opener = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [mounted, uploadId]);

  useEffect(() => {
    if (!upload) return undefined;
    let cancelled = false;
    const tempUrls = [];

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
      setImageState("loading");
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
        setImageState("ready");
      } catch (loadError) {
        console.error(loadError);
        if (!cancelled) {
          setImageState("failed");
          setError("Unable to load the image for editing.");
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
    <dialog
      ref={dialogRef}
      className={styles.editor}
      aria-labelledby="mask-editor-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!isSaving) onClose();
      }}
    >
      <header className={styles.heading}>
        <div>
          <h2 id="mask-editor-title">Edit result</h2>
          <p>{upload.name}</p>
        </div>
        <button type="button" disabled={isSaving} onClick={onClose}>Close</button>
      </header>

      <div className={styles.workspace}>
        <div className={styles.stage} aria-busy={imageState === "loading"}>
          {imageState === "loading" && <p role="status">Loading image…</p>}
          <canvas
            ref={canvasRef}
            hidden={imageState !== "ready"}
            aria-label="Image mask editing canvas"
            className="cut-editor-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onContextMenu={(event) => event.preventDefault()}
          />
        </div>
        <div className={styles.tools}>
          <fieldset disabled={imageState !== "ready" || isSaving}>
            <legend>Brush mode</legend>
            <div className={styles.modes}>
              {["erase", "restore"].map((tool) => (
                <button key={tool} type="button" aria-pressed={mode === tool} onClick={() => setMode(tool)}>
                  {tool === "erase" ? "Erase" : "Restore"}
                </button>
              ))}
            </div>
          </fieldset>
          <div className={styles.size}>
            <label htmlFor="mask-brush-size">Brush size</label>
            <output htmlFor="mask-brush-size">{brushSize} px</output>
            <input
              id="mask-brush-size"
              type="range"
              min={BRUSH_MIN}
              max={BRUSH_MAX}
              value={brushSize}
              aria-valuetext={`${brushSize} pixels`}
              disabled={imageState !== "ready" || isSaving}
              onChange={(event) => setBrushSize(Number(event.target.value))}
            />
          </div>
          <p className={styles.hint}>{mode === "restore"
            ? "Drag over the image to restore pixels from the original cutout."
            : supportsAlpha ? "Drag over the image to make pixels transparent." : "Drag over the image to paint pixels white."}</p>
        </div>
      </div>

      <footer className={styles.footer}>
        {error && <p role="alert">{error}</p>}
        <button type="button" disabled={imageState !== "ready" || isSaving} onClick={handleReset}>Reset to original</button>
        <button className={styles.save} type="button" disabled={imageState !== "ready" || isSaving} onClick={handleSave}>
          {isSaving ? "Saving…" : "Save edits"}
        </button>
      </footer>
    </dialog>,
    document.body,
  );
}

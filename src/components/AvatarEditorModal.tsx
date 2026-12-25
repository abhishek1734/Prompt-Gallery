"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Loader2,
  Maximize2,
  Minimize2,
  Move,
  RotateCcw,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { useMenuSound } from "@/lib/sound";

type FitMode = "fill" | "fit";

const CROP_SIZE = 240; // Logical square crop box inside preview stage
const EXPORT_SIZE = 512; // Uploaded avatar resolution (512x512)
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

const FIT_BACKGROUNDS = [
  { id: "white", label: "White", value: "#ffffff" },
  { id: "soft", label: "Soft neutral", value: "#e5e7eb" },
  { id: "dark", label: "Dark neutral", value: "#0f172a" },
  { id: "blue", label: "Electric blue", value: "#2563eb" },
] as const;

interface AvatarEditorModalProps {
  open: boolean;
  file: File | null;
  saving?: boolean;
  onClose: () => void;
  onSave: (blob: Blob) => Promise<void> | void;
}

export function AvatarEditorModal({
  open,
  file,
  saving = false,
  onClose,
  onSave,
}: AvatarEditorModalProps) {
  useMenuSound(open);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startOffsetX: number;
    startOffsetY: number;
  } | null>(null);

  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(
    null
  );
  const [fitMode, setFitMode] = useState<FitMode>("fill");
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0); // multiples of 90°
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 }); // normalized to CROP_SIZE
  const [fitBg, setFitBg] = useState<string>(FIT_BACKGROUNDS[2].value);
  const [dragging, setDragging] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const objectUrl = useMemo(() => {
    if (!file) return null;
    return URL.createObjectURL(file);
  }, [file]);

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  // Reset editor transforms whenever a new file is opened
  useEffect(() => {
    if (!open || !file) return;
    const frame = window.requestAnimationFrame(() => {
      setNaturalSize(null);
      setFitMode("fill");
      setZoom(1);
      setRotation(0);
      setOffset({ x: 0, y: 0 });
      setExportError(null);
      setDragging(false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, file]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, saving, onClose]);

  const computeBaseScale = useCallback(
    (w: number, h: number, mode: FitMode, deg: number, boxSize: number) => {
      const normalized = ((deg % 180) + 180) % 180;
      const effW = normalized === 90 ? h : w;
      const effH = normalized === 90 ? w : h;
      return mode === "fill"
        ? Math.max(boxSize / effW, boxSize / effH)
        : Math.min(boxSize / effW, boxSize / effH);
    },
    []
  );

  const previewScale = useMemo(() => {
    if (!naturalSize) return 1;
    return (
      computeBaseScale(
        naturalSize.w,
        naturalSize.h,
        fitMode,
        rotation,
        CROP_SIZE
      ) * zoom
    );
  }, [naturalSize, fitMode, rotation, zoom, computeBaseScale]);

  function handleReset() {
    setFitMode("fill");
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setExportError(null);
  }

  function handleRotate(delta: -90 | 90) {
    setRotation((prev) => (prev + delta + 360) % 360);
    setOffset({ x: 0, y: 0 });
  }

  function handleFitMode(mode: FitMode) {
    setFitMode(mode);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }

  function handleZoomChange(next: number) {
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next));
    setZoom(Math.round(clamped * 100) / 100);
  }

  function handlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (saving || !naturalSize) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startOffsetX: offset.x,
      startOffsetY: offset.y,
    };
    setDragging(true);
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = (e.clientX - drag.startX) / CROP_SIZE;
    const dy = (e.clientY - drag.startY) / CROP_SIZE;
    setOffset({
      x: Math.max(-1.5, Math.min(1.5, drag.startOffsetX + dx)),
      y: Math.max(-1.5, Math.min(1.5, drag.startOffsetY + dy)),
    });
  }

  function handlePointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
      setDragging(false);
    }
  }

  function handleWheel(e: ReactWheelEvent<HTMLDivElement>) {
    if (!naturalSize) return;
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.1 : -0.1;
    handleZoomChange(zoom + step);
  }

  async function handleConfirm() {
    const img = imgRef.current;
    if (!img || !naturalSize || saving) return;

    setExportError(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = EXPORT_SIZE;
      canvas.height = EXPORT_SIZE;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setExportError("Could not initialize image canvas.");
        return;
      }

      // Fill background cleanly (visible in Fit mode or when panned inside circle)
      ctx.fillStyle = fitBg;
      ctx.fillRect(0, 0, EXPORT_SIZE, EXPORT_SIZE);

      const exportScale =
        computeBaseScale(
          naturalSize.w,
          naturalSize.h,
          fitMode,
          rotation,
          EXPORT_SIZE
        ) * zoom;

      ctx.save();
      ctx.translate(
        EXPORT_SIZE / 2 + offset.x * EXPORT_SIZE,
        EXPORT_SIZE / 2 + offset.y * EXPORT_SIZE
      );
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(exportScale, exportScale);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        img,
        -naturalSize.w / 2,
        -naturalSize.h / 2,
        naturalSize.w,
        naturalSize.h
      );
      ctx.restore();

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", 0.92)
      );

      if (!blob) {
        const pngFallback = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/png")
        );
        if (!pngFallback) {
          setExportError("Could not export customized image.");
          return;
        }
        await onSave(pngFallback);
        return;
      }

      await onSave(blob);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Could not process image."
      );
    }
  }

  return (
    <AnimatePresence>
      {open && objectUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="avatar-editor-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              if (!saving) onClose();
            }}
            className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
          />

          {/* Modal panel */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-[440px] overflow-hidden rounded-[16px] border border-border bg-background shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <div>
                <h3
                  id="avatar-editor-title"
                  className="text-[15px] font-semibold text-foreground"
                >
                  Edit profile photo
                </h3>
                <p className="text-[12px] text-muted">
                  Drag to reposition, zoom, rotate, or switch Fit / Fill.
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                aria-label="Close editor"
                className="pressable inline-flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-surface-hover hover:text-foreground disabled:opacity-50"
              >
                <X size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            {/* Crop Stage */}
            <div className="flex flex-col items-center gap-3 bg-surface/40 px-5 py-5">
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onWheel={handleWheel}
                style={{ backgroundColor: fitBg }}
                className={`relative h-[280px] w-[280px] max-w-full overflow-hidden rounded-[14px] border border-border select-none touch-none ${
                  dragging ? "cursor-grabbing" : "cursor-grab"
                }`}
              >
                {/* Transformed image */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  ref={imgRef}
                  src={objectUrl}
                  alt="Avatar crop preview"
                  draggable={false}
                  onLoad={(e) => {
                    const target = e.currentTarget;
                    setNaturalSize({
                      w: target.naturalWidth,
                      h: target.naturalHeight,
                    });
                  }}
                  style={
                    naturalSize
                      ? {
                          width: `${naturalSize.w * previewScale}px`,
                          height: `${naturalSize.h * previewScale}px`,
                          transform: `translate(calc(-50% + ${
                            offset.x * CROP_SIZE
                          }px), calc(-50% + ${
                            offset.y * CROP_SIZE
                          }px)) rotate(${rotation}deg)`,
                          maxWidth: "none",
                          maxHeight: "none",
                        }
                      : undefined
                  }
                  className={`pointer-events-none absolute top-1/2 left-1/2 ${
                    naturalSize ? "opacity-100" : "opacity-0"
                  }`}
                />

                {/* Circular crop mask + dimmed outer region */}
                <div
                  aria-hidden="true"
                  style={{
                    width: `${CROP_SIZE}px`,
                    height: `${CROP_SIZE}px`,
                    boxShadow: "0 0 0 999px rgba(0, 0, 0, 0.52)",
                  }}
                  className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white/90"
                >
                  {/* Subtle rule-of-thirds guides while dragging */}
                  <div
                    className={`absolute inset-0 overflow-hidden rounded-full transition-opacity duration-150 ${
                      dragging ? "opacity-100" : "opacity-0"
                    }`}
                  >
                    <div className="absolute top-1/3 right-0 left-0 h-px bg-white/35" />
                    <div className="absolute top-2/3 right-0 left-0 h-px bg-white/35" />
                    <div className="absolute top-0 bottom-0 left-1/3 w-px bg-white/35" />
                    <div className="absolute top-0 bottom-0 left-2/3 w-px bg-white/35" />
                  </div>
                </div>
              </div>

              <p className="inline-flex items-center gap-1.5 text-[11.5px] text-muted">
                <Move size={12} strokeWidth={1.75} aria-hidden="true" />
                <span>Drag image to crop &amp; center</span>
              </p>
            </div>

            {/* Controls */}
            <div className="space-y-4 border-t border-border px-5 py-4">
              {/* Zoom slider */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-foreground">Zoom</span>
                  <span className="tabular-nums text-muted">
                    {Math.round(zoom * 100)}%
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleZoomChange(zoom - 0.15)}
                    disabled={zoom <= MIN_ZOOM}
                    aria-label="Zoom out"
                    className="pressable inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-muted hover:text-foreground disabled:opacity-40"
                  >
                    <ZoomOut size={14} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <input
                    type="range"
                    min={MIN_ZOOM}
                    max={MAX_ZOOM}
                    step={0.01}
                    value={zoom}
                    onChange={(e) => handleZoomChange(Number(e.target.value))}
                    aria-label="Zoom level"
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-border accent-primary"
                  />
                  <button
                    type="button"
                    onClick={() => handleZoomChange(zoom + 0.15)}
                    disabled={zoom >= MAX_ZOOM}
                    aria-label="Zoom in"
                    className="pressable inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-muted hover:text-foreground disabled:opacity-40"
                  >
                    <ZoomIn size={14} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Fit / Fill & Rotate row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Fit / Fill segmented control */}
                <div className="inline-flex rounded-[10px] border border-border bg-surface p-0.5">
                  <button
                    type="button"
                    onClick={() => handleFitMode("fill")}
                    aria-pressed={fitMode === "fill"}
                    className={`pressable inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                      fitMode === "fill"
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    <Maximize2 size={13} strokeWidth={1.75} aria-hidden="true" />
                    <span>Fill</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFitMode("fit")}
                    aria-pressed={fitMode === "fit"}
                    className={`pressable inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                      fitMode === "fit"
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    <Minimize2 size={13} strokeWidth={1.75} aria-hidden="true" />
                    <span>Fit</span>
                  </button>
                </div>

                {/* Rotate & Reset buttons */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleRotate(-90)}
                    aria-label="Rotate left 90 degrees"
                    title="Rotate left 90°"
                    className="btn-secondary inline-flex h-8 w-8 items-center justify-center rounded-[8px] p-0"
                  >
                    <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRotate(90)}
                    aria-label="Rotate right 90 degrees"
                    title="Rotate right 90°"
                    className="btn-secondary inline-flex h-8 w-8 items-center justify-center rounded-[8px] p-0"
                  >
                    <RotateCw size={14} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="pressable rounded-[8px] px-2.5 py-1.5 text-[12.5px] font-medium text-muted hover:bg-surface-hover hover:text-foreground"
                  >
                    Reset
                  </button>
                </div>
              </div>

              {/* Background fill swatch (useful in Fit mode or zoomed out) */}
              {fitMode === "fit" && (
                <div className="flex items-center justify-between gap-3 pt-0.5">
                  <span className="text-[12px] font-medium text-muted">
                    Background
                  </span>
                  <div className="flex items-center gap-2">
                    {FIT_BACKGROUNDS.map((bg) => {
                      const active = fitBg === bg.value;
                      return (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() => setFitBg(bg.value)}
                          aria-label={`Background color: ${bg.label}`}
                          title={bg.label}
                          style={{ backgroundColor: bg.value }}
                          className={`pressable h-6 w-6 rounded-full border transition-transform ${
                            active
                              ? "scale-110 border-primary ring-2 ring-primary/35"
                              : "border-border hover:scale-105"
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {exportError && (
                <p role="alert" className="text-[12.5px] text-red-500">
                  {exportError}
                </p>
              )}
            </div>

            {/* Footer actions */}
            <div className="flex items-center justify-end gap-2.5 border-t border-border bg-surface/40 px-5 py-3.5">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="btn-secondary rounded-[10px] px-4 py-2 text-[13px] font-medium disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving || !naturalSize}
                onClick={() => void handleConfirm()}
                className="btn-primary inline-flex items-center gap-1.5 rounded-[10px] px-4 py-2 text-[13px] font-medium disabled:opacity-60"
              >
                {saving ? (
                  <Loader2
                    size={14}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Check size={14} strokeWidth={2} aria-hidden="true" />
                )}
                <span>{saving ? "Saving…" : "Apply & save"}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

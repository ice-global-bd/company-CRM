"use client";
import { CircleAlert, ImageUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { withToast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { useAction } from "@/data";
import type { User } from "@/data/types";
import { cn } from "@/lib/format";

const MAX_MB = 10;
const SIZE = 256;

/**
 * Cuts the middle square and shrinks it. Drawing it again also drops hidden data
 * such as where the picture was taken.
 */
async function toPhoto(file: File) {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const draw = canvas.getContext("2d");
  if (!draw) throw new Error("No canvas");
  draw.fillStyle = "#ffffff"; // behind see-through PNGs
  draw.fillRect(0, 0, SIZE, SIZE);
  draw.imageSmoothingQuality = "high";
  draw.drawImage(
    image,
    (image.width - side) / 2,
    (image.height - side) / 2,
    side,
    side,
    0,
    0,
    SIZE,
    SIZE,
  );
  image.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

/** Add, change or remove your photo: choose a file, or drop one anywhere on the page. */
export function ProfilePhoto({ user }: { user: User }) {
  const picker = useRef<HTMLInputElement>(null);
  const { run, isPending } = useAction();
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  const save = (photo: string | null) =>
    withToast(
      run((a) => a.setPhoto(user.id, photo)),
      photo ? "Photo saved" : "Photo removed",
    ).catch(() => {}); // the toast already says so

  const pick = async (file?: File) => {
    if (!file) return;
    setError("");
    if (!["image/jpeg", "image/png"].includes(file.type))
      return setError("Choose a JPG or PNG photo.");
    if (file.size > MAX_MB * 1024 * 1024)
      return setError(`Choose a photo smaller than ${MAX_MB} MB.`);
    let photo: string;
    try {
      photo = await toPhoto(file);
    } catch {
      return setError("This photo cannot be read. Try another one.");
    }
    await save(photo);
  };

  // The whole page takes the drop: a photo let go beside the box would otherwise
  // make the browser leave the CRM and open the picture.
  useEffect(() => {
    const over = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      setDragging(true);
    };
    const leave = (e: DragEvent) => {
      if (!e.relatedTarget) setDragging(false); // left the window
    };
    const drop = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      setDragging(false);
      if (!isPending) void pick(e.dataTransfer.files[0]);
    };
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  });

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-4 rounded-card border-2 border-dashed p-4 transition duration-300",
        dragging
          ? "scale-[1.03] border-gold bg-white/20"
          : "border-white/40 bg-white/10",
      )}
    >
      <ImageUp
        className={cn(
          "size-8 shrink-0 transition duration-300 max-sm:hidden",
          dragging && "-translate-y-1 text-gold",
        )}
        aria-hidden
      />
      <div className="min-w-0 flex-1 basis-52">
        <p className="font-semibold pointer-coarse:hidden">
          {dragging ? "Let go to use this photo" : "Drag a photo here"}
        </p>
        <p className="text-xs opacity-90">
          JPG or PNG, up to {MAX_MB} MB.
          {isLive ? "" : " Demo only: lost when the page is reloaded."}
        </p>
        {error ? (
          <p
            role="alert"
            className="mt-2 flex w-fit items-center gap-1.5 rounded-control bg-danger-solid px-2.5 py-1 text-xs font-semibold text-white"
          >
            <CircleAlert className="size-4 shrink-0" aria-hidden />
            {error}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          loading={isPending}
          onClick={() => picker.current?.click()}
        >
          {user.photo ? "Change photo" : "Add photo"}
        </Button>
        {user.photo ? (
          <Button
            size="sm"
            variant="ghost"
            disabled={isPending}
            onClick={() => void save(null)}
          >
            Remove
          </Button>
        ) : null}
      </div>
      <input
        ref={picker}
        type="file"
        accept="image/jpeg,image/png"
        hidden
        aria-label="Profile photo"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = ""; // so the same file can be chosen again
        }}
      />
    </div>
  );
}

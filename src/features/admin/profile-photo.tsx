"use client";
import { CircleAlert } from "lucide-react";
import { useRef, useState } from "react";
import { Avatar } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { withToast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { useAction } from "@/data";
import type { User } from "@/data/types";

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

/** The signed-in person's photo, with add, change and remove. */
export function ProfilePhoto({ user }: { user: User }) {
  const picker = useRef<HTMLInputElement>(null);
  const { run, isPending } = useAction();
  const [error, setError] = useState("");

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

  return (
    <div className="mb-4 flex items-center gap-4">
      <Avatar name={user.name} photo={user.photo} size="lg" />
      <div className="min-w-0 flex-1">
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
        {error ? (
          <p
            role="alert"
            className="mt-1 flex items-center gap-1 text-xs text-danger"
          >
            <CircleAlert className="size-4 shrink-0" aria-hidden />
            {error}
          </p>
        ) : (
          <p className="mt-1 text-xs text-ink-2">
            JPG or PNG, up to {MAX_MB} MB.
            {isLive ? "" : " Demo only: lost when the page is reloaded."}
          </p>
        )}
      </div>
    </div>
  );
}

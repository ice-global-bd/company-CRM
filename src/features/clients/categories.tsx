"use client";
import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { documentGroups } from "@/config/visa";
import { crm } from "@/data";

export const maxCategoryLength = 60;

/** Ready-made categories first, then every one staff have created. */
export function useDocumentCategories() {
  const used = useQuery({
    queryKey: ["documents", "categories"],
    queryFn: () => crm.actions.documentCategories(),
  });
  const known = new Set(documentGroups.map((g) => g.toLowerCase()));
  const extra = (used.data ?? [])
    .filter((c) => c && !known.has(c.toLowerCase()))
    .sort((a, b) => a.localeCompare(b));
  return { ready: documentGroups, created: [...new Set(extra)] };
}

const NEW = "__new__";

/**
 * Choose a category, or type a new one. A new category is saved with the
 * document and offered to everyone from then on.
 */
export function CategoryField({
  value,
  onChange,
}: {
  value: string;
  onChange: (category: string) => void;
}) {
  const { ready, created } = useDocumentCategories();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const id = useId();
  const listed = [...ready, ...created];
  const isNew =
    !!value && !listed.some((c) => c.toLowerCase() === value.toLowerCase());

  const use = () => {
    const name = draft.trim().replace(/\s+/g, " ");
    if (!name) return;
    const existing = listed.find((c) => c.toLowerCase() === name.toLowerCase());
    onChange(existing ?? name);
    setAdding(false);
    setDraft("");
  };

  if (adding)
    return (
      <div className="text-[0.875rem] font-semibold">
        <label htmlFor={id}>New category</label>
        <div className="mt-1 flex gap-2">
          <input
            id={id}
            // biome-ignore lint/a11y/noAutofocus: the person just asked to type a name
            autoFocus
            className="control font-normal"
            value={draft}
            maxLength={maxCategoryLength}
            placeholder="For example: Scholarship"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                use();
              }
            }}
          />
          <Button variant="secondary" disabled={!draft.trim()} onClick={use}>
            Add
          </Button>
          <Button variant="ghost" onClick={() => setAdding(false)}>
            Cancel
          </Button>
        </div>
        <p className="mt-1 text-[0.8125rem] font-normal text-ink-2">
          Everyone can choose it after this upload.
        </p>
      </div>
    );

  return (
    <label className="text-[0.875rem] font-semibold">
      Category
      <select
        className="control mt-1 font-normal"
        value={value}
        onChange={(e) => {
          if (e.target.value === NEW) {
            setDraft("");
            setAdding(true);
          } else onChange(e.target.value);
        }}
      >
        <optgroup label="Ready-made">
          {ready.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </optgroup>
        {created.length || isNew ? (
          <optgroup label="Created by staff">
            {isNew ? <option>{value}</option> : null}
            {created.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </optgroup>
        ) : null}
        <option value={NEW}>+ New category…</option>
      </select>
    </label>
  );
}

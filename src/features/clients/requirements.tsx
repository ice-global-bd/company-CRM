"use client";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Card, Notice, PageHeader, Tabs } from "@/components/ui/card";
import { FormDialog } from "@/components/ui/form";
import { DataState } from "@/components/ui/states";
import { toast, withToast } from "@/components/ui/toast";
import { documentGroups, visaCategoryIds, visaLabels } from "@/config/visa";
import { useList, useSave } from "@/data";
import type { VisaType } from "@/data/types";
import { useAccess } from "@/features/shared/lookups";

function Category({
  type,
  readOnly,
  inUse,
}: {
  type: VisaType;
  readOnly: boolean;
  inUse: string[];
}) {
  const save = useSave("visaTypes");
  const [adding, setAdding] = useState(false);
  const [stage, setStage] = useState("");
  const update = (patch: Partial<VisaType>, message: string) =>
    withToast(save.mutateAsync({ id: type.id, patch }), message).catch(
      () => {},
    );
  const move = (i: number, by: number) => {
    const stages = [...type.stages];
    const [item] = stages.splice(i, 1);
    stages.splice(i + by, 0, item as string);
    void update({ stages }, "Stage order saved");
  };
  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[3fr_2fr]">
      <Card
        title="Document checklist"
        action={
          readOnly ? null : (
            <Button size="sm" icon={Plus} onClick={() => setAdding(true)}>
              Add requirement
            </Button>
          )
        }
        footer={`Applies only to ${visaLabels[type.id]} cases.`}
      >
        <ul className="divide-y divide-line">
          {type.requirements.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-2">
              <span className="min-w-40 flex-1">
                <span className="font-medium">{r.label}</span>
                <span className="block text-[0.8125rem] text-ink-2">
                  {r.category}
                  {r.expires ? ", has an expiry date" : ""}
                </span>
              </span>
              <label className="flex min-h-9 items-center gap-2 text-[0.8125rem]">
                <input
                  type="checkbox"
                  className="size-4 accent-navy"
                  disabled={readOnly}
                  checked={r.required}
                  onChange={(e) =>
                    void update(
                      {
                        requirements: type.requirements.map((x) =>
                          x.id === r.id
                            ? { ...x, required: e.target.checked }
                            : x,
                        ),
                      },
                      "Requirement updated",
                    )
                  }
                />
                Required
              </label>
              {readOnly ? null : (
                <IconButton
                  label={`Remove ${r.label}`}
                  icon={Trash2}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Remove “${r.label}” from the ${visaLabels[type.id]} checklist? Uploaded files are kept.`,
                      )
                    )
                      void update(
                        {
                          requirements: type.requirements.filter(
                            (x) => x.id !== r.id,
                          ),
                        },
                        "Requirement removed",
                      );
                  }}
                />
              )}
            </li>
          ))}
          {!type.requirements.length ? (
            <li className="py-2 text-ink-2">No requirements.</li>
          ) : null}
        </ul>
      </Card>
      <Card
        title="Processing stages"
        footer="A stage with cases on it cannot be removed."
      >
        <ol className="divide-y divide-line">
          {type.stages.map((s, i) => (
            <li key={s} className="flex items-center gap-1 py-1">
              <span className="w-6 text-[0.8125rem] text-ink-2">{i + 1}.</span>
              <span className="min-w-0 flex-1">{s}</span>
              {readOnly ? null : (
                <>
                  <IconButton
                    label={`Move ${s} up`}
                    icon={ArrowUp}
                    disabled={!i}
                    onClick={() => move(i, -1)}
                  />
                  <IconButton
                    label={`Move ${s} down`}
                    icon={ArrowDown}
                    disabled={i === type.stages.length - 1}
                    onClick={() => move(i, 1)}
                  />
                  <IconButton
                    label={`Remove ${s}`}
                    icon={Trash2}
                    disabled={inUse.includes(s) || type.stages.length < 2}
                    onClick={() =>
                      void update(
                        { stages: type.stages.filter((x) => x !== s) },
                        "Stage removed",
                      )
                    }
                  />
                </>
              )}
            </li>
          ))}
        </ol>
        {readOnly ? null : (
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const v = stage.trim();
              if (!v) return;
              if (type.stages.includes(v))
                return toast("That stage already exists", true);
              void update({ stages: [...type.stages, v] }, "Stage added");
              setStage("");
            }}
          >
            <input
              aria-label="New stage"
              className="control"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              placeholder="New stage"
            />
            <Button type="submit">Add</Button>
          </form>
        )}
      </Card>
      {adding ? (
        <FormDialog
          open
          onClose={() => setAdding(false)}
          title={`New requirement: ${visaLabels[type.id]}`}
          submitLabel="Add requirement"
          initial={{ required: true }}
          fields={[
            { name: "label", label: "Document" },
            {
              name: "category",
              label: "Category",
              type: "select",
              options: documentGroups,
            },
            { name: "required", label: "Required", type: "switch" },
            { name: "expires", label: "Has an expiry date", type: "switch" },
          ]}
          onSubmit={async (v) => {
            await withToast(
              save.mutateAsync({
                id: type.id,
                patch: {
                  requirements: [
                    ...type.requirements,
                    {
                      id: `${type.id}-${Date.now()}`,
                      label: String(v.label),
                      category: String(v.category),
                      required: v.required === true,
                      expires: v.expires === true,
                    },
                  ],
                },
              }),
              "Requirement added",
            );
          }}
        />
      ) : null}
    </div>
  );
}

export function Requirements() {
  const types = useList("visaTypes");
  const cases = useList("cases");
  const readOnly = useAccess("clients") !== "full";
  return (
    <>
      <PageHeader
        title="Visa requirements"
        subtitle="Each visa category keeps its own checklist and processing stages."
      />
      <Notice tone="warning">
        These are example checklists and stages for the demonstration. They are
        not official requirements. Replace them with your approved lists.
        {readOnly ? " Your role can view but not change them." : ""}
      </Notice>
      <DataState queries={[types, cases]}>
        {(rows, caseRows) => (
          <Tabs
            items={visaCategoryIds.map((id) => {
              const type = rows.find((t) => t.id === id);
              return {
                id,
                label: visaLabels[id],
                content: type ? (
                  <Category
                    type={type}
                    readOnly={readOnly}
                    inUse={caseRows
                      .filter((c) => c.category === id)
                      .map((c) => c.stage)}
                  />
                ) : null,
              };
            })}
          />
        )}
      </DataState>
    </>
  );
}

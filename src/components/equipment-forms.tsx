"use client";

import { CopyIcon, PencilIcon, PlusIcon, Trash2Icon, WrenchIcon } from "lucide-react";
import { deleteEquipment, deleteRepair, saveEquipment, saveRepair } from "@/app/actions/equipment";
import { Field, FormDialog, NativeSelect } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  EQUIPMENT_STATUS,
  EQUIPMENT_STATUS_LABELS,
  EQUIPMENT_TYPES,
  FUND_CLUSTERS,
  REPAIR_STATUS,
  REPAIR_STATUS_LABELS,
  REPAIR_TYPES,
  cap,
  toManilaInput,
} from "@/lib/mis-tools";

type Opt = { id: number | string; name: string };

export type EquipmentRow = {
  id: number;
  name: string;
  type: string;
  serialNo: string | null;
  model: string | null;
  propertyNo: string | null;
  departmentId: number | null;
  holderId: string | null;
  holderName: string | null;
  releasedAt: Date | null;
  expectedReturnAt: Date | null;
  status: (typeof EQUIPMENT_STATUS)[number];
  location: string | null;
  description: string | null;
  notes: string | null;
  fundCluster: string | null;
  purchaseDate: string | null;
  purchaseCost: string | null;
  currentValue: string | null;
  photoPath: string | null;
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-4 sm:grid-cols-2">
      <legend className="mb-3 text-xs font-bold tracking-widest text-muted-foreground uppercase">{title}</legend>
      {children}
    </fieldset>
  );
}

/** Next number in a property-number series ("PC-009" → "PC-010"). */
function nextInSeries(v: string | null) {
  if (!v) return null;
  const m = v.match(/^(.*?)(\d+)$/);
  return m ? `${m[1]}${String(Number(m[2]) + 1).padStart(m[2].length, "0")}` : null;
}

export function EquipmentDialog({
  item: source,
  departments,
  people,
  copy,
}: {
  item?: EquipmentRow;
  departments: Opt[];
  people: Opt[];
  /** "Add another like this": a new item pre-filled from `item` (new serial, next property no.). */
  copy?: boolean;
}) {
  const item = source && copy ? { ...source, serialNo: null, propertyNo: nextInSeries(source.propertyNo), photoPath: null } : source;
  const editing = !!item && !copy;
  const types = item && !EQUIPMENT_TYPES.includes(item.type) ? [...EQUIPMENT_TYPES, item.type] : EQUIPMENT_TYPES;
  return (
    <FormDialog
      wide
      title={editing ? `Edit ${item!.name}` : copy ? "Add another like this" : "Add an item"}
      description={copy ? "Details are copied. Enter the new serial and property numbers." : "Fields marked optional can be filled in later."}
      submitLabel={editing ? "Save changes" : "Add to inventory"}
      action={saveEquipment}
      trigger={
        editing ? (
          <Button variant="outline" size="sm">
            <PencilIcon aria-hidden /> Edit
          </Button>
        ) : copy ? (
          <Button variant="outline" size="sm">
            <CopyIcon aria-hidden /> Add another like this
          </Button>
        ) : (
          <Button variant="outline">
            <PlusIcon aria-hidden /> Add with all details
          </Button>
        )
      }
    >
      {editing && <input type="hidden" name="id" value={item!.id} />}
      <Section title="Item details">
        <Field label="Item name" htmlFor="eq-name" className="sm:col-span-2">
          <Input id="eq-name" name="name" required maxLength={200} defaultValue={item?.name} placeholder="e.g. MSI Cyborg 15" />
        </Field>
        <Field label="Type" htmlFor="eq-type">
          <NativeSelect id="eq-type" name="type" required defaultValue={item?.type ?? ""}>
            <option value="" disabled>
              Choose a type
            </option>
            {types.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Status" htmlFor="eq-status">
          <NativeSelect id="eq-status" name="status" defaultValue={item?.status ?? "active"}>
            {EQUIPMENT_STATUS.map((s) => (
              <option key={s} value={s}>
                {EQUIPMENT_STATUS_LABELS[s]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Serial number" htmlFor="eq-serial" optional>
          <Input id="eq-serial" name="serialNo" maxLength={200} defaultValue={item?.serialNo ?? ""} />
        </Field>
        <Field label="Model" htmlFor="eq-model" optional>
          <Input id="eq-model" name="model" maxLength={200} defaultValue={item?.model ?? ""} />
        </Field>
        <Field label="Property number / asset tag" htmlFor="eq-prop" optional className="sm:col-span-2">
          <Input
            id="eq-prop"
            name="propertyNo"
            maxLength={100}
            defaultValue={item?.propertyNo ?? ""}
            placeholder={item ? undefined : "Leave blank to get the office’s next number, e.g. MIS-001"}
          />
        </Field>
      </Section>

      <Section title="Ownership">
        <Field label="Office owner" htmlFor="eq-dept">
          <NativeSelect id="eq-dept" name="departmentId" defaultValue={item?.departmentId ?? ""}>
            <option value="">— No office —</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </NativeSelect>
          <span className="text-xs text-muted-foreground">The office responsible for the item.</span>
        </Field>
        <Field label="Room / exact spot" htmlFor="eq-loc" optional>
          <Input id="eq-loc" name="location" maxLength={200} defaultValue={item?.location ?? ""} placeholder="e.g. Comp Lab 2, Room 104" />
          <span className="text-xs text-muted-foreground">Leave blank if it stays in the office.</span>
        </Field>
        <Field label="Borrowed by (M.R. to)" htmlFor="eq-holder" optional className="sm:col-span-2">
          <Input
            id="eq-holder"
            name="holderName"
            list="eq-people"
            maxLength={200}
            autoComplete="off"
            defaultValue={item?.holderName ?? ""}
            placeholder="Type a name — pick an account from the list, or type anyone's name"
          />
          <datalist id="eq-people">
            {people.map((p) => (
              <option key={p.id} value={p.name} />
            ))}
          </datalist>
          <span className="text-xs text-muted-foreground">Leave blank if it isn&apos;t lent to anyone.</span>
        </Field>
        <Field label="Release date (M.R.)" htmlFor="eq-released" optional>
          <Input id="eq-released" name="releasedAt" type="datetime-local" defaultValue={toManilaInput(item?.releasedAt)} />
        </Field>
        <Field label="Expected return" htmlFor="eq-return" optional>
          <Input id="eq-return" name="expectedReturnAt" type="datetime-local" defaultValue={toManilaInput(item?.expectedReturnAt)} />
        </Field>
        <Field label="Fund cluster" htmlFor="eq-fund" optional>
          <NativeSelect id="eq-fund" name="fundCluster" defaultValue={item?.fundCluster ?? ""}>
            <option value="">— Select fund —</option>
            {FUND_CLUSTERS.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </NativeSelect>
        </Field>
      </Section>

      <Section title="Purchase">
        <Field label="Purchase date" htmlFor="eq-pdate" optional>
          <Input id="eq-pdate" name="purchaseDate" type="date" defaultValue={item?.purchaseDate ?? ""} />
        </Field>
        <Field label="Purchase cost (₱)" htmlFor="eq-cost" optional>
          <Input id="eq-cost" name="purchaseCost" inputMode="decimal" defaultValue={item?.purchaseCost ?? ""} placeholder="0.00" />
        </Field>
        <Field label="Current value (₱)" htmlFor="eq-value" optional>
          <Input id="eq-value" name="currentValue" inputMode="decimal" defaultValue={item?.currentValue ?? ""} placeholder="0.00" />
        </Field>
        <Field label="Photo" htmlFor="eq-photo" optional>
          <Input id="eq-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif" />
          {editing && item?.photoPath && (
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <Checkbox name="removePhoto" /> Remove the current photo
            </label>
          )}
        </Field>
      </Section>

      <Section title="Description & notes">
        <Field label="Description" htmlFor="eq-desc" optional>
          <Textarea id="eq-desc" name="description" rows={3} maxLength={3000} defaultValue={item?.description ?? ""} />
        </Field>
        <Field label="Notes" htmlFor="eq-notes" optional>
          <Textarea id="eq-notes" name="notes" rows={3} maxLength={3000} defaultValue={item?.notes ?? ""} />
        </Field>
      </Section>
    </FormDialog>
  );
}

export function DeleteEquipmentButton({ id, name }: { id: number; name: string }) {
  return (
    <FormDialog
      danger
      title={`Delete ${name}?`}
      description="This removes the item from the inventory. Its repair history is kept, without the link."
      submitLabel="Delete item"
      action={deleteEquipment}
      trigger={
        <Button variant="destructive" size="sm">
          <Trash2Icon aria-hidden /> Delete
        </Button>
      }
    >
      <input type="hidden" name="id" value={id} />
    </FormDialog>
  );
}

export type RepairRow = {
  id: number;
  equipmentId: number | null;
  equipmentName: string;
  type: (typeof REPAIR_TYPES)[number];
  status: (typeof REPAIR_STATUS)[number];
  issue: string | null;
  technicianId: string | null;
  technicianName: string;
  costEstimate: string | null;
  actualCost: string | null;
  partsReplaced: string | null;
  notes: string | null;
  location: string | null;
  startedAt: Date | null;
  completedAt: Date | null;
  ticketCode: string | null;
};

export function RepairDialog({
  repair,
  equipmentId,
  equipmentList,
  staff,
}: {
  repair?: RepairRow;
  /** Fixed item (on its own page). */
  equipmentId?: number;
  /** Pick an item (on the repair history page). */
  equipmentList?: Opt[];
  staff: Opt[];
}) {
  return (
    <FormDialog
      wide
      title={repair ? "Edit repair record" : "Log a repair"}
      description="Every repair, service or inspection is kept in the equipment's history."
      submitLabel={repair ? "Save changes" : "Add to history"}
      action={saveRepair}
      trigger={
        repair ? (
          <Button variant="ghost" size="sm" aria-label="Edit repair record">
            <PencilIcon aria-hidden />
          </Button>
        ) : (
          <Button>
            <WrenchIcon aria-hidden /> Log a repair
          </Button>
        )
      }
    >
      {repair && <input type="hidden" name="id" value={repair.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        {equipmentId ? (
          <input type="hidden" name="equipmentId" value={equipmentId} />
        ) : (
          <>
            <Field label="Equipment" htmlFor="rp-eq">
              <NativeSelect id="rp-eq" name="equipmentId" defaultValue={repair?.equipmentId ?? ""}>
                <option value="">— Not in the inventory —</option>
                {equipmentList?.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Or type the equipment name" htmlFor="rp-eqname" optional>
              <Input
                id="rp-eqname"
                name="equipmentName"
                maxLength={200}
                defaultValue={repair && !repair.equipmentId ? repair.equipmentName : ""}
              />
            </Field>
          </>
        )}
        <Field label="Type of work" htmlFor="rp-type">
          <NativeSelect id="rp-type" name="type" defaultValue={repair?.type ?? "repair"}>
            {REPAIR_TYPES.map((t) => (
              <option key={t} value={t}>
                {cap(t)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Status" htmlFor="rp-status">
          <NativeSelect id="rp-status" name="status" defaultValue={repair?.status ?? "pending"}>
            {REPAIR_STATUS.map((s) => (
              <option key={s} value={s}>
                {REPAIR_STATUS_LABELS[s]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Issue" htmlFor="rp-issue" className="sm:col-span-2">
          <Textarea id="rp-issue" name="issue" rows={2} maxLength={3000} defaultValue={repair?.issue ?? ""} placeholder="What was wrong?" />
        </Field>
        <Field label="Technician" htmlFor="rp-tech">
          <NativeSelect id="rp-tech" name="technicianId" defaultValue={repair?.technicianId ?? ""}>
            <option value="">— Me, or type a name below —</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Technician name (outside service)" htmlFor="rp-techname" optional>
          <Input
            id="rp-techname"
            name="technicianName"
            maxLength={200}
            defaultValue={repair && !repair.technicianId ? repair.technicianName : ""}
          />
        </Field>
        <Field label="Cost estimate (₱)" htmlFor="rp-est" optional>
          <Input id="rp-est" name="costEstimate" inputMode="decimal" defaultValue={repair?.costEstimate ?? ""} />
        </Field>
        <Field label="Actual cost (₱)" htmlFor="rp-actual" optional>
          <Input id="rp-actual" name="actualCost" inputMode="decimal" defaultValue={repair?.actualCost ?? ""} />
        </Field>
        <Field label="Started" htmlFor="rp-start" optional>
          <Input id="rp-start" name="startedAt" type="datetime-local" defaultValue={toManilaInput(repair?.startedAt)} />
        </Field>
        <Field label="Completed" htmlFor="rp-done" optional>
          <Input id="rp-done" name="completedAt" type="datetime-local" defaultValue={toManilaInput(repair?.completedAt)} />
        </Field>
        <Field label="Parts replaced" htmlFor="rp-parts" optional>
          <Input id="rp-parts" name="partsReplaced" maxLength={1000} defaultValue={repair?.partsReplaced ?? ""} />
        </Field>
        <Field label="Related ticket number" htmlFor="rp-ticket" optional>
          <Input id="rp-ticket" name="ticketCode" maxLength={30} defaultValue={repair?.ticketCode ?? ""} placeholder="e.g. 03032026-7755" />
        </Field>
        <Field label="Location" htmlFor="rp-loc" optional>
          <Input id="rp-loc" name="location" maxLength={200} defaultValue={repair?.location ?? ""} />
        </Field>
        <Field label="Notes" htmlFor="rp-notes" optional className="sm:col-span-2">
          <Textarea id="rp-notes" name="notes" rows={2} maxLength={3000} defaultValue={repair?.notes ?? ""} />
        </Field>
      </div>
    </FormDialog>
  );
}

export function DeleteRepairButton({ id }: { id: number }) {
  return (
    <FormDialog
      danger
      title="Delete this repair record?"
      description="It will be removed from the equipment's history."
      submitLabel="Delete record"
      action={deleteRepair}
      trigger={
        <Button variant="ghost" size="sm" aria-label="Delete repair record" className="text-destructive">
          <Trash2Icon aria-hidden />
        </Button>
      }
    >
      <input type="hidden" name="id" value={id} />
    </FormDialog>
  );
}

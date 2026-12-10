"use client";

import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { SLOT_BY_ID } from "@/lib/slots";
import { itemState, type ItemTag } from "@/lib/status";
import type { Item, Review, SlotId, SlotState, VagueHit } from "@/lib/types";
import { Chip, IconCheck, IconPen, StatusIcon } from "./ui";

const TAG_LABEL: Record<ItemTag, { text: string; tone: "amber" | "rose" | "slate" | "teal" }> = {
  check: { text: "Check", tone: "amber" },
  optional: { text: "Optional", tone: "slate" },
  vague: { text: "Vague", tone: "amber" },
  year: { text: "No year", tone: "amber" },
  excluded: { text: "Excluded", tone: "rose" },
};

const SOURCE_LABEL: Record<Item["source"], string> = { model: "AI + verified quote", rules: "Rule check", user: "Added by you" };

const spring = { type: "spring" as const, stiffness: 320, damping: 32 };

function ItemRow({
  item,
  vague,
  slotConfirmed,
  showSource,
  selected,
  editing,
  onSelect,
  onHover,
  onEdit,
  onSave,
  onConfirm,
  onCancel,
}: {
  item: Item;
  vague: VagueHit[];
  slotConfirmed: boolean;
  showSource: boolean;
  selected: boolean;
  editing: boolean;
  onSelect: () => void;
  onHover: (on: boolean) => void;
  onEdit: () => void;
  onSave: (text: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const st = itemState(item, vague);
  const [draft, setDraft] = useState(item.statement);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const rowRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (editing) {
      setDraft(item.statement);
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    }
  }, [editing, item.statement]);

  useEffect(() => {
    if (selected) rowRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [selected]);

  return (
    <motion.li
      ref={rowRef}
      layout="position"
      layoutId={`item-${item.id}`}
      transition={spring}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      className={`group relative rounded-[8px] px-3 py-2.5 transition-colors ${selected ? "bg-white ring-2 ring-ink" : "hover:bg-white"}`}
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-[3px]">
          <StatusIcon status={st.status} size={16} />
        </span>
        <div className="min-w-0 flex-1">
          {editing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (draft.trim()) onSave(draft.trim());
              }}
            >
              <textarea
                ref={inputRef}
                value={draft}
                rows={2}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (draft.trim()) onSave(draft.trim());
                  }
                  if (e.key === "Escape") onCancel();
                }}
                className="w-full resize-none rounded-[6px] border border-ink/30 bg-white px-2 py-1 text-[14px] leading-snug text-ink outline-none focus:border-ink"
                aria-label="Edit requirement"
              />
              <div className="mt-1.5 flex gap-2">
                <button type="submit" className="rounded-[6px] bg-ink px-2.5 py-1 text-[12px] font-semibold text-white">
                  Save
                </button>
                <button type="button" onClick={onCancel} className="rounded-[6px] px-2 py-1 text-[12px] text-ink-2 hover:bg-slate">
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button onClick={onSelect} className="block w-full text-left">
              <span className={`text-[14px] leading-snug font-medium ${item.polarity === "exclude" ? "text-rose" : "text-ink"}`}>{item.statement}</span>
              <span className="mt-1 block font-serif text-[13.5px] leading-snug text-ink-2 italic">“{item.quote}”</span>
            </button>
          )}
          {!editing && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {st.tags.map((t) => (
                <Chip key={t} tone={TAG_LABEL[t].tone}>
                  {t === "vague" && st.vague[0] ? `Vague: “${st.vague[0].term}”` : TAG_LABEL[t].text}
                </Chip>
              ))}
              {item.checks[0] && st.status === "unclear" && !slotConfirmed && <span className="text-[11.5px] text-amber-ink">{item.checks[0]}</span>}
              {item.edited && <Chip tone="slate">Edited</Chip>}
              {item.userConfirmed && <Chip tone="teal">Confirmed by you</Chip>}
              {slotConfirmed && st.status === "unclear" && (
                <Chip tone="teal" title="A later, clearer statement settles this decision">
                  Settled later in the text
                </Chip>
              )}
              {showSource && <span className="text-[11px] text-ink-3">{SOURCE_LABEL[item.source]}</span>}
            </div>
          )}
        </div>
        {!editing && (
          <div className="flex shrink-0 items-center gap-0.5 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
            {st.status === "unclear" && (
              <button
                onClick={onConfirm}
                title="Mark as confirmed after checking with the client"
                className="inline-flex items-center gap-1 rounded-[6px] px-1.5 py-1 text-[11.5px] font-medium text-teal hover:bg-mint-2"
              >
                <IconCheck size={12} /> Confirm
              </button>
            )}
            <button onClick={onEdit} title="Edit (E)" aria-label="Edit requirement" className="rounded-[6px] p-1.5 text-ink-2 hover:bg-slate">
              <IconPen />
            </button>
          </div>
        )}
      </div>
    </motion.li>
  );
}

function NaControl({ onSet }: { onSet: (reason: string) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="rounded-[6px] px-2 py-1 text-[11.5px] font-medium text-ink-2 hover:bg-slate">
        Not needed
      </button>
    );
  }
  return (
    <form
      className="mt-2 flex w-full flex-wrap items-center gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (reason.trim()) onSet(reason.trim());
      }}
    >
      {["Client said it is not needed", "Handled outside this project"].map((r) => (
        <button key={r} type="button" onClick={() => onSet(r)} className="rounded-[6px] bg-slate px-2 py-1 text-[11.5px] text-ink-2 hover:bg-rule-2">
          {r}
        </button>
      ))}
      <input
        autoFocus
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Or type a reason"
        className="min-w-[140px] flex-1 rounded-[6px] border border-rule bg-white px-2 py-1 text-[12px] outline-none focus:border-ink"
        aria-label="Reason it is not applicable"
      />
      <button type="submit" className="rounded-[6px] bg-ink px-2 py-1 text-[11.5px] font-semibold text-white">
        Save
      </button>
      <button type="button" onClick={() => setOpen(false)} className="px-1 text-[11.5px] text-ink-3">
        Cancel
      </button>
    </form>
  );
}

function SlotBlock({
  slot,
  vague,
  activeSlot,
  props,
}: {
  slot: SlotState;
  vague: VagueHit[];
  activeSlot: SlotId | null;
  props: PaneProps;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const active = activeSlot === slot.id;
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [active]);
  const def = SLOT_BY_ID[slot.id];
  return (
    <motion.div
      ref={ref}
      layout="position"
      layoutId={`slot-${slot.id}`}
      transition={spring}
      className={`scroll-mt-28 rounded-[10px] border px-2 pt-2.5 pb-1.5 transition-colors ${active ? "border-rule bg-white/70" : "border-transparent"}`}
      id={`slot-${slot.id}`}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1">
        <h4 className="text-[13px] font-semibold text-ink">{slot.label}</h4>
        {slot.priority === 1 && <span className="text-[11px] text-ink-3">must-have</span>}
        {slot.tags.includes("conflict") && <Chip tone="rose">Conflict</Chip>}
        {slot.status === "na" && slot.naReason && <span className="text-[12px] text-ink-3">· {slot.naReason}</span>}
        <span className="ml-auto flex items-center">
          {slot.status === "na" ? (
            <button onClick={() => props.onClearNa(slot.id)} className="rounded-[6px] px-2 py-1 text-[11.5px] font-medium text-ink-2 hover:bg-slate">
              Undo
            </button>
          ) : slot.status !== "confirmed" ? (
            <NaControl onSet={(r) => props.onSetNa(slot.id, r)} />
          ) : null}
        </span>
      </div>
      {slot.status !== "confirmed" && slot.status !== "na" && (
        <div className="px-1 pt-1 text-[12.5px] leading-snug">
          {slot.status === "missing" ? (
            <span className="text-ink-3">Not mentioned. Needed: {def.needs.charAt(0).toLowerCase() + def.needs.slice(1)}.</span>
          ) : (
            <span className="text-amber-ink">{slot.reasons.join(" · ")}</span>
          )}
        </div>
      )}
      {slot.items.length > 0 && slot.status !== "na" && (
        <ul className="mt-1">
          {slot.items.map((it) => (
            <ItemRow
              key={it.id}
              item={it}
              vague={vague}
              slotConfirmed={slot.status === "confirmed"}
              showSource={props.mode === "model"}
              selected={props.selected === it.id}
              editing={props.editing === it.id}
              onSelect={() => props.onSelect(props.selected === it.id ? null : it.id)}
              onHover={(on) => props.onHover(on ? it.id : null)}
              onEdit={() => props.onEdit(it.id)}
              onSave={(t) => props.onSave(it.id, t)}
              onConfirm={() => props.onConfirm(it.id)}
              onCancel={() => props.onEdit(null)}
            />
          ))}
        </ul>
      )}
      {slot.question && slot.status !== "na" && (
        <div className="mx-1 mt-1 mb-1 rounded-[6px] bg-desk/70 px-2.5 py-1.5 text-[12.5px] leading-snug text-ink-2">
          <span className="font-medium text-ink">Ask: </span>
          {slot.question.text}
        </div>
      )}
    </motion.div>
  );
}

interface PaneProps {
  review: Review;
  mode: "model" | "rules";
  vague: VagueHit[];
  selected: string | null;
  editing: string | null;
  activeSlot: SlotId | null;
  onSelect: (id: string | null) => void;
  onHover: (id: string | null) => void;
  onEdit: (id: string | null) => void;
  onSave: (id: string, text: string) => void;
  onConfirm: (id: string) => void;
  onSetNa: (slot: SlotId, reason: string) => void;
  onClearNa: (slot: SlotId) => void;
}

const GROUPS = [
  { status: "confirmed", title: "Confirmed", note: "Backed by the client's own words" },
  { status: "unclear", title: "Unclear", note: "Said, but vague, conflicting or incomplete" },
  { status: "missing", title: "Missing", note: "Not mentioned at all" },
  { status: "na", title: "Not applicable", note: "Marked by you, with a reason" },
] as const;

export function RequirementsPane(props: PaneProps) {
  const { review } = props;
  return (
    <section aria-label="Requirements by status" className="paper flex min-h-0 flex-col overflow-clip">
      <header className="flex items-center justify-between border-b border-rule-2 px-5 py-3">
        <h2 className="text-[13px] font-semibold text-ink">Requirements</h2>
        <span className="hidden text-[11.5px] text-ink-3 sm:block">J / K to move · E to edit</span>
      </header>
      <div className="px-3 py-3">
        <LayoutGroup>
          {GROUPS.map((g) => {
            const slots = review.slots.filter((s) => s.status === g.status);
            if (slots.length === 0 && g.status === "na") return null;
            return (
              <motion.section layout="position" transition={spring} key={g.status} className="mb-4 last:mb-1">
                <div className="sticky top-14 z-10 -mx-3 flex items-baseline gap-2 bg-paper/95 px-5 py-2 backdrop-blur-[2px]">
                  <StatusIcon status={g.status} size={18} />
                  <h3 className="text-[15px] font-semibold text-ink">
                    {g.title} <span className="font-normal text-ink-3 tabular-nums">({slots.length})</span>
                  </h3>
                  <span className="hidden text-[12px] text-ink-3 md:inline">{g.note}</span>
                </div>
                <AnimatePresence initial={false}>
                  {slots.length === 0 ? (
                    <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="px-3 py-2 text-[12.5px] text-ink-3">
                      {g.status === "confirmed" ? "Nothing is confirmed yet. The questions below will fix that." : "None."}
                    </motion.p>
                  ) : (
                    slots.map((s) => <SlotBlock key={s.id} slot={s} vague={props.vague} activeSlot={props.activeSlot} props={props} />)
                  )}
                </AnimatePresence>
              </motion.section>
            );
          })}
        </LayoutGroup>
      </div>
    </section>
  );
}

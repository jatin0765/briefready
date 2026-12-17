"use client";

import { questionIn } from "@/lib/questions";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { explainItem } from "@/lib/explain";
import { itemState, type ItemTag } from "@/lib/status";
import type { Item, Review, SlotId, SlotState, VagueHit } from "@/lib/types";
import { usePrefs } from "./prefs";
import { CheckList } from "./CheckList";
import { Chip, IconCheck, IconInfo, IconPen, IconPlus, IconTrash, StatusIcon } from "./ui";

const TAG_TONE: Record<ItemTag, "amber" | "rose" | "slate" | "teal"> = {
  check: "amber",
  optional: "slate",
  vague: "amber",
  year: "amber",
  excluded: "rose",
};
const TAG_TEXT: Record<ItemTag, string> = { check: "Check", optional: "Optional", vague: "Vague", year: "No year", excluded: "Excluded" };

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
  onRemove,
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
  onRemove: () => void;
}) {
  const { t, tx } = usePrefs();
  const st = itemState(item, vague);
  const [why, setWhy] = useState(false);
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
    if (selected) rowRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selected]);

  return (
    <motion.li
      ref={rowRef}
      data-row={item.id}
      layout="position"
      layoutId={`item-${item.id}`}
      transition={spring}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      className={`group relative rounded-[10px] px-3 py-3 transition-colors ${selected ? "bg-paper-warm ring-2 ring-ink" : "hover:bg-paper-warm"}`}
    >
      <div className="flex items-start gap-3">
        <span className="mt-[3px]">
          <StatusIcon status={st.status} size={18} />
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
                className="w-full resize-none rounded-[8px] border border-ink/30 bg-paper-warm px-2.5 py-1.5 text-[15px] leading-snug text-ink outline-none focus:border-ink"
                aria-label="Edit requirement"
              />
              <div className="mt-2 flex gap-2">
                <button type="submit" className="rounded-[7px] bg-ink px-3 py-1 text-[12.5px] font-semibold text-on-ink">
                  {t("save")}
                </button>
                <button type="button" onClick={onCancel} className="rounded-[7px] px-2.5 py-1 text-[12.5px] text-ink-2 hover:bg-slate">
                  {t("cancel")}
                </button>
              </div>
            </form>
          ) : (
            <button onClick={onSelect} className="block w-full text-left">
              <span className={`text-[15px] leading-snug font-medium ${item.polarity === "exclude" ? "text-rose" : "text-ink"}`}>{item.statement}</span>
              <span className="mt-1 block font-serif text-[14.5px] leading-snug text-ink-2 italic">“{item.quote}”</span>
            </button>
          )}
          {!editing && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {st.tags.map((tg) => (
                <Chip key={tg} tone={TAG_TONE[tg]}>
                  {tg === "vague" && st.vague[0] ? `${tx("Vague")}: “${st.vague[0].term}”` : tx(TAG_TEXT[tg])}
                </Chip>
              ))}
              {item.checks[0] && st.status === "unclear" && !slotConfirmed && <span className="text-[12px] text-amber-ink">{tx(item.checks[0])}</span>}
              {item.edited && <Chip tone="slate">{t("edited")}</Chip>}
              {item.userConfirmed && <Chip tone="teal">{t("confirmedByYou")}</Chip>}
              {slotConfirmed && st.status === "unclear" && <Chip tone="teal">{t("settledLater")}</Chip>}
              {(showSource || item.source === "user") && (
                <span className="text-[11.5px] text-ink-3">{item.source === "model" ? t("srcModel") : item.source === "user" ? t("srcUser") : t("srcRules")}</span>
              )}
              <button
                onClick={() => setWhy((v) => !v)}
                aria-expanded={why}
                className="inline-flex items-center gap-1 rounded-[6px] px-1.5 py-0.5 text-[11.5px] font-medium text-ink-3 hover:bg-slate hover:text-ink"
              >
                <IconInfo size={12} /> {t("whyStatus")}
              </button>
            </div>
          )}
          <AnimatePresence initial={false}>
            {why && !editing && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
                className="overflow-hidden"
              >
                <WhyPanel item={item} vague={vague} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {!editing && (
          <div className="flex shrink-0 items-center gap-0.5 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
            {st.status === "unclear" && (
              <button onClick={onConfirm} title="Mark as confirmed after checking with the client" className="inline-flex items-center gap-1 rounded-[7px] px-2 py-1 text-[12px] font-medium text-teal hover:bg-mint-2">
                <IconCheck size={12} /> {t("confirm")}
              </button>
            )}
            <button onClick={onEdit} title={`${t("edit")} (E)`} aria-label={t("edit")} className="rounded-[7px] p-1.5 text-ink-2 hover:bg-slate">
              <IconPen />
            </button>
            <button onClick={onRemove} title={t("removeItem")} aria-label={t("removeItem")} className="rounded-[7px] p-1.5 text-ink-3 hover:bg-rose-2 hover:text-rose">
              <IconTrash />
            </button>
          </div>
        )}
      </div>
    </motion.li>
  );
}

function WhyPanel({ item, vague }: { item: Item; vague: VagueHit[] }) {
  const { t } = usePrefs();
  const ex = explainItem(item, vague);
  return (
    <div className="mt-2.5 rounded-[9px] border border-rule-2 bg-paper px-3 py-2.5">
      <div className="mb-1.5 text-[11.5px] font-semibold text-ink-3">{t("whyTitle")}</div>
      <CheckList lines={ex.lines} />
      <div className={`mt-2 border-t border-rule-2 pt-1.5 text-[12px] font-semibold ${ex.status === "confirmed" ? "text-teal" : "text-amber-ink"}`}>
        {ex.status === "confirmed" ? t("resultConfirmed") : t("resultUnclear")}
      </div>
    </div>
  );
}

function NaControl({ onSet }: { onSet: (reason: string) => void }) {
  const { t, tx } = usePrefs();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="rounded-[7px] px-2 py-1 text-[12px] font-medium text-ink-3 hover:bg-slate hover:text-ink">
        {t("notNeeded")}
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
      {[t("naReason1"), t("naReason2")].map((r) => (
        <button key={r} type="button" onClick={() => onSet(r)} className="rounded-[7px] bg-slate px-2 py-1 text-[12px] text-ink-2 hover:bg-rule-2">
          {r}
        </button>
      ))}
      <input
        autoFocus
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder={t("typeReason")}
        className="min-w-[140px] flex-1 rounded-[7px] border border-rule bg-paper-warm px-2 py-1 text-[12.5px] outline-none focus:border-ink"
        aria-label={t("typeReason")}
      />
      <button type="submit" className="rounded-[7px] bg-ink px-2.5 py-1 text-[12px] font-semibold text-on-ink">
        {t("save")}
      </button>
      <button type="button" onClick={() => setOpen(false)} className="px-1 text-[12px] text-ink-3">
        {t("cancel")}
      </button>
    </form>
  );
}

function SlotBlock({ slot, vague, activeSlot, props, qlang }: { slot: SlotState; vague: VagueHit[]; activeSlot: SlotId | null; props: PaneProps; qlang: string }) {
  const { t, tx, slotLabel, slotNeeds } = usePrefs();
  const ref = useRef<HTMLDivElement>(null);
  const active = activeSlot === slot.id;
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [active]);
  return (
    <motion.div
      ref={ref}
      layout="position"
      layoutId={`slot-${slot.id}`}
      transition={spring}
      className={`scroll-mt-32 rounded-[12px] border px-2 pt-3 pb-2 transition-colors ${active ? "border-rule bg-paper-warm/70" : "border-transparent"}`}
      id={`slot-${slot.id}`}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1">
        <h4 className="text-[14px] font-semibold text-ink">{slotLabel(slot.id)}</h4>
        {slot.priority === 1 && <span className="rounded-[5px] bg-slate px-1.5 text-[11px] font-medium text-ink-3">{t("mustHave")}</span>}
        {slot.tags.includes("conflict") && <Chip tone="rose">{t("conflictChip")}</Chip>}
        {slot.status === "na" && slot.naReason && <span className="text-[12.5px] text-ink-3">{slot.naReason}</span>}
        <span className="ml-auto flex items-center">
          {slot.status !== "na" && slot.status !== "confirmed" && (
            <button onClick={() => props.onAdd(slot.id)} aria-label={`${t("add")}: ${slotLabel(slot.id)}`} className="inline-flex items-center gap-1 rounded-[7px] px-2 py-1 text-[12px] font-medium text-ink-3 hover:bg-slate hover:text-ink">
              <IconPlus size={11} /> {t("add")}
            </button>
          )}
          {slot.status === "na" ? (
            <button onClick={() => props.onClearNa(slot.id)} className="rounded-[7px] px-2 py-1 text-[12px] font-medium text-ink-2 hover:bg-slate">
              {t("undo")}
            </button>
          ) : slot.status !== "confirmed" ? (
            <NaControl onSet={(r) => props.onSetNa(slot.id, r)} />
          ) : null}
        </span>
      </div>
      {slot.status !== "confirmed" && slot.status !== "na" && (
        <div className="px-1 pt-1 text-[13px] leading-snug">
          {slot.status === "missing" ? (
            <span className="text-ink-3">
              {t("notMentioned")} {slotNeeds(slot.id).charAt(0).toLowerCase() + slotNeeds(slot.id).slice(1)}.
            </span>
          ) : (
            <span className="text-amber-ink">{slot.reasons.map(tx).join(" · ")}</span>
          )}
        </div>
      )}
      {slot.items.length > 0 && slot.status !== "na" && (
        <ul className="mt-1.5 space-y-0.5">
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
              onSave={(tx) => props.onSave(it.id, tx)}
              onConfirm={() => props.onConfirm(it.id)}
              onCancel={() => props.onEdit(null)}
              onRemove={() => props.onRemove(it.id)}
            />
          ))}
        </ul>
      )}
      {slot.question && slot.status !== "na" && (
        <div className="mx-1 mt-1.5 mb-1 rounded-[8px] bg-desk/80 px-3 py-2 text-[13px] leading-snug text-ink-2">
          <span className="font-semibold text-ink">{t("ask")} </span>
          {questionIn(slot.question, qlang)}
        </div>
      )}
    </motion.div>
  );
}

export interface PaneProps {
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
  onRemove: (id: string) => void;
  onAdd: (slot?: SlotId) => void;
  onShortcuts: () => void;
}

export function RequirementsPane(props: PaneProps) {
  const { review } = props;
  const { t, statusLabel, qlang } = usePrefs();
  const groups = [
    { status: "confirmed", note: t("confirmedNote") },
    { status: "unclear", note: t("unclearNote") },
    { status: "missing", note: t("missingNote") },
    { status: "na", note: t("naNote") },
  ] as const;
  return (
    <section aria-label="Requirements by status" className="paper flex min-h-0 flex-col overflow-clip">
      <header className="flex items-center justify-between border-b border-rule-2 px-6 py-3.5">
        <h2 className="text-[14px] font-semibold text-ink">{t("requirements")}</h2>
        <div className="flex items-center gap-3">
          <button onClick={props.onShortcuts} className="hidden rounded-[6px] px-1.5 py-1 text-[12px] text-ink-3 hover:bg-slate hover:text-ink xl:block" title={t("shortcuts")}>
            {t("keys")}
          </button>
          <button
            onClick={() => props.onAdd()}
            data-tour="add"
            className="inline-flex h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-[13px] font-semibold text-ink ring-1 ring-rule hover:bg-paper-warm"
          >
            <IconPlus size={12} /> {t("addReq")}
          </button>
        </div>
      </header>
      <div className="px-3 py-3">
        <LayoutGroup>
          {groups.map((g) => {
            const slots = review.slots.filter((s) => s.status === g.status);
            if (slots.length === 0 && g.status === "na") return null;
            return (
              <motion.section layout="position" transition={spring} key={g.status} className="mb-5 last:mb-1">
                <div className="sticky top-16 z-10 -mx-3 flex items-baseline gap-2.5 border-b border-rule-2/70 bg-paper/95 px-6 py-2.5 backdrop-blur-[3px]">
                  <span className="self-center">
                    <StatusIcon status={g.status} size={20} />
                  </span>
                  <h3 className="text-[16px] font-semibold text-ink">
                    {statusLabel(g.status)} <span className="font-normal text-ink-3 tabular-nums">({slots.length})</span>
                  </h3>
                  <span className="hidden text-[12.5px] text-ink-3 md:inline">{g.note}</span>
                </div>
                <AnimatePresence initial={false}>
                  {slots.length === 0 ? (
                    <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="px-3 py-2.5 text-[13px] text-ink-3">
                      {g.status === "confirmed" ? t("nothingConfirmed") : t("none")}
                    </motion.p>
                  ) : (
                    slots.map((s) => <SlotBlock key={s.id} slot={s} vague={props.vague} activeSlot={props.activeSlot} props={props} qlang={qlang} />)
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

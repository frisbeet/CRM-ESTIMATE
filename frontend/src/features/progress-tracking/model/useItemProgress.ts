import { useEffect, useState } from "react";
import { estimateApi } from "../../../api/estimateApi";
import type { Item, ProgressEntry } from "../../../types/estimate";

export interface DraftLog extends ProgressEntry {
  isNew?: boolean;
}

interface UseItemProgressParams {
  item: Item | null;
  onClose: () => void;
  onTotalUpdated: (itemId: string, newCompletedQty: number) => void;
  onClosedUpdated: (
    itemId: string,
    isClosed: boolean,
    closedDate: string | null,
  ) => void;
}

export function useItemProgress({
  item,
  onClose,
  onTotalUpdated,
  onClosedUpdated,
}: UseItemProgressParams) {
  const [logs, setLogs] = useState<DraftLog[]>([]);
  const [deletedLogIds, setDeletedLogIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const [workDate, setWorkDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [qtyInput, setQtyInput] = useState("");
  const [percentInput, setPercentInput] = useState("");
  const [note, setNote] = useState("");

  const [draftIsClosed, setDraftIsClosed] = useState(false);
  const [draftCloseDate, setDraftCloseDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );

  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    const today = new Date().toISOString().slice(0, 10);
    setWorkDate(today);
    setDraftIsClosed(Boolean(item.is_closed));
    setDraftCloseDate(item.closed_date || today);
    setDeletedLogIds([]);
    setQtyInput("");
    setPercentInput("");
    setNote("");
    setError(null);

    let active = true;
    setLoading(true);
    estimateApi
      .getItemProgressLogs(item.id)
      .then((data) => {
        if (active) setLogs(data || []);
      })
      .catch((err: any) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      active = false;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [item, onClose]);

  const planQty = Number(item?.quantity) || 0;
  const totalDone =
    Math.round(logs.reduce((s, l) => s + (Number(l.quantity) || 0), 0) * 1000) /
    1000;
  const remainingQty = Math.max(
    0,
    Math.round((planQty - totalDone) * 1000) / 1000,
  );
  const totalPercent =
    planQty > 0 ? Math.round((totalDone / planQty) * 1000) / 10 : 0;
  const isOverrun = planQty > 0 && totalDone > planQty;

  const handleQtyChange = (val: string) => {
    setQtyInput(val);
    const num = Number(val.replace(",", "."));
    if (!isNaN(num) && planQty > 0) {
      setPercentInput(String(Math.round((num / planQty) * 1000) / 10));
    } else {
      setPercentInput("");
    }
  };

  const handlePercentChange = (val: string) => {
    setPercentInput(val);
    const pct = Number(val.replace(",", "."));
    if (!isNaN(pct) && planQty > 0) {
      setQtyInput(String(Math.round(planQty * (pct / 100) * 1000) / 1000));
    } else {
      setQtyInput("");
    }
  };

  const handleAddStageToDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    const qty = Number(qtyInput.replace(",", "."));
    if (isNaN(qty) || qty <= 0) {
      setError("Введите объём или процент выполнения больше 0");
      return;
    }
    setError(null);
    const newEntry: DraftLog = {
      id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      item_id: item.id,
      work_date: workDate,
      quantity: qty,
      note: note.trim(),
      isNew: true,
    };
    setLogs((prev) =>
      [...prev, newEntry].sort((a, b) =>
        a.work_date.localeCompare(b.work_date),
      ),
    );
    setQtyInput("");
    setPercentInput("");
    setNote("");
  };

  const handleDeleteStageFromDraft = (log: DraftLog) => {
    setLogs((prev) => prev.filter((l) => l.id !== log.id));
    if (!log.isNew) {
      setDeletedLogIds((prev) => [...prev, log.id]);
    }
  };

  const handleApplyAll = async () => {
    if (!item) return;
    setApplying(true);
    setError(null);
    try {
      let latestTotal = Number(item.completed_quantity) || 0;
      let hasProgressChanges = false;

      for (const delId of deletedLogIds) {
        const res = await estimateApi.deleteItemProgressEntry(delId);
        latestTotal = res.completed_quantity;
        hasProgressChanges = true;
      }

      const newLogs = logs.filter((l) => l.isNew);
      for (const entry of newLogs) {
        const res = await estimateApi.addItemProgressEntry(
          item.id,
          entry.work_date,
          entry.quantity,
          entry.note,
        );
        latestTotal = res.completed_quantity;
        hasProgressChanges = true;
      }

      if (hasProgressChanges) {
        onTotalUpdated(item.id, latestTotal);
      }

      const wasClosed = Boolean(item.is_closed);
      const oldDate = item.closed_date || null;
      const nextDate = draftIsClosed ? draftCloseDate : null;

      if (
        wasClosed !== draftIsClosed ||
        (draftIsClosed && oldDate !== nextDate)
      ) {
        await estimateApi.setItemClosed(item.id, draftIsClosed, nextDate);
        onClosedUpdated(item.id, draftIsClosed, nextDate);
      }

      onClose();
    } catch (err: any) {
      setError(err.message || "Ошибка при применении изменений");
    } finally {
      setApplying(false);
    }
  };

  return {
    logs,
    loading,
    workDate,
    setWorkDate,
    qtyInput,
    percentInput,
    note,
    setNote,
    draftIsClosed,
    setDraftIsClosed,
    draftCloseDate,
    setDraftCloseDate,
    applying,
    error,
    planQty,
    totalDone,
    remainingQty,
    totalPercent,
    isOverrun,
    handleQtyChange,
    handlePercentChange,
    handleAddStageToDraft,
    handleDeleteStageFromDraft,
    handleApplyAll,
  };
}

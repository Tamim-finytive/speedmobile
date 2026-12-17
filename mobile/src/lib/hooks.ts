import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { Alert, Platform } from "react-native";
import { useToast } from "@/components/toast";
import { api, ApiError, type TicketRow } from "./api";
import { STAGE_LABEL, type Stage } from "./domain";
import { error as hapticError, success } from "./haptics";

export function useHome<T>() {
  return useQuery({ queryKey: ["home"], queryFn: () => api<T>("home"), refetchInterval: 60_000 });
}

/** Native confirm sheet; window.confirm on the web preview. */
export function confirm(title: string, message: string, ok = "OK", destructive = false): Promise<boolean> {
  if (Platform.OS === "web") return Promise.resolve(globalThis.confirm?.(`${title}\n\n${message}`) ?? true);
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      { text: ok, style: destructive ? "destructive" : "default", onPress: () => resolve(true) },
    ]),
  );
}

/**
 * Move a ticket to a stage with optimistic UI + Undo toast.
 * Undo issues the reverse move (the timeline keeps both, which is the honest record).
 */
export function useMoveStage() {
  const qc = useQueryClient();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: (v: { id: string; to: Stage; note?: string; showCustomer?: boolean; workLog?: { action: string; proof: string } }) =>
      api(`tickets/${v.id}/stage`, { body: { stage: v.to, note: v.note, showCustomer: v.showCustomer, workLog: v.workLog } }),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["home"] });
      qc.invalidateQueries({ queryKey: ["ticket"] });
      qc.invalidateQueries({ queryKey: ["tickets"] });
    },
  });

  // One move at a time, with a short pause after it: the button under the thumb has just become the next step.
  const busyUntil = useRef(0);

  return async (t: Pick<TicketRow, "id" | "stage">, to: Stage, opts: { note?: string; showCustomer?: boolean; undo?: boolean; proofRequired?: boolean } = {}) => {
    if (Date.now() < busyUntil.current) return;
    busyUntil.current = Infinity;
    if (to === "quality_check" && opts.proofRequired && !(await confirm("Send to QA?", "The job is locked for you until QA approves it or sends it back.", "Send to QA"))) {
      busyUntil.current = 0;
      return;
    }
    const from = t.stage;
    const workLog = opts.proofRequired
      ? { action: `Moved to ${STAGE_LABEL[to]}`, proof: opts.note?.trim() || `Moved to ${STAGE_LABEL[to]}` }
      : undefined;
    const allowUndo = opts.undo ?? !opts.proofRequired;
    mutation.mutate(
      { id: t.id, to, note: opts.note, showCustomer: opts.showCustomer, workLog },
      {
        onSettled: () => (busyUntil.current = Date.now() + 1200),
        onSuccess: () => {
          success();
          toast({
            text: `Moved to ${STAGE_LABEL[to]}`,
            tone: "ok",
            action: allowUndo ? { label: "Undo", run: () => mutation.mutate({ id: t.id, to: from }) } : undefined,
          });
        },
        onError: (e) => {
          hapticError();
          toast({ text: e instanceof ApiError ? e.message : "Couldn’t update. Try again.", tone: "bad" });
        },
      },
    );
  };
}

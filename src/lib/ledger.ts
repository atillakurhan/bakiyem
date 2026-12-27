import type { Tables } from "@/integrations/supabase/types";

export type Contact = Tables<"contacts">;
export type Payment = Tables<"payments">;
export type Transaction = Tables<"transactions"> & {
  contact?: { id: string; name: string } | null;
  payments?: { amount: number }[] | null;
};
export type TransactionType = Transaction["type"];
export type TransactionStatus = Transaction["status"];

export const STATUS_LABEL: Record<TransactionStatus, string> = {
  open: "Açık",
  partial: "Kısmi",
  paid: "Ödendi",
  cancelled: "İptal",
};

// Tutarlar kuruşa yuvarlanır; 0.1 + 0.2 gibi toplamlar bakiyede artık bırakmasın.
export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const paidTotal = (t: Pick<Transaction, "payments">) =>
  round2((t.payments ?? []).reduce((sum, p) => sum + Number(p.amount), 0));

export const remainingOf = (t: Pick<Transaction, "amount" | "payments">) =>
  round2(Number(t.amount) - paidTotal(t));

export const isOpen = (t: Pick<Transaction, "status">) =>
  t.status === "open" || t.status === "partial";

/** Ödenen tutara göre durum. İptal edilmiş işlem iptal kalır. */
export const statusFor = (
  t: Pick<Transaction, "amount" | "status">,
  paid: number,
): TransactionStatus => {
  if (t.status === "cancelled") return "cancelled";
  if (paid >= Number(t.amount)) return "paid";
  return paid > 0 ? "partial" : "open";
};

/** Ödeme tutarını okur; geçersizse ya da kalandan fazlaysa hata verir. */
export const parsePayment = (value: string, remaining: number) => {
  const amount = round2(parseFloat(value.replace(",", ".")));
  if (!amount || amount <= 0) throw new Error("Geçerli bir tutar girin");
  if (amount > remaining) throw new Error("Tutar kalan bakiyeden fazla olamaz");
  return amount;
};

export interface Summary {
  totalReceivable: number;
  totalPayable: number;
  remainingReceivable: number;
  remainingPayable: number;
  net: number;
}

/** İptal edilen işlemler toplamlara girmez. */
export const summarize = (transactions: Transaction[]): Summary => {
  const s = { totalReceivable: 0, totalPayable: 0, remainingReceivable: 0, remainingPayable: 0 };
  for (const t of transactions) {
    if (t.status === "cancelled") continue;
    if (t.type === "receivable") {
      s.totalReceivable += Number(t.amount);
      s.remainingReceivable += remainingOf(t);
    } else {
      s.totalPayable += Number(t.amount);
      s.remainingPayable += remainingOf(t);
    }
  }
  return {
    totalReceivable: round2(s.totalReceivable),
    totalPayable: round2(s.totalPayable),
    remainingReceivable: round2(s.remainingReceivable),
    remainingPayable: round2(s.remainingPayable),
    net: round2(s.remainingReceivable - s.remainingPayable),
  };
};

/** Toplu ödemeyi, vadesi en eski işlemden başlayarak açık işlemlere dağıtır. */
export const allocate = (transactions: Transaction[], type: TransactionType, amount: number) => {
  let left = round2(amount || 0);
  const rows: { tx: Transaction; remaining: number; alloc: number }[] = [];
  const queue = transactions
    .filter(t => t.type === type && isOpen(t) && remainingOf(t) > 0)
    .sort((a, b) => (a.due_date || a.issue_date).localeCompare(b.due_date || b.issue_date));
  for (const tx of queue) {
    if (left <= 0) break;
    const remaining = remainingOf(tx);
    const alloc = Math.min(left, remaining);
    rows.push({ tx, remaining, alloc });
    left = round2(left - alloc);
  }
  return { rows, leftover: Math.max(0, left) };
};

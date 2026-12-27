import { STATUS_LABEL, paidTotal, remainingOf, type Transaction } from "@/lib/ledger";

const money = (n: number) => n.toFixed(2).replace(".", ",");

// Başında =, +, - veya @ olan metinleri Excel formül sanmasın.
const cell = (value: string) => {
  const safe = /^[=+\-@\t]/.test(value) && !/^-?\d+(,\d+)?$/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
};

export const transactionsToCsv = (transactions: Transaction[]) => {
  const rows = [
    ["Tip", "Cari", "Tutar", "Ödenen", "Kalan", "Düzenleme", "Vade", "Durum", "Fatura No", "Açıklama"],
    ...transactions.map(t => [
      t.type === "receivable" ? "Alacak" : "Verecek",
      t.contact?.name ?? "",
      money(Number(t.amount)),
      money(paidTotal(t)),
      money(remainingOf(t)),
      t.issue_date ?? "",
      t.due_date ?? "",
      STATUS_LABEL[t.status],
      t.invoice_number ?? "",
      t.description ?? "",
    ]),
  ];
  return "\uFEFF" + rows.map(r => r.map(cell).join(";")).join("\r\n");
};

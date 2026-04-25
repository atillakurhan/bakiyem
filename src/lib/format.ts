export const formatCurrency = (amount: number | string) => {
  const n = typeof amount === "string" ? parseFloat(amount) : amount;
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    minimumFractionDigits: 2,
  }).format(n || 0);
};

export const formatDate = (date: string | Date | null | undefined) => {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
};

export const isOverdue = (dueDate: string | null | undefined, status: string) => {
  if (!dueDate || status === "paid" || status === "cancelled") return false;
  return new Date(dueDate) < new Date(new Date().toDateString());
};

export const daysUntil = (date: string) => {
  const diff = new Date(date).getTime() - new Date(new Date().toDateString()).getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
};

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

/** Yerel tarihi YYYY-AA-GG verir. toISOString UTC kullandığı için gece yarısından sonra dünü döndürür. */
export const todayISO = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Türkçe harflere uygun, büyük/küçük harf duyarsız arama. */
export const matches = (query: string, ...fields: (string | null | undefined)[]) => {
  const q = query.toLocaleLowerCase("tr").trim();
  return !q || fields.some(f => f?.toLocaleLowerCase("tr").includes(q));
};

export const isOverdue = (dueDate: string | null | undefined, status: string) => {
  if (!dueDate || status === "paid" || status === "cancelled") return false;
  return dueDate < todayISO();
};

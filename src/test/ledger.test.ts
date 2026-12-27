import { describe, expect, it } from "vitest";
import { transactionsToCsv } from "@/lib/csv";
import { errorMessage } from "@/lib/errors";
import { isOverdue, matches, todayISO } from "@/lib/format";
import { allocate, parsePayment, remainingOf, statusFor, summarize, type Transaction } from "@/lib/ledger";

const tx = (over: Partial<Transaction>): Transaction => ({
  id: "t1", user_id: "u1", contact_id: "c1", type: "receivable", amount: 100, status: "open",
  issue_date: "2026-01-10", due_date: null, description: null, invoice_number: null,
  created_at: "", updated_at: "", contact: { id: "c1", name: "Yılmaz Market" }, payments: [], ...over,
});

describe("bakiye", () => {
  it("kuruş artığı bırakmaz", () => {
    expect(remainingOf(tx({ amount: 0.3, payments: [{ amount: 0.1 }, { amount: 0.2 }] }))).toBe(0);
  });

  it("alacak ve vereceği ayrı toplar, neti hesaplar", () => {
    const s = summarize([
      tx({ amount: 1000, payments: [{ amount: 250 }] }),
      tx({ type: "payable", amount: 400 }),
    ]);
    expect(s).toMatchObject({ totalReceivable: 1000, remainingReceivable: 750, remainingPayable: 400, net: 350 });
  });

  it("iptal edilen işlemi saymaz", () => {
    expect(summarize([tx({ status: "cancelled" })]).net).toBe(0);
  });

  it("ödemeye göre durum değişir, iptal iptal kalır", () => {
    expect(statusFor(tx({}), 0)).toBe("open");
    expect(statusFor(tx({}), 40)).toBe("partial");
    expect(statusFor(tx({}), 100)).toBe("paid");
    expect(statusFor(tx({ status: "cancelled" }), 100)).toBe("cancelled");
  });
});

describe("ödeme", () => {
  it("virgüllü tutarı okur", () => expect(parsePayment("12,50", 100)).toBe(12.5));
  it("sıfır, boş ve kalandan fazla tutarı kabul etmez", () => {
    expect(() => parsePayment("0", 100)).toThrow();
    expect(() => parsePayment("", 100)).toThrow();
    expect(() => parsePayment("100.01", 100)).toThrow(/fazla/);
  });

  it("toplu ödemeyi vadesi en eski işlemden başlatır", () => {
    const list = [
      tx({ id: "yeni", due_date: "2026-03-01" }),
      tx({ id: "eski", due_date: "2026-01-15" }),
      tx({ id: "kapali", status: "paid", payments: [{ amount: 100 }] }),
      tx({ id: "verecek", type: "payable" }),
    ];
    const { rows, leftover } = allocate(list, "receivable", 130);
    expect(rows.map(r => [r.tx.id, r.alloc])).toEqual([["eski", 100], ["yeni", 30]]);
    expect(leftover).toBe(0);
    expect(allocate(list, "receivable", 250).leftover).toBe(50);
  });
});

describe("tarih, arama ve rapor", () => {
  it("gece yarısından sonra bugünün tarihini verir", () => {
    expect(todayISO(new Date(2026, 0, 5, 0, 30))).toBe("2026-01-05");
  });

  it("bugün vadesi gelen işlem gecikmiş sayılmaz", () => {
    expect(isOverdue(todayISO(), "open")).toBe(false);
    expect(isOverdue("2020-01-01", "open")).toBe(true);
    expect(isOverdue("2020-01-01", "paid")).toBe(false);
  });

  it("aramada İ ve I harflerini doğru eşler", () => {
    expect(matches("istanbul", "İSTANBUL Gıda")).toBe(true);
    expect(matches("ışık", "IŞIK Elektrik")).toBe(true);
    expect(matches("ankara", "İstanbul", null)).toBe(false);
  });

  it("CSV'de Türkçe durum ve ondalık virgül kullanır, formülü etkisizleştirir", () => {
    const csv = transactionsToCsv([tx({ amount: 1250.5, description: "=1+1" })]);
    expect(csv).toContain('"1250,50"');
    expect(csv).toContain('"Açık"');
    expect(csv).toContain(`"'=1+1"`);
  });

  it("bilinen hataları Türkçe gösterir", () => {
    expect(errorMessage(new Error("Invalid login credentials"))).toBe("E-posta ya da şifre hatalı");
  });
});

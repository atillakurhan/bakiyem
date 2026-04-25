import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { formatCurrency, formatDate, isOverdue } from "@/lib/format";
import { Trash2, Plus, FileText, Calendar, User as UserIcon, AlertCircle } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  transaction: any | null;
  userId: string;
}

export const TransactionDetail = ({ open, onOpenChange, transaction, userId }: Props) => {
  const qc = useQueryClient();
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));

  const { data: payments = [] } = useQuery({
    queryKey: ["payments", transaction?.id],
    enabled: !!transaction?.id,
    queryFn: async () => {
      const { data, error } = await supabase.from("payments").select("*")
        .eq("transaction_id", transaction.id).order("payment_date", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const addPayment = useMutation({
    mutationFn: async () => {
      const amt = parseFloat(paymentAmount);
      if (!amt || amt <= 0) throw new Error("Geçerli tutar girin");
      const { error } = await supabase.from("payments").insert({
        user_id: userId, transaction_id: transaction.id,
        amount: amt, payment_date: paymentDate, note: paymentNote || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["summary"] });
      setPaymentAmount(""); setPaymentNote("");
      toast.success("Ödeme kaydedildi");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deletePayment = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("payments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["summary"] });
      toast.success("Ödeme silindi");
    },
  });

  const deleteTransaction = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("transactions").delete().eq("id", transaction.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["summary"] });
      toast.success("İşlem silindi");
      onOpenChange(false);
    },
  });

  if (!transaction) return null;

  const totalPaid = payments.reduce((s, p) => s + Number(p.amount), 0);
  const remaining = Number(transaction.amount) - totalPaid;
  const isReceivable = transaction.type === "receivable";
  const overdue = isOverdue(transaction.due_date, transaction.status);

  const statusLabel: Record<string, string> = {
    open: "Açık", partial: "Kısmi Ödendi", paid: "Tamamlandı", cancelled: "İptal",
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle>İşlem Detayı</SheetTitle>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Üst kart */}
          <Card className={`p-5 border-l-4 ${isReceivable ? "border-l-receivable" : "border-l-payable"}`}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-sm text-muted-foreground">{isReceivable ? "Alacak" : "Verecek"}</div>
                <div className={`text-3xl font-bold mt-1 ${isReceivable ? "text-receivable" : "text-payable"}`}>
                  {formatCurrency(transaction.amount)}
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <Badge variant={transaction.status === "paid" ? "default" : "secondary"}>
                    {statusLabel[transaction.status]}
                  </Badge>
                  {overdue && (
                    <Badge variant="destructive" className="gap-1">
                      <AlertCircle className="w-3 h-3" />Vadesi Geçti
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-5 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground">
                <UserIcon className="w-4 h-4" /><span>{transaction.contact?.name}</span>
              </div>
              {transaction.invoice_number && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <FileText className="w-4 h-4" /><span>{transaction.invoice_number}</span>
                </div>
              )}
              <div className="flex items-center gap-2 text-muted-foreground">
                <Calendar className="w-4 h-4" /><span>Düz: {formatDate(transaction.issue_date)}</span>
              </div>
              {transaction.due_date && (
                <div className={`flex items-center gap-2 ${overdue ? "text-destructive font-medium" : "text-muted-foreground"}`}>
                  <Calendar className="w-4 h-4" /><span>Vade: {formatDate(transaction.due_date)}</span>
                </div>
              )}
            </div>

            {transaction.description && (
              <p className="mt-4 text-sm text-foreground bg-muted/50 p-3 rounded-md">{transaction.description}</p>
            )}

            <div className="grid grid-cols-3 gap-3 mt-5 pt-5 border-t">
              <div><div className="text-xs text-muted-foreground">Toplam</div><div className="font-semibold">{formatCurrency(transaction.amount)}</div></div>
              <div><div className="text-xs text-muted-foreground">Ödenen</div><div className="font-semibold text-success">{formatCurrency(totalPaid)}</div></div>
              <div><div className="text-xs text-muted-foreground">Kalan</div><div className="font-semibold text-primary">{formatCurrency(remaining)}</div></div>
            </div>
          </Card>

          {/* Tahsilat ekleme */}
          {transaction.status !== "paid" && transaction.status !== "cancelled" && (
            <Card className="p-5">
              <h3 className="font-semibold mb-3">{isReceivable ? "Tahsilat Ekle" : "Ödeme Ekle"}</h3>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Tutar</Label><Input type="number" step="0.01" placeholder={remaining.toString()} value={paymentAmount} onChange={e => setPaymentAmount(e.target.value)} /></div>
                  <div><Label>Tarih</Label><Input type="date" value={paymentDate} onChange={e => setPaymentDate(e.target.value)} /></div>
                </div>
                <div><Label>Not</Label><Textarea rows={2} value={paymentNote} onChange={e => setPaymentNote(e.target.value)} /></div>
                <Button onClick={() => addPayment.mutate()} disabled={addPayment.isPending} className="w-full">
                  <Plus className="w-4 h-4 mr-2" />Kaydet
                </Button>
              </div>
            </Card>
          )}

          {/* Ödeme geçmişi */}
          <div>
            <h3 className="font-semibold mb-3">Ödeme Geçmişi ({payments.length})</h3>
            {payments.length === 0 ? (
              <Card className="p-6 text-center text-muted-foreground text-sm">Henüz ödeme yok</Card>
            ) : (
              <div className="space-y-2">
                {payments.map((p) => (
                  <Card key={p.id} className="p-3 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-success">{formatCurrency(p.amount)}</div>
                      <div className="text-xs text-muted-foreground">{formatDate(p.payment_date)}{p.note ? ` • ${p.note}` : ""}</div>
                    </div>
                    <Button size="icon" variant="ghost" onClick={() => deletePayment.mutate(p.id)}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </Card>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t">
            <Button variant="destructive" className="w-full" onClick={() => {
              if (confirm("Bu işlemi silmek istediğinize emin misiniz?")) deleteTransaction.mutate();
            }}>
              <Trash2 className="w-4 h-4 mr-2" />İşlemi Sil
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};

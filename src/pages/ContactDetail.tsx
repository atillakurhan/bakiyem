import { useState, useMemo, useEffect } from "react";
import { useParams, useNavigate, Navigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { TransactionDialog } from "@/components/TransactionDialog";
import { TransactionDetail } from "@/components/TransactionDetail";
import { ContactDialog } from "@/components/ContactDialog";
import { FontSizeControl } from "@/components/FontSizeControl";
import { formatCurrency, formatDate, isOverdue } from "@/lib/format";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, Phone, Mail, MapPin, StickyNote, Edit, Trash2,
  ArrowDownRight, ArrowUpRight, AlertCircle, Wallet, Loader2, MoreVertical,
  TrendingUp, TrendingDown, Wallet2,
} from "lucide-react";

const ContactDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [tab, setTab] = useState("all");
  const [txDialogOpen, setTxDialogOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState<"receivable" | "payable">("receivable");
  const [editOpen, setEditOpen] = useState(false);
  const [detailTx, setDetailTx] = useState<any>(null);
  const [quickPaymentTx, setQuickPaymentTx] = useState<any>(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  const { data: contact, isLoading: loadingContact } = useQuery({
    queryKey: ["contact", id],
    enabled: !!user && !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from("contacts").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: transactions = [], isLoading: loadingTx } = useQuery({
    queryKey: ["transactions", "byContact", id],
    enabled: !!user && !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("*, contact:contacts(id,name), payments(amount)")
        .eq("contact_id", id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (contact?.name) document.title = `${contact.name} — Cari Detayı`;
  }, [contact?.name]);

  const deleteContact = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("contacts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["contacts"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
      toast.success("Cari silindi");
      navigate("/");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const summary = useMemo(() => {
    let totalR = 0, totalP = 0, paidR = 0, paidP = 0, overdueCount = 0, openCount = 0;
    transactions.forEach((t: any) => {
      const paid = (t.payments ?? []).reduce((s: number, p: any) => s + Number(p.amount), 0);
      if (t.type === "receivable") { totalR += Number(t.amount); paidR += paid; }
      else { totalP += Number(t.amount); paidP += paid; }
      if (isOverdue(t.due_date, t.status)) overdueCount++;
      if (t.status === "open" || t.status === "partial") openCount++;
    });
    const remainingR = totalR - paidR;
    const remainingP = totalP - paidP;
    return {
      totalR, totalP, remainingR, remainingP,
      net: remainingR - remainingP,
      overdueCount, openCount, count: transactions.length,
    };
  }, [transactions]);

  const filteredTx = useMemo(() => {
    return transactions.filter((t: any) => {
      if (tab === "all") return true;
      if (tab === "open") return t.status === "open" || t.status === "partial";
      if (tab === "paid") return t.status === "paid";
      return t.type === tab;
    });
  }, [transactions, tab]);

  if (loading || loadingContact) {
    return <div className="min-h-screen grid place-items-center"><Loader2 className="animate-spin" /></div>;
  }
  if (!user) return <Navigate to="/auth" replace />;
  if (!contact) {
    return (
      <div className="min-h-screen grid place-items-center p-6">
        <Card className="p-8 text-center max-w-md">
          <p className="text-muted-foreground mb-4">Cari bulunamadı.</p>
          <Button onClick={() => navigate("/")}>Ana sayfaya dön</Button>
        </Card>
      </div>
    );
  }

  const statusLabel: Record<string, string> = {
    open: "Açık", partial: "Kısmi", paid: "Ödendi", cancelled: "İptal",
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
      {/* Header */}
      <header className="bg-card border-b sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Button variant="ghost" size="icon" onClick={() => navigate("/")} title="Geri">
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div className="w-10 h-10 rounded-full bg-primary/10 text-primary grid place-items-center font-semibold shrink-0">
              {contact.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-lg leading-tight truncate">{contact.name}</h1>
              <p className="text-xs text-muted-foreground truncate">
                {summary.count} işlem{summary.openCount > 0 && ` • ${summary.openCount} açık`}
                {summary.overdueCount > 0 && ` • ${summary.overdueCount} geçmiş`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <FontSizeControl />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon"><MoreVertical className="w-4 h-4" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setEditOpen(true)}>
                  <Edit className="w-4 h-4 mr-2" />Cariyi Düzenle
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive"
                  onClick={() => {
                    if (confirm(`${contact.name} ve tüm işlemleri silinecek. Emin misiniz?`)) deleteContact.mutate();
                  }}
                >
                  <Trash2 className="w-4 h-4 mr-2" />Cariyi Sil
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
        {/* İletişim bilgileri */}
        {(contact.phone || contact.email || contact.address || contact.notes) && (
          <Card className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {contact.phone && (
                <a href={`tel:${contact.phone}`} className="flex items-center gap-2 text-muted-foreground hover:text-primary">
                  <Phone className="w-4 h-4" /><span>{contact.phone}</span>
                </a>
              )}
              {contact.email && (
                <a href={`mailto:${contact.email}`} className="flex items-center gap-2 text-muted-foreground hover:text-primary">
                  <Mail className="w-4 h-4" /><span>{contact.email}</span>
                </a>
              )}
              {contact.address && (
                <div className="flex items-center gap-2 text-muted-foreground sm:col-span-2">
                  <MapPin className="w-4 h-4 shrink-0" /><span>{contact.address}</span>
                </div>
              )}
              {contact.notes && (
                <div className="flex items-start gap-2 text-muted-foreground sm:col-span-2">
                  <StickyNote className="w-4 h-4 mt-0.5 shrink-0" /><span className="whitespace-pre-wrap">{contact.notes}</span>
                </div>
              )}
            </div>
          </Card>
        )}

        {/* Bakiye özeti */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="p-4 border-l-4 border-l-receivable">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-muted-foreground">Alacak (Kalan)</span>
              <TrendingUp className="w-4 h-4 text-receivable" />
            </div>
            <div className="text-xl font-bold text-receivable">{formatCurrency(summary.remainingR)}</div>
            <div className="text-xs text-muted-foreground mt-0.5">Brüt: {formatCurrency(summary.totalR)}</div>
          </Card>
          <Card className="p-4 border-l-4 border-l-payable">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-muted-foreground">Verecek (Kalan)</span>
              <TrendingDown className="w-4 h-4 text-payable" />
            </div>
            <div className="text-xl font-bold text-payable">{formatCurrency(summary.remainingP)}</div>
            <div className="text-xs text-muted-foreground mt-0.5">Brüt: {formatCurrency(summary.totalP)}</div>
          </Card>
          <Card className="p-4 border-l-4 border-l-primary">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-muted-foreground">Net Bakiye</span>
              <Wallet2 className="w-4 h-4 text-primary" />
            </div>
            <div className={`text-xl font-bold ${summary.net >= 0 ? "text-success" : "text-destructive"}`}>
              {formatCurrency(summary.net)}
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {summary.net >= 0 ? "Bu kişi size borçlu" : "Bu kişiye borçlusunuz"}
            </div>
          </Card>
          <Card className="p-4 border-l-4 border-l-warning">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-muted-foreground">Vadesi Geçen</span>
              <AlertCircle className="w-4 h-4 text-warning" />
            </div>
            <div className="text-xl font-bold text-warning">{summary.overdueCount}</div>
            <div className="text-xs text-muted-foreground mt-0.5">İşlem</div>
          </Card>
        </div>

        {/* Hızlı eylemler */}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => { setTxDefaultType("receivable"); setTxDialogOpen(true); }} className="gap-2">
            <ArrowDownRight className="w-4 h-4" />Alacak Ekle
          </Button>
          <Button onClick={() => { setTxDefaultType("payable"); setTxDialogOpen(true); }} variant="secondary" className="gap-2">
            <ArrowUpRight className="w-4 h-4" />Verecek Ekle
          </Button>
          <Button
            onClick={() => setBulkOpen(true)}
            variant="outline"
            className="gap-2 ml-auto"
            disabled={summary.remainingR <= 0 && summary.remainingP <= 0}
          >
            <Wallet className="w-4 h-4" />Toplu Tahsilat/Ödeme
          </Button>
        </div>


        {/* İşlem listesi */}
        <Card className="p-4">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="w-full sm:w-auto flex-wrap h-auto">
              <TabsTrigger value="all">Tümü ({transactions.length})</TabsTrigger>
              <TabsTrigger value="receivable">Alacaklar</TabsTrigger>
              <TabsTrigger value="payable">Verecekler</TabsTrigger>
              <TabsTrigger value="open">Açık</TabsTrigger>
              <TabsTrigger value="paid">Tamamlanan</TabsTrigger>
            </TabsList>

            <TabsContent value={tab} className="mt-4">
              {loadingTx ? (
                <div className="grid place-items-center py-12"><Loader2 className="animate-spin" /></div>
              ) : filteredTx.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground text-sm">
                  Bu kategoride işlem yok.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredTx.map((t: any) => {
                    const paid = (t.payments ?? []).reduce((s: number, p: any) => s + Number(p.amount), 0);
                    const remaining = Number(t.amount) - paid;
                    const overdue = isOverdue(t.due_date, t.status);
                    const isR = t.type === "receivable";
                    const canPay = t.status !== "paid" && t.status !== "cancelled";
                    return (
                      <Card key={t.id} className={`p-3 border-l-4 ${isR ? "border-l-receivable" : "border-l-payable"} hover:shadow-md transition`}>
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-lg grid place-items-center shrink-0 cursor-pointer ${isR ? "bg-receivable-soft text-receivable" : "bg-payable-soft text-payable"}`}
                            onClick={() => setDetailTx(t)}
                          >
                            {isR ? <ArrowDownRight className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                          </div>
                          <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setDetailTx(t)}>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-medium text-sm">
                                {isR ? "Alacak" : "Verecek"}
                              </span>
                              <Badge variant={t.status === "paid" ? "default" : "secondary"} className="text-xs">
                                {statusLabel[t.status]}
                              </Badge>
                              {overdue && (
                                <Badge variant="destructive" className="text-xs gap-1">
                                  <AlertCircle className="w-3 h-3" />Geçmiş
                                </Badge>
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground mt-0.5 truncate">
                              {t.invoice_number && <span>{t.invoice_number} • </span>}
                              {t.due_date ? `Vade: ${formatDate(t.due_date)}` : `Düz: ${formatDate(t.issue_date)}`}
                            </div>
                          </div>
                          <div className="text-right shrink-0 cursor-pointer" onClick={() => setDetailTx(t)}>
                            <div className={`font-bold ${isR ? "text-receivable" : "text-payable"}`}>
                              {formatCurrency(remaining)}
                            </div>
                            {paid > 0 && (
                              <div className="text-xs text-muted-foreground">/ {formatCurrency(t.amount)}</div>
                            )}
                          </div>
                          {canPay && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="shrink-0 hidden sm:flex"
                              onClick={(e) => { e.stopPropagation(); setQuickPaymentTx(t); }}
                              title="Hızlı ödeme/tahsilat"
                            >
                              <Wallet className="w-3.5 h-3.5 mr-1" />Tahsil
                            </Button>
                          )}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </Card>
      </main>

      {txDialogOpen && (
        <TransactionDialog
          open={txDialogOpen}
          onOpenChange={setTxDialogOpen}
          userId={user.id}
          defaultType={txDefaultType}
          presetContactId={id}
        />
      )}
      {editOpen && (
        <ContactDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          userId={user.id}
          initial={contact}
        />
      )}
      <TransactionDetail
        open={!!detailTx}
        onOpenChange={(o) => !o && setDetailTx(null)}
        transaction={detailTx}
        userId={user.id}
      />
      <QuickPaymentDialog
        transaction={quickPaymentTx}
        onClose={() => setQuickPaymentTx(null)}
        userId={user.id}
      />
      <BulkPaymentDialog
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        userId={user.id}
        transactions={transactions}
        remainingR={summary.remainingR}
        remainingP={summary.remainingP}
        contactName={contact.name}
      />
    </div>
  );
};

// Hızlı ödeme/tahsilat dialog
const QuickPaymentDialog = ({ transaction, onClose, userId }: { transaction: any; onClose: () => void; userId: string }) => {
  const qc = useQueryClient();
  const paid = (transaction?.payments ?? []).reduce((s: number, p: any) => s + Number(p.amount), 0);
  const remaining = transaction ? Number(transaction.amount) - paid : 0;
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");

  useEffect(() => {
    if (transaction) {
      setAmount(remaining.toString());
      setDate(new Date().toISOString().slice(0, 10));
      setNote("");
    }
  }, [transaction?.id]);

  const mutation = useMutation({
    mutationFn: async () => {
      const amt = parseFloat(amount);
      if (!amt || amt <= 0) throw new Error("Geçerli tutar girin");
      const { error } = await supabase.from("payments").insert({
        user_id: userId, transaction_id: transaction.id,
        amount: amt, payment_date: date, note: note || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["payments"] });
      toast.success("Ödeme kaydedildi");
      onClose();
    },
    onError: (e: any) => toast.error(e.message),
  });

  if (!transaction) return null;
  const isR = transaction.type === "receivable";

  return (
    <Dialog open={!!transaction} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isR ? "Tahsilat Ekle" : "Ödeme Ekle"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="bg-muted/50 p-3 rounded-md text-sm">
            <div className="text-muted-foreground text-xs">Kalan</div>
            <div className={`font-bold text-lg ${isR ? "text-receivable" : "text-payable"}`}>
              {formatCurrency(remaining)}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Tutar</Label><Input type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} /></div>
            <div><Label>Tarih</Label><Input type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
          </div>
          <div><Label>Not</Label><Textarea rows={2} value={note} onChange={e => setNote(e.target.value)} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>İptal</Button>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Kaydet
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};


// Toplu tahsilat/ödeme dialog — bir kerede büyük bir miktar girilir, FIFO ile açık işlemlere dağıtılır
interface BulkProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  transactions: any[];
  remainingR: number;
  remainingP: number;
  contactName: string;
}

const BulkPaymentDialog = ({ open, onClose, userId, transactions, remainingR, remainingP, contactName }: BulkProps) => {
  const qc = useQueryClient();
  const [type, setType] = useState<"receivable" | "payable">("receivable");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");

  useEffect(() => {
    if (open) {
      // Hangi yön daha mantıklı varsayılan?
      setType(remainingR >= remainingP ? "receivable" : "payable");
      setAmount("");
      setDate(new Date().toISOString().slice(0, 10));
      setNote("");
    }
  }, [open, remainingR, remainingP]);

  // Seçili tipte açık işlemler — eski tarihliden yeniye doğru (FIFO)
  const openTx = useMemo(() => {
    return transactions
      .filter((t: any) => t.type === type && t.status !== "paid" && t.status !== "cancelled")
      .map((t: any) => {
        const paid = (t.payments ?? []).reduce((s: number, p: any) => s + Number(p.amount), 0);
        return { ...t, _paid: paid, _remaining: Number(t.amount) - paid };
      })
      .filter((t: any) => t._remaining > 0)
      .sort((a: any, b: any) => {
        const ad = a.due_date || a.issue_date;
        const bd = b.due_date || b.issue_date;
        return new Date(ad).getTime() - new Date(bd).getTime();
      });
  }, [transactions, type]);

  const totalRemaining = type === "receivable" ? remainingR : remainingP;

  // Dağılım önizleme
  const allocation = useMemo(() => {
    const amt = parseFloat(amount) || 0;
    if (amt <= 0) return [] as { tx: any; alloc: number }[];
    let left = amt;
    const out: { tx: any; alloc: number }[] = [];
    for (const t of openTx) {
      if (left <= 0) break;
      const a = Math.min(left, t._remaining);
      out.push({ tx: t, alloc: a });
      left -= a;
    }
    return out;
  }, [amount, openTx]);

  const amountNum = parseFloat(amount) || 0;
  const allocated = allocation.reduce((s, a) => s + a.alloc, 0);
  const leftover = Math.max(0, amountNum - allocated);

  const mutation = useMutation({
    mutationFn: async () => {
      if (amountNum <= 0) throw new Error("Geçerli tutar girin");
      if (allocation.length === 0) throw new Error("Dağıtılacak açık işlem yok");
      const rows = allocation.map(({ tx, alloc }) => ({
        user_id: userId,
        transaction_id: tx.id,
        amount: alloc,
        payment_date: date,
        note: note ? `${note} (toplu)` : "Toplu tahsilat/ödeme",
      }));
      const { error } = await supabase.from("payments").insert(rows);
      if (error) throw error;
      return rows.length;
    },
    onSuccess: (count) => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["payments"] });
      toast.success(`${count} işleme dağıtıldı`);
      onClose();
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Toplu Tahsilat / Ödeme — {contactName}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setType("receivable")}
              className={`p-3 rounded-lg border-2 transition text-sm font-medium ${type === "receivable" ? "border-receivable bg-receivable-soft text-receivable" : "border-border"}`}
            >
              Alacak Tahsilatı
              <div className="text-xs font-normal mt-0.5 opacity-80">Kalan: {formatCurrency(remainingR)}</div>
            </button>
            <button
              type="button"
              onClick={() => setType("payable")}
              className={`p-3 rounded-lg border-2 transition text-sm font-medium ${type === "payable" ? "border-payable bg-payable-soft text-payable" : "border-border"}`}
            >
              Borç Ödemesi
              <div className="text-xs font-normal mt-0.5 opacity-80">Kalan: {formatCurrency(remainingP)}</div>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Toplam Tutar</Label>
              <Input
                type="number"
                step="0.01"
                placeholder={totalRemaining.toString()}
                value={amount}
                onChange={e => setAmount(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setAmount(totalRemaining.toString())}
                className="text-xs text-primary mt-1 hover:underline"
              >
                Hepsini kapat ({formatCurrency(totalRemaining)})
              </button>
            </div>
            <div><Label>Tarih</Label><Input type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
          </div>

          <div>
            <Label>Not (opsiyonel)</Label>
            <Textarea rows={2} value={note} onChange={e => setNote(e.target.value)} />
          </div>

          {/* Dağılım önizleme */}
          {amountNum > 0 && (
            <div className="border rounded-lg p-3 bg-muted/30 space-y-2 max-h-60 overflow-y-auto">
              <div className="text-xs font-medium text-muted-foreground">
                Dağılım önizleme (vadesi en eski olandan başlar)
              </div>
              {allocation.length === 0 ? (
                <div className="text-sm text-muted-foreground py-2">Açık işlem yok.</div>
              ) : (
                allocation.map(({ tx, alloc }) => (
                  <div key={tx.id} className="flex items-center justify-between text-sm border-b last:border-0 pb-1.5">
                    <div className="min-w-0 flex-1">
                      <div className="truncate">
                        {tx.invoice_number || `İşlem ${formatDate(tx.issue_date)}`}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Kalan: {formatCurrency(tx._remaining)}
                        {tx.due_date && ` • Vade: ${formatDate(tx.due_date)}`}
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <div className="font-semibold text-success">{formatCurrency(alloc)}</div>
                      {alloc >= tx._remaining && (
                        <div className="text-xs text-success">Kapanır</div>
                      )}
                    </div>
                  </div>
                ))
              )}
              {leftover > 0 && (
                <div className="flex items-center justify-between text-sm pt-2 border-t text-warning">
                  <span>Artan (dağıtılamayan)</span>
                  <span className="font-semibold">{formatCurrency(leftover)}</span>
                </div>
              )}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>İptal</Button>
          <Button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || amountNum <= 0 || allocation.length === 0}
          >
            {mutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Dağıt ve Kaydet
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ContactDetail;

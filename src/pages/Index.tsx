import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Navigate, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { TransactionDialog } from "@/components/TransactionDialog";
import { TransactionDetail } from "@/components/TransactionDetail";
import { ContactDialog } from "@/components/ContactDialog";
import { FontSizeControl } from "@/components/FontSizeControl";
import { formatCurrency, formatDate, isOverdue } from "@/lib/format";
import { toast } from "sonner";
import {
  Wallet, Plus, Search, LogOut, TrendingUp, TrendingDown, Users,
  AlertCircle, FileText, Download, Loader2, MoreVertical, Edit, Trash2,
  ArrowUpRight, ArrowDownRight,
} from "lucide-react";

const Dashboard = () => {
  const { user, loading, signOut } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [contactFilter, setContactFilter] = useState<string>("all");
  const [txDialogOpen, setTxDialogOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState<"receivable" | "payable">("receivable");
  const [contactDialogOpen, setContactDialogOpen] = useState(false);
  const [editContact, setEditContact] = useState<any>(null);
  const [contactSearch, setContactSearch] = useState("");
  const [detailTx, setDetailTx] = useState<any>(null);

  useEffect(() => { document.title = "Cari Takip — Alacak Verecek Yönetimi"; }, []);

  const { data: transactions = [], isLoading: loadingTx } = useQuery({
    queryKey: ["transactions"],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("*, contact:contacts(id,name), payments(amount)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: contacts = [] } = useQuery({
    queryKey: ["contacts"],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("contacts").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });

  const deleteContact = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("contacts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["contacts"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
      toast.success("Cari silindi");
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Hesaplamalar
  const summary = useMemo(() => {
    let totalReceivable = 0, totalPayable = 0, paidReceivable = 0, paidPayable = 0, overdueCount = 0;
    transactions.forEach((t: any) => {
      const paid = (t.payments ?? []).reduce((s: number, p: any) => s + Number(p.amount), 0);
      if (t.type === "receivable") {
        totalReceivable += Number(t.amount);
        paidReceivable += paid;
      } else {
        totalPayable += Number(t.amount);
        paidPayable += paid;
      }
      if (isOverdue(t.due_date, t.status)) overdueCount++;
    });
    return {
      totalReceivable, totalPayable,
      remainingReceivable: totalReceivable - paidReceivable,
      remainingPayable: totalPayable - paidPayable,
      net: (totalReceivable - paidReceivable) - (totalPayable - paidPayable),
      overdueCount,
    };
  }, [transactions]);

  // Cari özetleri
  const contactSummaries = useMemo(() => {
    const map = new Map<string, { contact: any; receivable: number; payable: number; openCount: number }>();
    contacts.forEach((c: any) => map.set(c.id, { contact: c, receivable: 0, payable: 0, openCount: 0 }));
    transactions.forEach((t: any) => {
      const e = map.get(t.contact_id);
      if (!e) return;
      const paid = (t.payments ?? []).reduce((s: number, p: any) => s + Number(p.amount), 0);
      const remaining = Number(t.amount) - paid;
      if (t.status === "open" || t.status === "partial") e.openCount++;
      if (t.type === "receivable") e.receivable += remaining;
      else e.payable += remaining;
    });
    return Array.from(map.values());
  }, [transactions, contacts]);

  // Filtreleme
  const filteredTx = useMemo(() => {
    return transactions.filter((t: any) => {
      if (tab === "receivable" && t.type !== "receivable") return false;
      if (tab === "payable" && t.type !== "payable") return false;
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (contactFilter !== "all" && t.contact_id !== contactFilter) return false;
      if (search) {
        const s = search.toLowerCase();
        const inName = t.contact?.name?.toLowerCase().includes(s);
        const inDesc = t.description?.toLowerCase().includes(s);
        const inInv = t.invoice_number?.toLowerCase().includes(s);
        if (!inName && !inDesc && !inInv) return false;
      }
      return true;
    });
  }, [transactions, tab, statusFilter, contactFilter, search]);

  const exportCsv = () => {
    const rows = [["Tip", "Cari", "Tutar", "Ödenen", "Kalan", "Düzenleme", "Vade", "Durum", "Fatura No", "Açıklama"]];
    filteredTx.forEach((t: any) => {
      const paid = (t.payments ?? []).reduce((s: number, p: any) => s + Number(p.amount), 0);
      rows.push([
        t.type === "receivable" ? "Alacak" : "Verecek",
        t.contact?.name ?? "",
        String(t.amount), String(paid), String(Number(t.amount) - paid),
        t.issue_date ?? "", t.due_date ?? "",
        t.status, t.invoice_number ?? "", t.description ?? "",
      ]);
    });
    const csv = "\uFEFF" + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `cari-rapor-${new Date().toISOString().slice(0,10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  if (loading) return <div className="min-h-screen grid place-items-center"><Loader2 className="animate-spin" /></div>;
  if (!user) return <Navigate to="/auth" replace />;

  const statusLabel: Record<string, string> = {
    open: "Açık", partial: "Kısmi", paid: "Ödendi", cancelled: "İptal",
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
      {/* Header */}
      <header className="bg-card border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground grid place-items-center">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-lg leading-tight">Cari Takip</h1>
              <p className="text-xs text-muted-foreground">{user.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <FontSizeControl />
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="w-4 h-4 mr-2" />Çıkış
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Özet kartları */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Card className="p-4 sm:p-5 border-l-4 border-l-receivable">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs sm:text-sm text-muted-foreground">Toplam Alacak</span>
              <TrendingUp className="w-4 h-4 text-receivable" />
            </div>
            <div className="text-xl sm:text-2xl font-bold text-receivable">{formatCurrency(summary.remainingReceivable)}</div>
            <div className="text-xs text-muted-foreground mt-1">Brüt: {formatCurrency(summary.totalReceivable)}</div>
          </Card>
          <Card className="p-4 sm:p-5 border-l-4 border-l-payable">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs sm:text-sm text-muted-foreground">Toplam Verecek</span>
              <TrendingDown className="w-4 h-4 text-payable" />
            </div>
            <div className="text-xl sm:text-2xl font-bold text-payable">{formatCurrency(summary.remainingPayable)}</div>
            <div className="text-xs text-muted-foreground mt-1">Brüt: {formatCurrency(summary.totalPayable)}</div>
          </Card>
          <Card className="p-4 sm:p-5 border-l-4 border-l-primary">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs sm:text-sm text-muted-foreground">Net Bakiye</span>
              <Wallet className="w-4 h-4 text-primary" />
            </div>
            <div className={`text-xl sm:text-2xl font-bold ${summary.net >= 0 ? "text-success" : "text-destructive"}`}>
              {formatCurrency(summary.net)}
            </div>
            <div className="text-xs text-muted-foreground mt-1">Alacak − Verecek</div>
          </Card>
          <Card className="p-4 sm:p-5 border-l-4 border-l-warning">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs sm:text-sm text-muted-foreground">Vadesi Geçen</span>
              <AlertCircle className="w-4 h-4 text-warning" />
            </div>
            <div className="text-xl sm:text-2xl font-bold text-warning">{summary.overdueCount}</div>
            <div className="text-xs text-muted-foreground mt-1">İşlem</div>
          </Card>
        </div>

        {/* Eylem butonları */}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => { setTxDefaultType("receivable"); setTxDialogOpen(true); }} className="gap-2">
            <ArrowDownRight className="w-4 h-4" />Alacak Ekle
          </Button>
          <Button onClick={() => { setTxDefaultType("payable"); setTxDialogOpen(true); }} variant="secondary" className="gap-2">
            <ArrowUpRight className="w-4 h-4" />Verecek Ekle
          </Button>
          <Button onClick={() => { setEditContact(null); setContactDialogOpen(true); }} variant="outline" className="gap-2">
            <Users className="w-4 h-4" />Yeni Cari
          </Button>
          <Button onClick={exportCsv} variant="outline" className="gap-2 ml-auto">
            <Download className="w-4 h-4" />CSV İndir
          </Button>
        </div>

        <Tabs defaultValue="transactions">
          <TabsList>
            <TabsTrigger value="transactions"><FileText className="w-4 h-4 mr-2" />İşlemler</TabsTrigger>
            <TabsTrigger value="contacts"><Users className="w-4 h-4 mr-2" />Cariler</TabsTrigger>
          </TabsList>

          {/* İŞLEMLER */}
          <TabsContent value="transactions" className="space-y-4">
            <Card className="p-4">
              <Tabs value={tab} onValueChange={setTab}>
                <TabsList className="w-full sm:w-auto">
                  <TabsTrigger value="all">Tümü</TabsTrigger>
                  <TabsTrigger value="receivable">Alacaklar</TabsTrigger>
                  <TabsTrigger value="payable">Verecekler</TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
                <div className="relative sm:col-span-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input placeholder="Ara..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tüm Durumlar</SelectItem>
                    <SelectItem value="open">Açık</SelectItem>
                    <SelectItem value="partial">Kısmi Ödenen</SelectItem>
                    <SelectItem value="paid">Tamamlanan</SelectItem>
                    <SelectItem value="cancelled">İptal</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={contactFilter} onValueChange={setContactFilter}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tüm Cariler</SelectItem>
                    {contacts.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </Card>

            {loadingTx ? (
              <div className="grid place-items-center py-12"><Loader2 className="animate-spin" /></div>
            ) : filteredTx.length === 0 ? (
              <Card className="p-12 text-center">
                <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground">Henüz işlem yok. Yukarıdaki butonlardan ekleyebilirsiniz.</p>
              </Card>
            ) : (
              <div className="space-y-2">
                {filteredTx.map((t: any) => {
                  const paid = (t.payments ?? []).reduce((s: number, p: any) => s + Number(p.amount), 0);
                  const remaining = Number(t.amount) - paid;
                  const overdue = isOverdue(t.due_date, t.status);
                  const isR = t.type === "receivable";
                  return (
                    <Card key={t.id} onClick={() => setDetailTx(t)}
                      className={`p-4 cursor-pointer hover:shadow-md transition border-l-4 ${isR ? "border-l-receivable" : "border-l-payable"}`}>
                      <div className="flex items-center gap-3 sm:gap-4">
                        <div className={`w-10 h-10 rounded-lg grid place-items-center shrink-0 ${isR ? "bg-receivable-soft text-receivable" : "bg-payable-soft text-payable"}`}>
                          {isR ? <ArrowDownRight className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold truncate">{t.contact?.name}</span>
                            <Badge variant={t.status === "paid" ? "default" : "secondary"} className="text-xs">
                              {statusLabel[t.status]}
                            </Badge>
                            {overdue && <Badge variant="destructive" className="text-xs gap-1"><AlertCircle className="w-3 h-3" />Geçmiş</Badge>}
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5 truncate">
                            {t.invoice_number && <span>{t.invoice_number} • </span>}
                            {t.due_date ? `Vade: ${formatDate(t.due_date)}` : `Düz: ${formatDate(t.issue_date)}`}
                            {t.description && ` • ${t.description}`}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className={`font-bold text-base sm:text-lg ${isR ? "text-receivable" : "text-payable"}`}>
                            {formatCurrency(remaining)}
                          </div>
                          {paid > 0 && (
                            <div className="text-xs text-muted-foreground">/ {formatCurrency(t.amount)}</div>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* CARİLER */}
          <TabsContent value="contacts" className="space-y-3">
            <Card className="p-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Cari ara (isim, telefon, e-posta, adres)..."
                  value={contactSearch}
                  onChange={e => setContactSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
            </Card>
            {(() => {
              const s = contactSearch.toLowerCase().trim();
              const filtered = s
                ? contactSummaries.filter(({ contact }) =>
                    contact.name?.toLowerCase().includes(s) ||
                    contact.phone?.toLowerCase().includes(s) ||
                    contact.email?.toLowerCase().includes(s) ||
                    contact.address?.toLowerCase().includes(s)
                  )
                : contactSummaries;
              if (contactSummaries.length === 0) {
                return (
                  <Card className="p-12 text-center">
                    <Users className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground">Henüz cari yok. "Yeni Cari" butonundan ekleyin.</p>
                  </Card>
                );
              }
              if (filtered.length === 0) {
                return (
                  <Card className="p-12 text-center">
                    <Search className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground">Aramayla eşleşen cari bulunamadı.</p>
                  </Card>
                );
              }
              return filtered.map(({ contact, receivable, payable, openCount }) => {
                const net = receivable - payable;
                return (
                  <Card
                    key={contact.id}
                    className="p-4 cursor-pointer hover:shadow-md transition"
                    onClick={() => navigate(`/contact/${contact.id}`)}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-11 h-11 rounded-full bg-primary/10 text-primary grid place-items-center font-semibold shrink-0">
                        {contact.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold truncate">{contact.name}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {contact.phone || contact.email || contact.address || "—"}
                          {openCount > 0 && ` • ${openCount} açık işlem`}
                        </div>
                      </div>
                      <div className="hidden sm:flex flex-col items-end text-sm">
                        <span className="text-receivable">A: {formatCurrency(receivable)}</span>
                        <span className="text-payable">V: {formatCurrency(payable)}</span>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-muted-foreground">Bakiye</div>
                        <div className={`font-bold ${net >= 0 ? "text-success" : "text-destructive"}`}>
                          {formatCurrency(net)}
                        </div>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="icon"><MoreVertical className="w-4 h-4" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => { setEditContact(contact); setContactDialogOpen(true); }}>
                            <Edit className="w-4 h-4 mr-2" />Düzenle
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive" onClick={() => {
                            if (confirm(`${contact.name} ve tüm işlemleri silinecek. Emin misiniz?`)) deleteContact.mutate(contact.id);
                          }}>
                            <Trash2 className="w-4 h-4 mr-2" />Sil
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </Card>
                );
              });
            })()}
          </TabsContent>
        </Tabs>
      </main>

      {txDialogOpen && (
        <TransactionDialog open={txDialogOpen} onOpenChange={setTxDialogOpen} userId={user.id} defaultType={txDefaultType} />
      )}
      {contactDialogOpen && (
        <ContactDialog
          key={editContact?.id ?? "new"}
          open={contactDialogOpen}
          onOpenChange={setContactDialogOpen}
          userId={user.id}
          initial={editContact}
        />
      )}
      <TransactionDetail
        open={!!detailTx}
        onOpenChange={(o) => !o && setDetailTx(null)}
        transaction={detailTx}
        userId={user.id}
      />
    </div>
  );
};

export default Dashboard;

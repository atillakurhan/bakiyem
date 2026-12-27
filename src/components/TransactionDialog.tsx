import { useState, useMemo, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { ContactDialog } from "@/components/ContactDialog";
import { errorMessage } from "@/lib/errors";
import { formatCurrency, matches, todayISO } from "@/lib/format";
import { round2 } from "@/lib/ledger";
import { toast } from "sonner";
import { Loader2, Search, Check, ChevronsUpDown, Plus, Trash2, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  userId: string;
  defaultType?: "receivable" | "payable";
  presetContactId?: string;
}


interface LineItem {
  id: string;
  name: string;
  qty: string;
  price: string;
}

const newLine = (): LineItem => ({
  id: Math.random().toString(36).slice(2),
  name: "",
  qty: "1",
  price: "",
});

const lineTotal = (l: LineItem) =>
  round2((parseFloat(l.qty) || 0) * (parseFloat(l.price) || 0));

const buildDescription = (lines: LineItem[], note: string) => {
  const valid = lines.filter(l => l.name.trim() && lineTotal(l) > 0);
  if (!valid.length) return note.trim();
  const header = "Ürün | Adet | B.Fiyat | Toplam";
  const rows = valid.map(
    l => `${l.name} | ${l.qty} | ${l.price} | ${lineTotal(l).toFixed(2)}`
  );
  const total = valid.reduce((s, l) => s + lineTotal(l), 0);
  const block = [header, ...rows, `TOPLAM: ${total.toFixed(2)} ₺`].join("\n");
  return note.trim() ? `${block}\n\n${note.trim()}` : block;
};

export const TransactionDialog = ({ open, onOpenChange, userId, defaultType = "receivable", presetContactId }: Props) => {
  const qc = useQueryClient();
  const today = todayISO();
  const [form, setForm] = useState({
    type: defaultType,
    contact_id: presetContactId ?? "",
    amount: "",
    description: "",
    invoice_number: "",
    issue_date: today,
    due_date: "",
  });

  const [useLineItems, setUseLineItems] = useState(false);
  const [lines, setLines] = useState<LineItem[]>([newLine()]);
  const [contactOpen, setContactOpen] = useState(false);
  const [contactSearch, setContactSearch] = useState("");
  const [newContactOpen, setNewContactOpen] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(f => ({
        ...f,
        type: defaultType,
        contact_id: presetContactId ?? f.contact_id,
      }));
    }
  }, [defaultType, open, presetContactId]);



  const { data: contacts = [] } = useQuery({
    queryKey: ["contacts", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("contacts").select("id,name,phone").order("name");
      if (error) throw error;
      return data;
    },
  });

  const filteredContacts = useMemo(() => {
    return contacts.filter(c => matches(contactSearch, c.name, c.phone));
  }, [contacts, contactSearch]);

  const selectedContact = contacts.find((c) => c.id === form.contact_id);

  const linesTotal = useMemo(
    () => lines.reduce((s, l) => s + lineTotal(l), 0),
    [lines]
  );

  const finalAmount = round2(useLineItems ? linesTotal : parseFloat(form.amount) || 0);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!form.contact_id) throw new Error("Cari seçin");
      if (finalAmount <= 0) throw new Error("Geçerli bir tutar girin");
      if (form.due_date && form.due_date < form.issue_date) throw new Error("Vade, düzenleme tarihinden önce olamaz");
      const description = useLineItems
        ? buildDescription(lines, form.description)
        : form.description || null;
      const { error } = await supabase.from("transactions").insert({
        user_id: userId,
        type: form.type,
        contact_id: form.contact_id,
        amount: finalAmount,
        description: description || null,
        invoice_number: form.invoice_number || null,
        issue_date: form.issue_date,
        due_date: form.due_date || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      toast.success("İşlem eklendi");
      // reset
      setForm({
        type: defaultType, contact_id: "", amount: "", description: "",
        invoice_number: "", issue_date: today, due_date: "",
      });
      setLines([newLine()]);
      setUseLineItems(false);
      onOpenChange(false);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Yeni İşlem</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setForm({ ...form, type: "receivable" })}
                className={`p-3 rounded-lg border-2 transition text-sm font-medium ${form.type === "receivable" ? "border-receivable bg-receivable-soft text-receivable" : "border-border"}`}>
                Alacak
              </button>
              <button type="button" onClick={() => setForm({ ...form, type: "payable" })}
                className={`p-3 rounded-lg border-2 transition text-sm font-medium ${form.type === "payable" ? "border-payable bg-payable-soft text-payable" : "border-border"}`}>
                Verecek
              </button>
            </div>

            {/* Cari arama + seçim + hızlı ekleme */}
            <div>
              <Label>Cari *</Label>
              <div className="flex gap-2">
                <Popover open={contactOpen} onOpenChange={setContactOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      className="flex-1 justify-between font-normal"
                    >
                      {selectedContact ? selectedContact.name : "Cari seçin..."}
                      <ChevronsUpDown className="w-4 h-4 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="p-0 w-[var(--radix-popover-trigger-width)]" align="start">
                    <div className="p-2 border-b">
                      <div className="relative">
                        <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          autoFocus
                          placeholder="Cari ara..."
                          value={contactSearch}
                          onChange={e => setContactSearch(e.target.value)}
                          className="pl-8 h-9"
                        />
                      </div>
                    </div>
                    <div className="max-h-60 overflow-y-auto py-1">
                      {filteredContacts.length === 0 ? (
                        <div className="px-3 py-6 text-sm text-center text-muted-foreground">
                          Cari bulunamadı
                        </div>
                      ) : (
                        filteredContacts.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setForm({ ...form, contact_id: c.id });
                              setContactOpen(false);
                              setContactSearch("");
                            }}
                            className={cn(
                              "flex items-center gap-2 w-full px-3 py-2 text-sm text-left hover:bg-accent",
                              form.contact_id === c.id && "bg-accent"
                            )}
                          >
                            <Check className={cn("w-4 h-4", form.contact_id === c.id ? "opacity-100" : "opacity-0")} />
                            <div className="flex-1 min-w-0">
                              <div className="truncate">{c.name}</div>
                              {c.phone && <div className="text-xs text-muted-foreground truncate">{c.phone}</div>}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                    <div className="border-t p-1">
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-full justify-start"
                        onClick={() => { setContactOpen(false); setNewContactOpen(true); }}
                      >
                        <Plus className="w-4 h-4 mr-2" />Yeni cari ekle
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>
                <Button type="button" variant="outline" size="icon" onClick={() => setNewContactOpen(true)} title="Yeni cari">
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Fatura modu switch */}
            <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/30">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" />
                <div>
                  <Label className="cursor-pointer">Fatura kalemleri</Label>
                  <p className="text-xs text-muted-foreground">Ürün/adet/birim fiyat girerek toplamı otomatik hesapla</p>
                </div>
              </div>
              <Switch checked={useLineItems} onCheckedChange={setUseLineItems} />
            </div>

            {useLineItems ? (
              <div className="space-y-2 rounded-lg border p-3">
                <div className="hidden sm:grid grid-cols-12 gap-2 text-xs font-medium text-muted-foreground px-1">
                  <div className="col-span-5">Ürün / Hizmet</div>
                  <div className="col-span-2">Adet</div>
                  <div className="col-span-2">B. Fiyat</div>
                  <div className="col-span-2 text-right">Toplam</div>
                  <div className="col-span-1"></div>
                </div>
                {lines.map((l, i) => (
                  <div key={l.id} className="grid grid-cols-12 gap-2 items-center">
                    <Input
                      className="col-span-12 sm:col-span-5"
                      placeholder="Ürün adı"
                      value={l.name}
                      onChange={e => setLines(ls => ls.map((x, j) => j === i ? { ...x, name: e.target.value } : x))}
                    />
                    <Input
                      className="col-span-4 sm:col-span-2"
                      type="number" step="0.01" placeholder="Adet"
                      value={l.qty}
                      onChange={e => setLines(ls => ls.map((x, j) => j === i ? { ...x, qty: e.target.value } : x))}
                    />
                    <Input
                      className="col-span-4 sm:col-span-2"
                      type="number" step="0.01" placeholder="Fiyat"
                      value={l.price}
                      onChange={e => setLines(ls => ls.map((x, j) => j === i ? { ...x, price: e.target.value } : x))}
                    />
                    <div className="col-span-3 sm:col-span-2 text-right text-sm font-medium tabular-nums">
                      {formatCurrency(lineTotal(l))}
                    </div>
                    <Button
                      type="button" variant="ghost" size="icon"
                      className="col-span-1 h-9 w-9"
                      onClick={() => setLines(ls => ls.length > 1 ? ls.filter((_, j) => j !== i) : ls)}
                      disabled={lines.length === 1}
                    >
                      <Trash2 className="w-4 h-4 text-muted-foreground" />
                    </Button>
                  </div>
                ))}
                <div className="flex items-center justify-between pt-2 border-t">
                  <Button type="button" variant="outline" size="sm" onClick={() => setLines(ls => [...ls, newLine()])}>
                    <Plus className="w-4 h-4 mr-1" />Kalem ekle
                  </Button>
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Genel Toplam</div>
                    <div className="text-lg font-bold text-primary">{formatCurrency(linesTotal)}</div>
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <Label>Tutar (₺) *</Label>
                <Input type="number" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div><Label>Fatura No</Label><Input value={form.invoice_number} onChange={e => setForm({ ...form, invoice_number: e.target.value })} /></div>
              <div><Label>Düzenleme Tarihi</Label><Input type="date" value={form.issue_date} onChange={e => setForm({ ...form, issue_date: e.target.value })} /></div>
            </div>
            <div>
              <Label>Vade Tarihi</Label>
              <Input type="date" value={form.due_date} onChange={e => setForm({ ...form, due_date: e.target.value })} />
            </div>
            <div>
              <Label>Açıklama / Not</Label>
              <Textarea
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                placeholder={useLineItems ? "Ek not (opsiyonel)" : "Açıklama"}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>İptal</Button>
            <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Kaydet
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ContactDialog
        open={newContactOpen}
        onOpenChange={setNewContactOpen}
        userId={userId}
        onCreated={(id) => setForm(f => ({ ...f, contact_id: id }))}
      />
    </>
  );
};

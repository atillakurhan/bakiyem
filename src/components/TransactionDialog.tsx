import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  userId: string;
  defaultType?: "receivable" | "payable";
}

export const TransactionDialog = ({ open, onOpenChange, userId, defaultType = "receivable" }: Props) => {
  const qc = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    type: defaultType,
    contact_id: "",
    amount: "",
    description: "",
    invoice_number: "",
    issue_date: today,
    due_date: "",
  });

  const { data: contacts = [] } = useQuery({
    queryKey: ["contacts", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("contacts").select("id,name").order("name");
      if (error) throw error;
      return data;
    },
  });

  const mutation = useMutation({
    mutationFn: async () => {
      if (!form.contact_id) throw new Error("Cari seçin");
      if (!form.amount || parseFloat(form.amount) <= 0) throw new Error("Geçerli tutar girin");
      const { error } = await supabase.from("transactions").insert({
        user_id: userId,
        type: form.type as any,
        contact_id: form.contact_id,
        amount: parseFloat(form.amount),
        description: form.description || null,
        invoice_number: form.invoice_number || null,
        issue_date: form.issue_date,
        due_date: form.due_date || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["summary"] });
      toast.success("İşlem eklendi");
      onOpenChange(false);
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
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
          <div>
            <Label>Cari *</Label>
            <Select value={form.contact_id} onValueChange={v => setForm({ ...form, contact_id: v })}>
              <SelectTrigger><SelectValue placeholder="Cari seçin" /></SelectTrigger>
              <SelectContent>
                {contacts.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Tutar (₺) *</Label><Input type="number" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} /></div>
            <div><Label>Fatura No</Label><Input value={form.invoice_number} onChange={e => setForm({ ...form, invoice_number: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Düzenleme Tarihi</Label><Input type="date" value={form.issue_date} onChange={e => setForm({ ...form, issue_date: e.target.value })} /></div>
            <div><Label>Vade Tarihi</Label><Input type="date" value={form.due_date} onChange={e => setForm({ ...form, due_date: e.target.value })} /></div>
          </div>
          <div><Label>Açıklama</Label><Textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>İptal</Button>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Kaydet
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

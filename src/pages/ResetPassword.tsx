import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, KeyRound } from "lucide-react";

const ResetPassword = () => {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Şifre Sıfırla | Cari Takip";

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && session)) {
        setReady(true);
        setChecking(false);
      }
    });

    (async () => {
      try {
        const url = new URL(window.location.href);
        const code = url.searchParams.get("code");
        const errorDescription =
          url.searchParams.get("error_description") ||
          new URLSearchParams(window.location.hash.replace(/^#/, "")).get("error_description");

        if (errorDescription) {
          setErrorMsg(decodeURIComponent(errorDescription.replace(/\+/g, " ")));
          setChecking(false);
          return;
        }

        // PKCE flow: exchange ?code=... for a session
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            setErrorMsg("Sıfırlama bağlantısı geçersiz ya da süresi dolmuş. Lütfen yeni bir bağlantı isteyin.");
            setChecking(false);
            return;
          }
          // clean the URL
          window.history.replaceState({}, "", "/reset-password");
          setReady(true);
          setChecking(false);
          return;
        }

        // Implicit/hash flow or already logged-in recovery session
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          setReady(true);
        }
        setChecking(false);
      } catch (e: any) {
        setErrorMsg(e?.message ?? "Bağlantı doğrulanamadı");
        setChecking(false);
      }
    })();

    return () => subscription.unsubscribe();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) return toast.error("Şifreler eşleşmiyor");
    if (password.length < 6) return toast.error("Şifre en az 6 karakter olmalı");
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success("Şifreniz güncellendi");
      await supabase.auth.signOut();
      navigate("/auth");
    } catch (err: any) {
      toast.error(err.message ?? "Bir hata oluştu");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background to-accent">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary text-primary-foreground mb-4 shadow-lg">
            <KeyRound className="w-7 h-7" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Yeni Şifre Belirle</h1>
          <p className="text-muted-foreground mt-2">Hesabınız için yeni bir şifre girin</p>
        </div>
        <Card className="p-6 shadow-lg">
          {checking ? (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              <Loader2 className="w-5 h-5 mr-2 animate-spin" /> Bağlantı doğrulanıyor...
            </div>
          ) : !ready ? (
            <div className="text-sm text-muted-foreground text-center py-6">
              {errorMsg ?? "Bu sayfayı e-postanızdaki sıfırlama bağlantısı üzerinden açmanız gerekiyor."}
              <div className="mt-4">
                <Button variant="outline" onClick={() => navigate("/auth")}>Giriş sayfasına dön</Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">Yeni Şifre</Label>
                <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm">Şifre Tekrar</Label>
                <Input id="confirm" type="password" value={confirm} onChange={e => setConfirm(e.target.value)} required minLength={6} />
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Şifreyi Güncelle
              </Button>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
};

export default ResetPassword;

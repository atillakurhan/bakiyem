import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";

// Gerçek Supabase yerine sahte istemci
const { authMock, toastMock } = vi.hoisted(() => ({
  authMock: {
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    resetPasswordForEmail: vi.fn(),
    exchangeCodeForSession: vi.fn(),
    updateUser: vi.fn(),
    getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    onAuthStateChange: vi.fn().mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    }),
  },
  toastMock: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: authMock },
}));

vi.mock("sonner", () => ({ toast: toastMock, Toaster: () => null }));

vi.mock("@/hooks/useFontSize", () => ({
  FontSizeProvider: ({ children }: { children: React.ReactNode }) => children,
  useFontSize: () => ({ fontSize: 16, setFontSize: vi.fn() }),
}));

import Auth from "@/pages/Auth";
import ResetPassword from "@/pages/ResetPassword";
import { AuthProvider } from "@/hooks/useAuth";

const renderWithRouter = (initialEntries: string[]) => {
  // Sayfalar kodu window.location üzerinden okuduğu için adresi de eşitle.
  window.history.replaceState({}, "", initialEntries[0]);
  return render(
    <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <Routes>
          <Route path="/auth" element={<Auth />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/" element={<div>Home</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
    </QueryClientProvider>
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  authMock.getSession.mockResolvedValue({ data: { session: null } });
  authMock.onAuthStateChange.mockReturnValue({
    data: { subscription: { unsubscribe: vi.fn() } },
  });
});

afterEach(() => {
  window.history.replaceState({}, "", "/");
});

describe("Şifre sıfırlama akışı", () => {
  it("1) Auth sayfasında 'Şifremi unuttum' linki forgot moduna geçirir", async () => {
    renderWithRouter(["/auth"]);
    await waitFor(() =>
      expect(screen.getByText("Şifremi unuttum")).toBeInTheDocument()
    );
    fireEvent.click(screen.getByText("Şifremi unuttum"));
    expect(
      screen.getByRole("heading", { name: /Şifremi Unuttum/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Sıfırlama Bağlantısı Gönder/i })
    ).toBeInTheDocument();
  });

  it("2) E-posta girip gönderince resetPasswordForEmail doğru redirectTo ile çağrılır", async () => {
    authMock.resetPasswordForEmail.mockResolvedValue({ error: null });
    renderWithRouter(["/auth"]);
    await waitFor(() => screen.getByText("Şifremi unuttum"));
    fireEvent.click(screen.getByText("Şifremi unuttum"));

    await userEvent.type(
      screen.getByLabelText(/E-posta/i),
      "test@example.com"
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Sıfırlama Bağlantısı Gönder/i })
    );

    await waitFor(() => {
      expect(authMock.resetPasswordForEmail).toHaveBeenCalledWith(
        "test@example.com",
        { redirectTo: `${window.location.origin}/reset-password` }
      );
      expect(toastMock.success).toHaveBeenCalled();
    });
  });

  it("3) resetPasswordForEmail hata dönerse toast.error tetiklenir", async () => {
    authMock.resetPasswordForEmail.mockResolvedValue({
      error: { message: "rate limit" },
    });
    renderWithRouter(["/auth"]);
    await waitFor(() => screen.getByText("Şifremi unuttum"));
    fireEvent.click(screen.getByText("Şifremi unuttum"));
    await userEvent.type(
      screen.getByLabelText(/E-posta/i),
      "x@y.com"
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Sıfırlama Bağlantısı Gönder/i })
    );
    await waitFor(() =>
      expect(toastMock.error).toHaveBeenCalledWith("Çok sık denendi, biraz bekleyip tekrar dene")
    );
  });

  it("4) Auth sayfası ?code=... ile açılırsa /reset-password'e yönlendirir", async () => {
    renderWithRouter(["/auth?code=abc123"]);
    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: /Cari Takip/i })
      ).not.toBeInTheDocument();
    });
    // reset-password sayfası render olmalı
    expect(
      screen.getByRole("heading", { name: /Yeni Şifre Belirle/i })
    ).toBeInTheDocument();
  });

  it("5) /reset-password?code=... PKCE kodunu session'a çevirir ve formu gösterir", async () => {
    authMock.exchangeCodeForSession.mockResolvedValue({ error: null });
    renderWithRouter(["/reset-password?code=valid-code"]);

    await waitFor(() =>
      expect(authMock.exchangeCodeForSession).toHaveBeenCalledWith("valid-code")
    );
    await waitFor(() =>
      expect(screen.getByLabelText(/Yeni Şifre/i)).toBeInTheDocument()
    );
    expect(screen.getByLabelText(/Şifre Tekrar/i)).toBeInTheDocument();
  });

  it("6) Geçersiz code hatası kullanıcıya gösterilir", async () => {
    authMock.exchangeCodeForSession.mockResolvedValue({
      error: { message: "invalid" },
    });
    renderWithRouter(["/reset-password?code=bad"]);
    await waitFor(() =>
      expect(
        screen.getByText(/geçersiz ya da süresi dolmuş/i)
      ).toBeInTheDocument()
    );
    expect(screen.queryByLabelText(/Yeni Şifre/i)).not.toBeInTheDocument();
  });

  it("7) Şifreler eşleşmezse updateUser çağrılmaz ve hata gösterilir", async () => {
    authMock.exchangeCodeForSession.mockResolvedValue({ error: null });
    renderWithRouter(["/reset-password?code=ok"]);
    await waitFor(() => screen.getByLabelText(/Yeni Şifre/i));

    await userEvent.type(screen.getByLabelText(/Yeni Şifre/i), "abcdef");
    await userEvent.type(screen.getByLabelText(/Şifre Tekrar/i), "ghijkl");
    fireEvent.click(
      screen.getByRole("button", { name: /Şifreyi Güncelle/i })
    );

    await waitFor(() =>
      expect(toastMock.error).toHaveBeenCalledWith("Şifreler eşleşmiyor")
    );
    expect(authMock.updateUser).not.toHaveBeenCalled();
  });

  it("8) Geçerli şifreyle updateUser çağrılır, signOut edilir ve /auth'a döner", async () => {
    authMock.exchangeCodeForSession.mockResolvedValue({ error: null });
    authMock.updateUser.mockResolvedValue({ error: null });
    renderWithRouter(["/reset-password?code=ok"]);
    await waitFor(() => screen.getByLabelText(/Yeni Şifre/i));

    await userEvent.type(screen.getByLabelText(/Yeni Şifre/i), "yeni-sifre-1");
    await userEvent.type(screen.getByLabelText(/Şifre Tekrar/i), "yeni-sifre-1");
    fireEvent.click(
      screen.getByRole("button", { name: /Şifreyi Güncelle/i })
    );

    await waitFor(() => {
      expect(authMock.updateUser).toHaveBeenCalledWith({
        password: "yeni-sifre-1",
      });
      expect(authMock.signOut).toHaveBeenCalled();
      expect(toastMock.success).toHaveBeenCalledWith("Şifreniz güncellendi");
    });
  });

  it("9) URL'de error_description varsa kullanıcıya gösterilir", async () => {
    renderWithRouter([
      "/reset-password?error_description=Link+expired",
    ]);
    await waitFor(() =>
      expect(screen.getByText(/Link expired/i)).toBeInTheDocument()
    );
    expect(authMock.exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("10) Code yoksa ama aktif session varsa form yine de gösterilir", async () => {
    authMock.getSession.mockResolvedValue({
      data: { session: { user: { id: "u1" } } },
    });
    renderWithRouter(["/reset-password"]);
    await waitFor(() =>
      expect(screen.getByLabelText(/Yeni Şifre/i)).toBeInTheDocument()
    );
    expect(authMock.exchangeCodeForSession).not.toHaveBeenCalled();
  });
});

const MESSAGES: [RegExp, string][] = [
  [/invalid login credentials/i, "E-posta ya da şifre hatalı"],
  [/email not confirmed/i, "Önce e-postana gelen doğrulama bağlantısına tıkla"],
  [/already registered/i, "Bu e-posta ile bir hesap zaten var"],
  [/password should be at least/i, "Şifre en az 6 karakter olmalı"],
  [/different from the old password/i, "Yeni şifre eskisinden farklı olmalı"],
  [/rate limit|security purposes/i, "Çok sık denendi, biraz bekleyip tekrar dene"],
  [/failed to fetch|network/i, "Bağlantı kurulamadı, internetini kontrol et"],
];

export const errorMessage = (error: unknown) => {
  const text = error instanceof Error ? error.message : String((error as { message?: string })?.message ?? "");
  return MESSAGES.find(([pattern]) => pattern.test(text))?.[1] ?? (text || "Bir hata oluştu");
};

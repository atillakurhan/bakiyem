# Bakiyem

Küçük esnaf için alacak, verecek ve tahsilat defteri. Veresiye defterinde tutulan hesabı telefona ve bilgisayara taşıyor: kim ne kadar borçlu, hangi ödemenin günü geçti, bu hafta kimden tahsilat var, tek ekranda.

**Dene:** [bakiyem.lovable.app](https://bakiyem.lovable.app)

![Bakiyem ekranları](docs/kapak.jpg)

## Neden yaptım?

Küçük esnafta hesap çoğu zaman defterde ya da akılda duruyor. Muhasebe programları ise iki satır alacak yazmak için fazla karışık. Bakiyem yalnızca ihtiyaç duyulan kısmı yapıyor.

## Neler var?

- **Cariler:** Müşteri ve tedarikçi kartları, her birinin güncel bakiyesi.
- **Alacak ve verecek:** Vade, fatura numarası ve ürün kalemleriyle işlem ekleme.
- **Tahsilat:** Parça parça ödeme alma. Toplu ödeme girilirse tutar, vadesi en eski işlemden başlayarak dağıtılıyor.
- **Vade takibi:** Günü geçen işlemler listede işaretleniyor.
- **Rapor:** Filtrelenen listeyi Excel'de açılacak şekilde indirme.
- **Yazı boyutu:** Gözlüğünü bulamayan ustalar için büyütme düğmesi.

| Hesap özeti | Cari detayı | Toplu tahsilat |
| --- | --- | --- |
| ![Özet](docs/ozet.webp) | ![Cari](docs/cari.webp) | ![Toplu tahsilat](docs/toplu.webp) |

Görsellerdeki isimler ve tutarlar örnektir.

## Teknik taraf

React, TypeScript, Vite ve Tailwind. Hesap ve kayıtlar Supabase üzerinde; satır düzeyi güvenlik kuralları sayesinde herkes yalnızca kendi kayıtlarını görüyor. `.env` dosyasındaki anahtar tarayıcıya zaten açık olan genel anahtardır, gizli anahtar depoda yok.

Bakiye, durum ve dağıtım hesapları [`src/lib/ledger.ts`](src/lib/ledger.ts) dosyasında, testleriyle birlikte duruyor.

## Çalıştırma

```bash
npm install
npm run dev     # http://localhost:8080
npm test
```

Kendi veritabanınla kullanmak için bir Supabase projesi açıp `supabase/migrations` altındaki dosyaları çalıştır, `.env` içindeki adres ve anahtarı değiştir.

Geliştiren: [Atilla Kurhan](https://atillakurhan.com)

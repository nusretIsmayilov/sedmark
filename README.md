# Sedmark

Sədərəkdəki mağazalar üçün onlayn bazar. Next.js (App Router) + Supabase.

## Lokal işə salmaq

1. Node.js 20.9 və ya daha yeni
2. `npm install`
3. `cp .env.example .env.local` və açarları doldur: Supabase → Project Settings → API Keys (Publishable key və Secret key)
4. `npm run dev`, sonra http://localhost:3000

`SUPABASE_SECRET_KEY` RLS-dən yan keçir. Onu heç vaxt git-ə, brauzer koduna və ya çata yazma.

## Supabase ayarları

- Sxem: `supabase/migrations/001_sedmark_schema.sql` (Sedmark layihəsində artıq işlədilib, ikinci dəfə işlətmə). Sonrakı dəyişikliklər `002_…` və s. fayllardadır, sıra ilə işlədilir.
- Authentication → URL Configuration → Redirect URLs: `http://localhost:3000/**` və saytın öz ünvanı.
- İlk admin: saytda qeydiyyatdan keç, sonra SQL Editor-da:
  ```sql
  update public.profiles set role = 'admin'
  where id = (select id from auth.users where email = 'EMAIL');
  ```

## Səhifələr

| Yol | Kim üçün |
| --- | --- |
| `/`, `/product/[id]`, `/cart` | Müştəri, qeydiyyat lazım deyil |
| `/shop` | Satıcı: mağaza açmaq, məhsul yükləmək, malı təsdiqləmək |
| `/shop/stats` | Mağaza statistikası |
| `/shop/orders` | Mağazanın sifarişləri: təsdiq və ya səbəblə ləğv |
| `/orders` | Müştəri: sifarişlər, izləmə, ləğv |
| `/profile` | Hamı: məlumatlar, mağaza loqosu, çıxış |
| `/courier`, `/courier/stats` | Kuryer: götürmək, təhvil vermək, ödəniş, geri qaytarma |
| `/admin` | Admin: sifarişlər və kuryer təyini; `/admin/stores`, `/admin/couriers`, `/admin/stats` |

## İstifadəçi tipləri

`src/lib/auth.ts` içində `requireKind`: müştəri, satıcı, kuryer və admin yalnız öz səhifələrini açır.
Nömrə ilə qeydiyyat SMS-sizdir: nömrə `994…@phone.sedmark.invalid` texniki emailinə çevrilir (`src/lib/phone.ts`).
Email təsdiq linki standart şablonla `/auth/welcome` səhifəsinə gəlir və istənilən brauzerdə profili açır.
Öz SMTP-n olanda (domen lazımdır) Supabase → Authentication → Emails → Confirm sign up şablonunda bu link daha yaxşıdır:
`{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`

## Kodda vacib qaydalar

- Giriş hüququ bazadadır (RLS). `src/lib/supabase/server.ts` istifadəçinin adından işləyir.
- `src/lib/supabase/admin.ts` RLS-dən yan keçir: yalnız `cart/actions.ts` və `track` istifadə edir.
- Qiymət və stok sifariş anında bazada, `place_order` funksiyasında yoxlanır.

## Hələ yoxdur

Parol bərpası, telefon bağlı olanda gələn push bildirişlər.

## Sifarişin yolu

1. **Mağaza** malın olduğunu təsdiqləyir (`confirm_item`).
2. **Admin** kuryer təyin edir (`assign_courier`).
3. **Kuryer** malı mağazadan götürür (`pickup_items`), müştəriyə verir və qaytarılan malları işarələyir (`complete_delivery`), pulu alır (`collect_payment`).
4. **Admin** kuryerdən nağd pulu (`settle_courier`) alır, mağaza ilə hesablaşır (`create_payout`).

## Səhifələr necə qurulur

- `src/app/(site)`: kataloq. Statik (SSG/ISR), cookie oxumaq olmaz. Yalnız `publicDb()` istifadə et. `/axtar` istisnadır (SSR, noindex).
- `src/app/(app)`: səbət, sifarişlər, profil, mağaza, kuryer, admin. Hər istəkdə serverdə (SSR), noindex.
- Mal, dəst, mağaza və ya stok dəyişdirən server action sonda `refreshCatalog()` çağırmalıdır. Bazada əl ilə dəyişiklik 5 dəqiqəyə görünür.
- Əsas ünvan `https://sedmark.az`-dır. Linklər və sitemap onu Vercel-dən özü götürür (`VERCEL_PROJECT_PRODUCTION_URL`), istəsən `NEXT_PUBLIC_SITE_URL` yaz.

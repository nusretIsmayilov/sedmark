// Test mağazaları: seed.sql və images.json yaradır. İşlətmək: node test-data/gen.mjs
import { writeFileSync } from "node:fs";
import { svg } from "./art.mjs";
const HEX = { Ağ: "#f4f2ec", Qara: "#262626", Boz: "#9a9da1", Göy: "#2f5d9b", "Tünd göy": "#1f2f4d", Mavi: "#7db4dc", Qırmızı: "#c0392b", Yaşıl: "#3f7d58", Sarı: "#f0c02e", Bej: "#d8c3a0", Qəhvəyi: "#7a5236", Çəhrayı: "#e89bb0", Bənövşəyi: "#7d5ba6", Narıncı: "#e07b39", Bordo: "#7b2436", Qızılı: "#c9a544", Gümüşü: "#bfc4c9" };
const L = ["S", "M", "L", "XL", "XXL"], W = ["30", "31", "32", "33", "34", "36"], SM = ["40", "41", "42", "43", "44", "45"], SW = ["36", "37", "38", "39", "40"], K = ["2 yaş", "3 yaş", "4 yaş", "6 yaş", "8 yaş"], B = ["0-3 ay", "3-6 ay", "6-12 ay"], N = null;
// [ad, üst kateqoriya, alt kateqoriya, şəkil, qiymət, köhnə qiymət, rənglər, ölçülər, qeyd]
// qeyd: out = stok yoxdur, low = hərəsindən 1 dənə, draft, archived
const S = [
  ["Test Kişi Dünyası", "A blok, 12", 15, "approved", "Kişi geyimi", [
    ["Klassik köynək", "Köynək", "shirt", 32, N, ["Ağ", "Mavi", "Qara"], L], ["Pambıq futbolka", "Futbolka", "tee", 14, 18, ["Qara", "Ağ", "Yaşıl", "Bordo"], L],
    ["Polo yaxalı köynək", "Polo", "polo", 24, N, ["Tünd göy", "Qırmızı"], L], ["Yun sviter", "Sviter", "sweater", 45, 60, ["Boz", "Bordo"], L],
    ["Qış gödəkçəsi", "Gödəkçə", "jacket", 120, 150, ["Qara", "Tünd göy"], L, "low"], ["Klassik şalvar", "Şalvar", "pants", 38, N, ["Qara", "Boz"], W],
    ["Düz biçimli cins", "Cins", "pants", 42, N, ["Göy", "Qara"], W], ["İki düyməli kostyum", "Kostyum", "suit", 180, 220, ["Tünd göy", "Boz"], L],
    ["Kapüşonlu idman köynəyi", "İdman geyimi", "hoodie", 48, N, ["Boz", "Qara"], L, "out"], ["Uzun palto", "Palto", "jacket", 160, N, ["Qəhvəyi"], L, "draft"]]],
  ["Test Xanım Butik", "B blok, 7", 15, "approved", "Qadın geyimi", [
    ["Yay donu", "Don", "dress", 48, 65, ["Qırmızı", "Mavi", "Çəhrayı"], L], ["Axşam donu", "Don", "dress", 110, N, ["Qara", "Bordo"], L, "low"],
    ["İpək bluz", "Bluz və köynək", "shirt", 36, N, ["Ağ", "Çəhrayı"], L], ["Zolaqlı futbolka", "Futbolka", "stripe", 16, N, ["Göy", "Qırmızı"], L],
    ["Toxunma sviter", "Sviter", "sweater", 44, N, ["Bej", "Bənövşəyi"], L], ["Plisse yubka", "Yubka", "skirt", 34, 42, ["Yaşıl", "Qara"], L],
    ["Yüksək belli cins", "Cins", "pants", 46, N, ["Mavi", "Göy"], L], ["Qısa gödəkçə", "Gödəkçə və palto", "jacket", 95, N, ["Bej", "Qara"], L],
    ["İdman dəsti", "İdman geyimi", "hoodie", 55, N, ["Bənövşəyi"], L, "out"], ["Yumşaq şal", "Hicab və şal", "scarf", 18, N, ["Bej", "Bordo", "Boz"], N]]],
  ["Test Balaca Geyim", "C blok, 21", 12, "approved", "Uşaq geyimi", [
    ["Oğlan üçün futbolka", "Oğlan geyimi", "stripe", 10, N, ["Mavi", "Yaşıl"], K], ["Oğlan üçün şort", "Oğlan geyimi", "shorts", 12, N, ["Göy", "Boz"], K],
    ["Qız üçün don", "Qız geyimi", "dress", 26, 34, ["Çəhrayı", "Sarı"], K], ["Qız üçün yubka", "Qız geyimi", "skirt", 15, N, ["Qırmızı"], K],
    ["Körpə bodisi", "Körpə geyimi", "body", 8, N, ["Sarı", "Mavi", "Çəhrayı"], B], ["Məktəbli köynəyi", "Məktəbli geyimi", "shirt", 17, N, ["Ağ", "Mavi"], K],
    ["Məktəbli şalvarı", "Məktəbli geyimi", "pants", 20, N, ["Tünd göy"], K, "low"], ["Uşaq gödəkçəsi", "Uşaq üst geyimi", "jacket", 58, 75, ["Narıncı", "Göy"], K]]],
  ["Test Ayaqqabı Evi", "D blok, 3", 15, "approved", "Ayaqqabı", [
    ["Kişi üçün klassik ayaqqabı", "Kişi ayaqqabısı", "shoe", 75, N, ["Qara", "Qəhvəyi"], SM], ["Kişi üçün qış çəkməsi", "Kişi ayaqqabısı", "boot", 98, 120, ["Qəhvəyi"], SM],
    ["Hündürdaban ayaqqabı", "Qadın ayaqqabısı", "heel", 62, N, ["Qırmızı", "Qara", "Bej"], SW], ["Qadın çəkməsi", "Qadın ayaqqabısı", "boot", 88, N, ["Qara"], SW, "low"],
    ["Uşaq krossovkası", "Uşaq ayaqqabısı", "sneaker", 35, N, ["Mavi", "Çəhrayı"], ["26", "28", "30", "32"]], ["Qaçış krossovkası", "İdman ayaqqabısı", "sneaker", 70, 90, ["Boz", "Yaşıl", "Narıncı"], ["38", "39", "40", "41", "42", "43"]],
    ["Gündəlik krossovka", "İdman ayaqqabısı", "sneaker", 55, N, ["Qara", "Qırmızı"], ["38", "39", "40", "41", "42", "43"]], ["Ev başmağı", "Ev ayaqqabısı", "slipper", 9, N, ["Boz", "Çəhrayı"], ["36", "38", "40", "42"], "out"]]],
  ["Test Çanta və Aksesuar", "A blok, 45", 18, "approved", "Çanta və aksesuar", [
    ["Dəri qadın çantası", "Çanta", "bag", 65, 80, ["Qəhvəyi", "Qara", "Qırmızı"], N], ["Şəhər bel çantası", "Çanta", "backpack", 48, N, ["Boz", "Tünd göy"], N],
    ["Kabin çamadanı", "Çamadan", "suitcase", 95, N, ["Yaşıl", "Bordo"], N], ["Kişi pulqabısı", "Pulqabı", "wallet", 22, N, ["Qəhvəyi", "Qara"], N],
    ["Dəri kəmər", "Kəmər", "belt", 19, N, ["Qara", "Qəhvəyi"], N], ["Yay papağı", "Papaq və şərf", "cap", 12, N, ["Göy", "Qırmızı"], N],
    ["Qol saatı", "Saat", "watch", 85, 110, ["Qəhvəyi", "Qara"], N, "low"], ["Daşlı boyunbağı", "Bijuteriya", "ring", 27, N, ["Qızılı", "Gümüşü"], N],
    ["Günəş eynəyi", "Eynək", "glasses", 20, N, ["Qara"], N], ["Pambıq corab, 2 cüt", "Corab", "socks", 5, N, ["Boz", "Göy"], N]]],
  ["Test Ev Tekstili", "E blok, 9", 12, "approved", "Ev tekstili", [
    ["Yataq dəsti", "Yataq dəsti", "bed", 78, 95, ["Mavi", "Bej"], ["Təkadamlıq", "İkiadamlıq", "Ailəvi"]], ["Yastıq 50x70", "Yorğan və yastıq", "pillow", 16, N, ["Ağ"], N],
    ["Hamam dəsmalı, 3 ədəd", "Dəsmal", "towel", 24, N, ["Yaşıl", "Çəhrayı"], N], ["Qalın pərdə", "Pərdə", "curtain", 56, N, ["Bordo", "Boz"], ["200x250", "300x250"]],
    ["Naxışlı xalça", "Xalça", "rug", 140, 175, ["Qırmızı"], ["120x180", "160x230", "200x300"], "low"], ["Dekorativ yastıq", "Yorğan və yastıq", "pillow", 11, N, ["Sarı", "Göy", "Bənövşəyi"], N]]],
  ["Test Mətbəx", "E blok, 30", 15, "approved", "Mətbəx və qab-qacaq", [
    ["Yapışmayan tava 26 sm", "Qazan və tava", "pan", 28, 35, ["Qara", "Qırmızı"], N], ["Qapaqlı qazan 5 litr", "Qazan və tava", "pot", 46, N, ["Boz", "Bordo"], N],
    ["Nahar boşqabı, 6 ədəd", "Boşqab və servis", "plate", 33, N, ["Ağ", "Mavi"], N], ["Kofe fincanı", "Stəkan və fincan", "cup", 7, N, ["Sarı", "Yaşıl", "Ağ"], N],
    ["Bıçaq dəsti, 3 ədəd", "Bıçaq və mətbəx ləvazimatı", "knife", 25, N, ["Qara"], N], ["Saxlama qabı, 2 ədəd", "Saxlama qabları", "jar", 14, N, ["Mavi"], N, "out"]]],
  ["Test Elektronika", "F blok, 2", 10, "approved", "Elektronika", [
    ["Telefon üçün silikon qab", "Telefon aksesuarları", "phone", 9, N, ["Qara", "Mavi", "Çəhrayı"], N], ["Simsiz qulaqcıq", "Qulaqlıq və səs", "earbuds", 45, 59, ["Ağ", "Qara"], N],
    ["Böyük qulaqlıq", "Qulaqlıq və səs", "headphones", 68, N, ["Qara", "Qırmızı"], N], ["Bluetooth kolonka", "Qulaqlıq və səs", "speaker", 72, N, ["Göy"], N, "low"],
    ["Simsiz siçan", "Kompüter aksesuarları", "mouse", 18, N, ["Boz", "Qara"], N], ["USB-C kabel", "Batareya və kabel", "cable", 6.5, N, ["Ağ", "Qara"], ["1 metr", "2 metr"]],
    ["Powerbank 10000 mAh", "Batareya və kabel", "powerbank", 34, 42, ["Qara"], N]]],
  ["Test Ev və Texnika", "F blok, 18", 10, "approved", "Məişət texnikası", [
    ["Elektrik çaydanı", "Mətbəx texnikası", "kettle", 39, N, ["Qırmızı", "Boz"], N], ["Blender", "Mətbəx texnikası", "blender", 64, 79, ["Ağ"], N],
    ["Buxarlı ütü", "Ütü və geyim baxımı", "iron", 58, N, ["Bənövşəyi"], N], ["Ayaqlı ventilyator", "İqlim texnikası", "fan", 69, N, ["Mavi"], N, "archived"],
    ["Saç qurutma maşını", "Şəxsi baxım texnikası", "hairdryer", 44, N, ["Çəhrayı", "Qara"], N], ["Stolüstü lampa", "İşıqlandırma", "lamp", 31, N, ["Sarı", "Ağ"], N, "", "Ev və mebel"],
    ["Dekorativ vaza", "Dekor", "vase", 23, N, ["Mavi", "Bordo"], N, "", "Ev və mebel"], ["Mətbəx stulu", "Mebel", "chair", 52, N, ["Yaşıl", "Boz"], N, "", "Ev və mebel"]]],
  ["Test Gözəllik", "B blok, 33", 20, "approved", "Kosmetika və gigiyena", [
    ["Dodaq boyası", "Makiyaj", "lipstick", 11, N, ["Qırmızı", "Çəhrayı", "Bordo"], N], ["Nəmləndirici üz kremi", "Dəri baxımı", "cream", 17, 21, ["Mavi"], N],
    ["Şampun 400 ml", "Saç baxımı", "bottle", 9.9, N, ["Yaşıl"], N], ["Qadın ətri 50 ml", "Ətir", "perfume", 54, N, ["Çəhrayı"], N, "low"],
    ["Kişi ətri 100 ml", "Ətir", "perfume", 72, 90, ["Tünd göy"], N], ["Duş geli", "Şəxsi gigiyena", "bottle", 7, N, ["Narıncı", "Mavi"], N]]],
  ["Test Oyuncaq və Məktəb", "C blok, 40", 15, "pending", "Uşaq və oyuncaq", [
    ["Yumşaq ayı", "Oyuncaq", "teddy", 29, N, ["Qəhvəyi", "Çəhrayı"], N], ["Oyuncaq maşın", "Oyuncaq", "car", 13, N, ["Qırmızı", "Sarı"], N],
    ["Konstruktor 60 hissə", "Oyuncaq", "blocks", 24, 30, ["Göy"], N], ["Məktəb çantası", "Məktəb çantası", "backpack", 37, N, ["Bənövşəyi", "Göy"], N, "", "Məktəb və ofis"],
    ["Dəftər, 96 vərəq", "Dəftər və kağız", "notebook", 3.5, N, ["Yaşıl", "Narıncı"], N, "", "Məktəb və ofis"], ["Rəngli karandaş", "Yazı ləvazimatı", "pens", 6, N, ["Göy"], N, "", "Məktəb və ofis"]]],
  ["Test Alət və Təmir", "G blok, 5", 15, "suspended", "Tikinti və təmir", [
    ["Akkumulyatorlu drel", "Alətlər", "drill", 115, 140, ["Narıncı"], N], ["Alət dəsti", "Alətlər", "tools", 49, N, ["Qırmızı"], N],
    ["LED lampa 12 vat", "Elektrik malları", "bulb", 4, N, ["Sarı"], N], ["Divar boyası 5 kq", "Boya və material", "paint", 26, N, ["Yaşıl", "Mavi"], N]]],
];
const SETS = [[1, "Ofis kombini", 99, [1, 6, 4]], [1, "Gündəlik kombin", 50, [2, 7]], [2, "Yaz kombini", 62, [3, 6]], [5, "Səyahət dəsti", 128, [2, 3]], [6, "Yataq otağı dəsti", 98, [1, 2, 6]], [7, "Səhər yeməyi dəsti", 36, [3, 4]], [8, "Telefon dəsti", 44, [1, 7, 6]], [10, "Baxım dəsti", 24, [2, 3]]];
const h = (n) => n.toString(16).padStart(2, "0"), q = (s) => `'${String(s).replace(/'/g, "''")}'`, uid = (a, b, c = 0) => `7e57${h(a)}${h(b)}-5ed0-4a11-8c01-${c.toString(16).padStart(12, "0")}`;
const users = [], stores = [], prods = [], vars = [], imgs = [], files = {}, sets = [], setItems = [];
let seed = 7; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
S.forEach(([name, spot, com, status, parent, list], si) => {
  const s = si + 1, sid = uid(s, 0), login = `9945000000${String(s).padStart(2, "0")}`;
  users.push(`(${q(sid)}, ${q(login)}, ${q(`Test Satıcı ${s}`)})`);
  stores.push(`(${q(sid)}, ${q(sid)}, ${q(name)}, ${q(spot)}, ${q("+" + login)}, ${com}, ${q(status)})`);
  list.forEach(([pn, cat, art, price, old, colors, sizes, flag, par], pi) => {
    const p = pi + 1, pid = uid(s, p), st = flag === "draft" || flag === "archived" ? flag : "active";
    prods.push(`(${q(pid)}, ${q(sid)}, ${q(par ?? parent)}, ${q(cat)}, ${q(pn + " (test)")}, ${q(`Bu, saytı yoxlamaq üçün sınaq malıdır, real satışda deyil.`)}, ${price}, ${old ?? "null"}, ${q(st)}, ${(si * 7 + pi * 13) % 97})`);
    const plain = !sizes && colors.length === 1;
    colors.forEach((c, ci) => {
      if (!HEX[c]) throw c;
      const path = `${sid}/${uid(s, p, ci + 1)}-t.jpg`, col = plain ? "Standart" : c;
      files[path] = svg(art, HEX[c]);
      imgs.push(`(${q(pid)}, ${q(path)}, ${plain ? "null" : q(col)}, ${ci})`);
      (sizes ?? ["Standart"]).forEach((z) => vars.push(`(${q(pid)}, ${q(col)}, ${q(plain ? "#888888" : HEX[c])}, ${q(z)}, ${flag === "out" ? 0 : flag === "low" ? 1 : rnd(9) === 0 ? 0 : 3 + rnd(18)})`));
    });
  });
});
SETS.forEach(([s, name, price, ps], i) => {
  const total = ps.reduce((a, p) => a + S[s - 1][5][p - 1][3], 0);
  if (price >= total) throw new Error(`${name}: ${price} >= ${total}`);
  const id = uid(s, 0xf0 + i); sets.push(`(${q(id)}, ${q(uid(s, 0))}, ${q(name + " (test)")}, 'Sınaq dəstidir.', ${price}, 'active')`);
  ps.forEach((p, o) => setItems.push(`(${q(id)}, ${q(uid(s, p))}, ${o + 1})`));
});
const J = (a) => a.join(",\n  ");
writeFileSync(new URL("seed.sql", import.meta.url), `-- Sedmark test mağazaları (gen.mjs yaradır). Bütün id-lər 7e57 ilə başlayır.
-- Hesabların parolu burada yoxdur: hər hesaba təsadüfi parol yazılır, sahibi onu sonra özü dəyişir.
begin;
do $$ begin
  if exists (select 1 from public.stores where id::text like '7e57%') or exists (select 1 from auth.users where email like '9945000000__@phone.sedmark.invalid') then raise exception 'Test mağazaları artıq var'; end if;
end $$;
create temp table t_u(id uuid, login text, full_name text) on commit drop;
insert into t_u values
  ${J(users)};
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', login || '@phone.sedmark.invalid',
  extensions.crypt(gen_random_uuid()::text || gen_random_uuid()::text, extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}',
  jsonb_build_object('full_name', full_name, 'phone', '+' || login, 'account_type', 'seller', 'email_verified', true), now(), now(), '', '', '', '' from t_u;
insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select id::text, id, jsonb_build_object('sub', id::text, 'email', login || '@phone.sedmark.invalid', 'email_verified', true, 'phone_verified', false), 'email', now(), now(), now() from t_u;
insert into public.stores (id, owner_id, name, spot, phone, commission_pct, status) values
  ${J(stores)};
-- Adminə 12 "Yeni mağaza" bildirişi yox, yalnız təsdiq gözləyən mağazanınkı qalsın
delete from public.notifications where created_at = now() and title like 'Yeni mağaza: Test %' and title <> 'Yeni mağaza: Test Oyuncaq və Məktəb';
create temp table t_p(id uuid, store_id uuid, parent text, cat text, name text, description text, price numeric, old_price numeric, status public.product_status, mins int) on commit drop;
insert into t_p values
  ${J(prods)};
do $$ declare m text; begin
  select string_agg(distinct t.parent || ' > ' || t.cat, ', ') into m from t_p t where not exists (select 1 from public.categories c join public.categories r on r.id = c.parent_id where c.name = t.cat and r.name = t.parent);
  if m is not null then raise exception 'Kateqoriya yoxdur: %', m; end if;
end $$;
insert into public.products (id, store_id, category_id, name, description, price, old_price, status, created_at)
select t.id, t.store_id, c.id, t.name, t.description, t.price, t.old_price, t.status, now() - make_interval(mins => t.mins)
from t_p t join public.categories r on r.name = t.parent and r.parent_id is null join public.categories c on c.parent_id = r.id and c.name = t.cat;
insert into public.product_variants (product_id, color, color_hex, size, stock) values
  ${J(vars)};
insert into public.product_images (product_id, path, color, sort) values
  ${J(imgs)};
insert into public.bundles (id, store_id, name, description, price, status) values
  ${J(sets)};
insert into public.bundle_items (bundle_id, product_id, sort) values
  ${J(setItems)};
commit;
select (select count(*) from public.stores where id::text like '7e57%') as magaza, (select count(*) from public.products where id::text like '7e57%') as mal,
  (select count(*) from public.product_variants where product_id::text like '7e57%') as variant, (select count(*) from public.product_images where product_id::text like '7e57%') as sekil,
  (select count(*) from public.bundles where id::text like '7e57%') as dest;
`);
writeFileSync(new URL("images.json", import.meta.url), JSON.stringify(files));
console.log({ stores: S.length, products: prods.length, variants: vars.length, images: imgs.length, sets: sets.length });

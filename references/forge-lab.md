# Forge Lab · Combat, material, dan render WAV

Pakai **satu hasil gameplay = satu keputusan bunyi**. Pilih fungsi dulu, lalu palet. Contoh ini tidak membutuhkan editor game, jaringan, pustaka sampel, atau plugin DSP. Semua perintah dijalankan dari folder skill dengan Node.js; gunakan folder output **baru** di lokasi yang bisa ditulis.

## Dengar dulu

| File di [assets/golden/preview](../assets/golden/preview/) | Apa yang diuji |
|---|---|
| [showcase.wav](../assets/golden/preview/showcase.wav) | 19 cue, varian pertama. Duel mulai 0 s, UI 8,41 s, gerak 11,84 s, angin 15,12 s. Urutan dan titik masuk persis ada di [showcase.json](../assets/golden/preview/showcase.json). |
| [ab-normal-crit.wav](../assets/golden/preview/ab-normal-crit.wav) | A = benturan tunggal. B = retak kedua. B bukan A yang dinaikkan volumenya. |
| [materials-abc.wav](../assets/golden/preview/materials-abc.wav) | Fungsi hit yang sama: kontak organik, pecahan es, lalu pulsa elektronik. |
| [blind-10.wav](../assets/golden/preview/blind-10.wav) | Sepuluh percobaan mono. Setiap 1,5 detik catat **hit / crit / block / miss**, tanpa melihat kunci. |

A/B, A/B/C dan uji buta memakai energi tertimbang yang disamakan per slot (low cut satu kutub 95 Hz, sedikit penguatan frekuensi tinggi dengan titik belah 1.750 Hz). Ini pendekatan untuk mengurangi bias volume, **bukan** LUFS atau jaminan sama keras menurut telinga. Showcase memakai satu pengali bersama supaya hierarki gain asli tetap terdengar. Semua preview untuk evaluasi, bukan sumber trigger gameplay.

**Protokol manusia:** dengar di mono dengan volume nyaman, tanpa layar atau label. Catat pilihan, keyakinan dan pasangan yang rancu. Baru buka `blind-10.key.json` di folder preview. Target awal **≥ 8/10 dan tidak ada miss yang dibaca sebagai hit**. Jika gagal, revisi bentuk serangan atau material yang rancu sebelum mengubah gain. Ulang dengan seed baru dan pendengar yang belum tahu urutan. Catat speaker, tingkat kebisingan, dan hasil asli; status awal NOT_RUN. Perbandingan file atau deteksi onset tidak menggantikan uji ini.

## v1.3 · Combat Impact Lab

Resep dalam milidetik; durasi adalah panjang file pada setelan awal, bukan panjang lock animasi. Perubahan kecil per varian disengaja. Detail parameter ada di [forge-sfx.mjs](../scripts/forge-sfx.mjs).

| Cue | Penanda awal → isi → sisa | Durasi |
|---|---|---:|
| hit | Retak kering → resonansi turun cepat 261→85 Hz dengan aksen menengah → serat lepas | 275 ms |
| heavy_hit | Retak lebih redup → resonansi lebih lebar, lapisan jatuh kedua mulai sekitar 18 ms → kerikil | 475 ms |
| crit | Satu kontak → retak kedua sekitar 42–57 ms sebelum variasi waktu → serpihan pendek terang | 360 ms |
| block | Henti mendadak → mode pelat tak harmonis, ada energi di 399–1.841 Hz → dering diredam | 385 ms |
| parry | Sentakan → mode pelat bergeser naik → udara tipis. Alternatif block, bukan bunyi tambahan | 510 ms |
| miss | Hanya hembusan di sumber. Aliran udara mulai tipis lalu membesar dan menghilang; **tidak** memanggil lapisan kontak | 330 ms |
| ko | Benturan jatuh → nada turun lebih lama → serpihan mengendap. Menggantikan hit/crit jika satu outcome | 880 ms |

Untuk duel, marker gerak yang sebenarnya dapat memicu `whoosh` 240 ms. Nama `Swing` dalam contoh **usulan**, bukan bukti. Ketika hasil terkonfirmasi, pilih satu dari tabel. Jika sapuan sebelumnya masih terdengar, redupkan atau abaikan hembusan miss kedua. Jangan menumpuk hit, heavy_hit dan hit_ice untuk satu kontak. Gunakan event unik per kontak dan per target; hentikan gesture saat dibatalkan. Hanya putar lapisan kontak di target valid.

**Diagnosis cepat:** hit dan block tertukar → kurangi isi frekuensi rendah pada block, pertahankan resonansi pelat. Crit seperti dua serangan → rapatkan retak kedua, jangan buat trigger damage baru. Hit berat hilang di ponsel → pertahankan tekstur 400–970 Hz saat bass dibuang. Miss seperti impact → cek ada tidaknya event target ganda sebelum memotong treble.

## v1.5 · Material dan terjemahan gaya

- **Organik → elemental → elektronik.** Pertahankan kontak awal dan panjang 275 ms pada `hit`, `hit_ice`, `hit_pulse`. Ubah informasi sesudah kontak: suara serat, nada tak harmonis yang pecah, atau nada jatuh dengan modulasi. Bentuk hero tetap satu benturan; bukan pemberitahuan sukses atau peningkatan rarity.
- **Batu / tanah dan logam / mekanis.** Buat massa lewat dua skala peluruhan dan butiran acak. Untuk respons defensif, ganti butiran dengan mode pelat berumur pendek. Jangan menjadikan semua permukaan variasi pitch dari satu klik.
- **Puzzle santai.** `ui_focus` satu ketuk halus saat fokus benar-benar berubah. `ui_confirm` dua nada naik, `ui_error` dua nada turun. `ui_reward` tiga nada dan embusan pendek, sekali per hadiah sah. Jika aksi menerima hadiah sekaligus konfirmasi, pilih reward saja. Uji lima kali navigasi cepat; jika mengganggu, beri jeda antar fokus atau potong ekor sebelum menaikkan volume lain.
- **Eksplorasi.** Pilih `step_gravel`, `step_grass` atau `step_wood` dari permukaan ketika kaki menyentuh tanah. Tiga varian per permukaan, hindari urutan berulang. `landing` mengganti langkah saat mendarat; jangan bunyikan langkah di udara. `ambience_forest` adalah bed angin dan kanopi sintetis 6 detik, bukan rekaman alam. Gunakan loop tanpa padding, periksa beberapa putaran; sisipkan bunyi jarang melalui event terpisah, bukan ciri mencolok yang berulang tiap enam detik.

**Asal audio:** semua lapisan di [cues.json](../assets/golden/cues.json) dibuat dari osilator, noise hasil seed, atau kombinasi keduanya. `variants[].layers[].rights` menunjuk ke `rights.synth`; `variants[].rights` mencatat asal setiap master. Tidak mengambil audio pihak ketiga. Untuk sampel baru di luar Forge, catat pencipta, tautan asal, lisensi, tanggal perolehan, kewajiban atribusi dan izin redistribusi per lapisan. Jangan membawa izin paket contoh ke sumber lain.

## v1.6 · Render dan revisi

```sh
node scripts/forge-sfx.mjs --out out/full --seed 1701 --variants 3
node scripts/check-cue-pack.mjs out/full/cues.json --rendered
node scripts/forge-sfx.mjs --out out/duel --cues hit,heavy_hit,crit,block,miss,ko --seed 71
node scripts/forge-sfx.mjs --out out/revisi --config assets/forge-tune.json --seed 1701 --variants 3
```

- `wav/` berisi master PCM 16-bit mono 48 kHz; `preview/` berisi reel dan indeks waktu jika semua cue yang dibutuhkan ada. `--no-preview` meniadakannya. Gunakan `--help` untuk daftar ID. Seed: bilangan bulat 0–4294967295, jumlah varian 1–12. Default: 1701 dan 3. Varian dipisah berdasarkan seed dasar, ID dan nomor, sehingga subset atau perubahan urutan tidak mengubah master lain.
- [Contoh konfigurasi](../assets/forge-tune.json) menebalkan hit, meringkas reward dan menghaluskan langkah rumput. Untuk A/B terkontrol ubah satu parameter dulu, misalnya `{"hit":{"tailDb":-6}}`. Semua ID konfigurasi harus ikut dirender. Hanya masukkan angka, bukan skrip. Folder tujuan yang sudah ada ditolak.
- `attackDb`, `bodyDb`, `tailDb` mengatur keseimbangan relatif sebelum saturasi dan penyesuaian puncak (−40…+10). `semitones` mengubah tinggi nada (−6…+6). `stretch` 0,6…1,5 mengubah durasi tanpa memindah marker game. `trimDb` −24…+2 mengubah level master akhir. Angin tidak menerima `stretch` atau `attackDb`. Jika durasi berubah, cek lagi onset, sisa bunyi dan jarak ke aksi berikutnya.
- Manifest menyimpan resep, seed per varian, onset lapisan pertama per jenis, jumlah suara sintesis dan SHA-256 master. Jumlah suara di dalam resep **bukan** jumlah voice yang dipakai engine setelah render. Satu WAV mono bisa diputar sebagai satu voice.
- Pengujian otomatis membandingkan dua render dalam runtime yang sama, perubahan seed, subset, patch, nol di ujung one-shot, level, korelasi varian, dan kontinuitas loop. Korelasi rendah bukan bukti manusia pasti dapat membedakan varian, dan puncak satu file tidak menjamin mix aman. Uji ulang pada kondisi ramai dan perangkat target.


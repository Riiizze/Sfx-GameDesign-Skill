# Hybrid Forge & Foley · v2.3

Gunakan Hybrid Forge kalau tekstur rekaman diperlukan tetapi bobot, timing, atau karakter harus konsisten. **Rekaman menyampaikan bahan; sintesis mengisi massa; ekor hanya memberi konteks.** Cue gameplay tetap satu. Stem untuk revisi, bukan tiga event runtime.

## Coba hasilnya

Dengarkan [A/B langkah](../assets/hybrid-foley/demo/A-B-Trail-Foley.wav): **A** kerikil mulai 0 detik; **B** papan mulai 1,2 detik. Bobot sol dan sisa kain sama, hanya tekstur permukaan berubah. Kedua potongan memakai gain tetap, bukan normalisasi persepsi. Cek juga cue *gear latch*: ia tetap sama di kedua versi karena penggantian hanya menargetkan satu layer pada satu cue. Semua WAV input contoh dibuat oleh [generator sumber](../assets/hybrid-foley/make-sources.mjs); tidak ada rekaman lapangan, sampel pihak ketiga, atau klaim uji dengar manusia.

Dari folder skill, arahkan output ke folder baru dengan parent yang sudah ada:

```sh
node scripts/hybrid-forge.mjs assets/hybrid-foley/recipe.json --out foley-gravel --seed 2301 --variants 3
node scripts/hybrid-forge.mjs assets/hybrid-foley/recipe.json --out foley-board --seed 2301 --variants 3 --replace trail_step.surface=board
node scripts/check-cue-pack.mjs foley-board/cues.json --rendered
node --test tests/hybrid-forge.test.mjs
```

## Dari foley asli ke resep

1. Catat jenis kontak, berat, jarak dan intensitas yang diperlukan. Rekam beberapa take dari posisi mikrofon tetap, tanpa AGC bila perangkat mendukung. Sisakan headroom (target awal sekitar −12 dBFS puncak saat rekam), hening sebelum dan sesudah aksi, serta rekaman room tone terpisah untuk mengidentifikasi noise. Siapkan area senyap; jangan rekam orang, suara atau musik latar tanpa izin. Jika take memang sensitif, jangan masukkan lokasi/nama privat ke manifest yang akan dibagikan.
2. Pisahkan bunyi sol dari permukaan: sol memberi bobot, permukaan memberi identitas. Bandingkan kerikil (butiran tak teratur), papan (mode bergetar singkat), kain (gesekan tanpa attack keras). Untuk prop seperti kait, prioritaskan klik yang menyatakan mekanisme tertutup; kain atau getaran hanya sisa. Simpan pemotongan dan EQ secara nondestruktif di resep.
3. Pilih `fromMs` sedikit sebelum kontak nyata di dalam rekaman, bukan sejak awal file. Hindari fade-in panjang pada kontak keras. Layer yang dibedakan motifnya lebih mudah dipertahankan daripada take sama dengan perubahan pitch besar. Cocokkan envelope pada telinga, lalu ukur onset. Cue contoh memakai `FootContact` sebagai **nama marker usulan**; gunakan marker yang benar di game. Jangan menambah kontak kedua ke animasi hanya karena rekaman berisi heel/toe. Untuk combat, pertahankan aturan outcome terkonfirmasi; jangan jadikan bunyi gesek sebagai bukti damage.
4. Dengan seed tetap, ganti satu layer lewat `--replace cue.layer=source_id`. Sumber pengganti harus menyediakan rentang crop yang sama; sesuaikan resep terpisah jika panjang/offset rekamannya tidak cocok. Stem lain, timing file, dan level master gain tetap. Uji penggantian dalam mono, speaker kecil, loop input cepat, dan dengan musik hidup. Bila frekuensi rendah hilang di HP, tambahkan penanda di midrange; jangan hanya naikkan volume.

## Kontrak resep dan keluaran

Mulai dari [recipe.json](../assets/hybrid-foley/recipe.json). `schemaVersion: 1` pada resep **bukan** bentuk manifest output. Resep berisi `sources` dan `cues`; setiap cue menyimpan event, durasi (20–1.800 ms), gain, dan 1–8 layer. Gunakan snake_case untuk ID. Layer punya satu `sample` (`id`, `fromMs`, `lengthMs`, `cents`) **atau** satu `synth` (`voice`: thud/scrape/air, `freqHz`, `lengthMs`). `role`: contact/weight/texture/air/tail. Beberapa layer dengan role sama disatukan dalam satu stem. Timbre dan waktu dapat diatur dengan `gainDb`, `offsetMs`, `fadeInMs`, `fadeOutMs`, `highpassHz`, `lowpassHz`, `pitchJitterCents`, dan `delayJitterMs`. Untuk peran contact, pertahankan jitter kecil dan jangan gunakan offset positif tanpa alasan.

Masukan: PCM WAV 16/24-bit mono atau stereo, 8–96 kHz, maksimal 20 detik per file. Potong rekaman panjang di editor; WAV float, WAVE_FORMAT_EXTENSIBLE dan kompresi harus dikonversi dulu ke integer PCM standar. Stereo dijumlah ke mono; penurunan daya lebih dari 12 dB saat fold ditolak. Perubahan pitch sampel memakai resampling dan **juga** mengubah durasi layer, berbeda dari time-stretch yang menjaga pitch. Filter HP lalu LP, envelope akhir, dan kontrol headroom menjaga master tanpa limiter otomatis. Output WAV (master dan stem) selalu PCM16 mono 48 kHz. Maksimal 12 cue, enam varian per cue dan 10 juta frame output agregat per proses. Gunakan satu versi Node/runtime untuk reproduksi bit-exact.

- `wav/`: **master** untuk integrasi. Cue manifest v1 `cues.json` bisa diperiksa dengan checker lama. Variant menyimpan path relatif, hash dan catatan hak pakai.
- `stems/<cue>_<variant>/<role>.wav`: stem rata waktu dan panjang dengan master. Semua sudah mengandung `mixGainDb` dan gain layer. Jumlah sampel PCM setiap stem pada unity menghasilkan master bit-identik. Jangan menormalkan, menggeser atau mengulang gain pada stem jika ingin merekonstruksi master.
- `provenance.json`: hash resep, seed, sumber yang benar-benar digunakan, format sumber, checksum, crop dalam frame sumber, offset dalam frame output, pengaturan pitch/fade/EQ, penggantian, dan bukti yang dicatat operator. Sumber mentah tidak disalin. Output ke folder yang ada ditolak; error validasi terjadi sebelum pembuatan output. Jika penulisan terputus oleh sistem file, render ulang ke folder **baru**.
- Puncak stem dan master di atas −1 dBFS **ditolak**, tidak dipotong ke batas digital. Turunkan gain cue/layer dan ulangi. Kesalahan format, crop terlalu pendek, sumber hampir diam atau clipping masukan juga menyebabkan gagal. Ini bukan pengukuran LUFS, true peak, atau keamanan mix saat polyphony.

## Hak pakai per sumber

Isi `kind` dengan `original_recording`, `original_synthetic`, atau `cleared_third_party`. Lengkapi `credit`, `origin` (tautan/bukti asal atau deskripsi rekaman), `license` (versi serta kewajiban lisensi), dan SHA-256. Boleh memakai `Get-FileHash -Algorithm SHA256 .\sources\take.wav` di PowerShell; masukkan hasil huruf kecil ke resep. Tautan video atau checkbox dalam JSON **bukan** bukti hak pakai. Untuk sumber pihak ketiga, simpan lisensi asli di arsip tim, periksa izin adaptasi, penggunaan komersial jika relevan, dan publikasi hasil sebagai asset, bukan hanya pemutaran pribadi. Penuhi atribusi di game/credits. Izin distribusi WAV mentah terpisah dari izin hasil render.

Renderer membutuhkan `modify: true` dan `distributeRendered: true`; `redistributeRaw` harus dicatat dan boleh `false`. Jika izin belum jelas, jangan render untuk rilis: ganti suara dengan take sendiri atau sintesis dari bahan asli. Jangan sertakan folder sumber saat menyerahkan master jika izin mentah tidak ada. Verifikasi SHA menjaga agar file tidak diam-diam tertukar, **bukan** mengaudit lisensi.

## Bukti offline

Pack contoh: [kerikil](../assets/hybrid-foley/demo/gravel/cues.json) dan [papan](../assets/hybrid-foley/demo/board/cues.json). Delapan master (dua cue × dua varian × dua versi) dan 24 stem. QA PCM: 0 error/warning, onset berbasis file 2 ms untuk delapan master, puncak tertinggi −12,81 dBFS. Tes merender tiga varian, mengecek identitas seed ulang, perubahan seed, penggantian fokus, penjumlahan stem, dan sumber rusak/terlalu keras/tanpa izin yang ditolak. Ini bukan latensi in-game; verifikasi marker nyata dan uji dengar masih diperlukan.


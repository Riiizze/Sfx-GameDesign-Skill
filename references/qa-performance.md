# v1.9 · QA, performa, dan aksesibilitas

Pisahkan **integritas event**, **hasil render**, **pengukuran perangkat**, dan **pendapat pendengar**. Keempatnya menjawab pertanyaan berbeda. Jalankan dari folder yang memuat `SKILL.md`. Hanya modul bawaan Node, tanpa instalasi paket. Baseline: Linux x64, Node 24.24.0, PCM16 48 kHz. OS dan versi Node ikut tercatat sehingga JSON lintas mesin bisa berbeda.

## Reproduksi

```sh
node scripts/check-cue-pack.mjs assets/golden/cues.json --rendered
node scripts/spatial-qa.mjs
node scripts/spatial-qa.mjs --out qa-run-01
node scripts/check-cue-pack.mjs qa-run-01/manifest.json --rendered
node scripts/spatial-qa.mjs --pack assets/golden/cues.json
node scripts/spatial-qa.mjs --trace examples/spatial-qa/trace-example.json
```

- Tanpa argumen: 60 pemeriksaan dalam memori, JSON ke stdout. `--out` menghasilkan hasil yang sama, WAV pembanding dan manifest di folder **baru**. Parent folder harus ada. Periksa hash WAV di `probe.sha256` terhadap [baseline](../examples/spatial-qa/results.json). Dua render baseline identik byte demi byte pada host ini. Jangan menimpa evidence lama.
- `--pack` khusus preset lengkap Forge 19 cue × 3 varian (nama/ID bawaan, WAV mono PCM16 48 kHz header standar 44 byte, ≤4 MiB/file). Pemeriksa umum tetap `check-cue-pack.mjs`. Bandingkan 57 SHA-256 dan pengukuran dengan [hasil pack](../examples/spatial-qa/pack-results.json). Ubah seed atau master berarti baseline baru. Keluaran memuat 13 pemeriksaan, ditambah daftar pelanggaran waktu yang juga menentukan exit code.
- `--trace` menganalisis observasi bertimestamp. [Contoh](../examples/spatial-qa/trace-example.json) memuat data probe offline, bukan pengukuran HP. Exit 0 berarti lolos gate yang berlaku; 1 berarti input/data gagal atau gate dilanggar; 2 berarti opsi CLI salah. Jangan hanya menghitung nama tes, periksa hasil rinci.

## Hasil yang dapat direproduksi

**Mixer simulasi.** 100 siklus per kondisi, jeda 500 ms, satu core masuk terakhir, setiap permintaan dikirim ulang dengan identitas yang sama. Batas uji enam suara, bed terpisah; jendela dedupe 1.500 ms untuk fixture ini. Ini bukan batas engine. Angka “diambil alih” artinya slot diganti sebelum render, bukan bukti CPU menjalankan dua belas player lalu memutus enam.

| Permintaan per siklus | Puncak slot | Core dipilih | Ulangan diblokir | Slot diambil alih | Slot / key sesudah drain |
|---:|---:|---:|---:|---:|---:|
| 1 | 1 | 100/100 | 100 | 0 | 0 / 0 |
| 4 | 4 | 100/100 | 400 | 0 | 0 / 0 |
| 12 | 6 | 100/100 | 1.200 | 600 | 0 / 0 |

Ini membuktikan pembersihan **struktur logika** di fixture, bukan ketiadaan kebocoran objek di engine. Kalibrasikan umur dedupe sesuai umur identitas, durasi audio, keterlambatan dan jendela rekonsiliasi proyek. Terapkan batas jumlah entri, pembatasan request dan pembersihan saat despawn/disconnect pada runtime. Coba urutan masuk berbeda, dan catat bila semua slot dipenuhi core.

**Sinyal PCM.** [Latihan stereo](spatial-mix.md) mengukur empat onset pada stem terisolasi, masing-masing 41 sampel atau +0,854 ms dari marker. Kontrol negatif terlambat +40,854 ms, dan sambungan rusak terdeteksi. Perubahan statis volume UI, dunia, ambience tidak mengubah bus lain. Master nol membuat semua stem audio senyap. Belum mengukur klik akibat perubahan slider, performa driver, atau masking perseptual.

**Master aktual.** 54 one-shot melewati 10% puncak absolut file dalam satu frame pada 60 Hz bila dijadwalkan tepat saat marker (median 0,292; p95 10,667; maksimum 12,792 ms). Ketiga varian ambience melewati tes lompatan titik sambung. Probe memakai ambang relatif **sampel pertama** −20 dB, sedangkan pemeriksa file umum mengestimasi jendela RMS 2 ms pada −30 dB. Gunakan metode sama sewaktu membandingkan revisi. Keduanya bukan waktu input-ke-speaker.

**Tumpukan.** Render offline sepuluh kasus: empat outcome, tiga langkah, landing, konfirmasi, gagal. Setiap kasus 750 ms, dua bed disilang, lima suara pendamping. Gain linear: bed 0,055, tiap pendamping 0,032, utama 0,36 (langkah 0,44), pan/rolloff sebelum sum. Puncak terburuk −15,19 dBFS; bukan true peak. Margin terendah 100 ms di mono +12,48 dB. Itu hasil setelan contoh, bukan standar mix. Sebagai pembanding, empat salinan hit pertama identik sefase pada gain 1 **diperkirakan** mencapai +6,54 dBFS; dua belas +16,08 dBFS. Jangan ekspor percobaan itu sebagai PCM terpotong. Kurangi jumlah, trim bus, lalu ukur campuran sebelum dan sesudah limiter.

**UI.** Simulasi 100 perubahan fokus berjarak 25 ms dengan interval minimum 80 ms: 25 bunyi fokus dipilih, 75 dibatasi; seluruh 5 sukses dan 5 error diterima. Jeda fokus bukan dedupe transaksi. Uji aktivasi cepat, keyboard dan sentuhan; jangan mengulang sukses untuk satu aksi.

## Rekam performa nyata

1. Catat build, OS/perangkat, jalur keluaran (speaker, kabel, Bluetooth), sample rate, buffer, mode grafis, refresh rate, versi aset, jarak kamera, jaringan, dan setelan bus. Jalankan 1/4/12 saat cache dingin lalu hangat. Ulangi dengan loop zona, cancel, despawn, dan asset gagal. Profil CPU audio, frame time p95, underrun/dropout, voice virtual/aktif, jumlah handle, serta memori sebelum dan sesudah. Bandingkan sesudah tail habis dan beberapa siklus pembersihan, bukan persis pada stop.
2. Pakai satu clock. Sinkronkan marker gameplay yang sah dengan rekaman output atau loopback terkalibrasi. Bila memakai video, nyatakan resolusi frame, offset capture dan batas ketidakpastian. Jangan kurangi waktu dari dua jam berbeda. `Play()`, request, atau timestamp awal file tidak sama dengan onset di output.
3. Salin format trace. Isi `device`, `settings`, `method`, `clock`, `mode` (offline/local/multiplayer), `hz`, `events:[{id,markerMs}]` dan `observations:[{id,onsetMs}]`. Empat kolom metadata ini wajib berupa string yang tidak kosong, termasuk `settings` (bukan objek JSON). Gunakan ID unik untuk setiap hasil yang diharapkan, termasuk target dan hit sah. Log bunyi tidak sah dengan ID berbeda, bunyi ganda dengan ID yang sama; **jangan** bersihkan log sebelum analisis. Waktu dalam ms nonnegatif. Abaikan data pribadi dan identitas akun.
4. Periksa selisih bertanda per event dan p50/p95 absolut metode nearest-rank. Target internal lokal: maksimum absolut ≤ 1.000/hz ms, tanpa event terlewat, ekstra, atau duplikat. Laporkan jumlah sampel. Untuk multiplayer, catat penerimaan hasil lokal serta latensi jaringan terpisah; gate satu frame sengaja `null` untuk mode ini. Di semua mode, input palsu atau clock yang salah tidak bisa diidentifikasi otomatis.
5. Uji buta acak 10 putaran per pendengar pada volume setara dan visual disembunyikan. Catat jawaban aktual per label, jumlah orang, perangkat dan pasangan yang tertukar. Target latihan ≥8/10, bukan standar industri. Ulangi bersama VFX dan ambience. Jika miss sering disebut hit, revisi bentuk materi atau arah gerak, bukan hanya volumenya.

## Audio tidak tersedia atau sengaja dimatikan

- Simulasikan pending, timeout, file hilang, dan decode gagal. Setelah deadline relevansi, jangan mengirim suara basi bila aset akhirnya siap. Fixture menguji status-status itu sebagai **input**, bukan kegagalan jaringan sungguhan. Fallback lokal hanya untuk core, jika sudah siap dan sesuai fungsi. Gagal dua kali → indikator visual, bukan loop retry. Jangan memicu aksi gameplay dari status pemutaran suara.
- Jaga mute pengguna termasuk fallback. Sediakan kontrol terpisah dan opsi mono ke kedua kanal ([XAG 105](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/105)). Uji mode tenang dengan mengurangi tekstur yang bersaing, bukan menghapus penanda inti. Jangan menebak status kemampuan dengar pengguna.
- Beri padanan teks/ikon sesuai konteks, misalnya “Pintu terbuka · kiri”, “Terhalang” atau “Tersimpan”; sumber arah mengikuti pendengar, bukan warna. Jangan membocorkan informasi lokasi yang tidak berhak diketahui. Label pada fixture adalah kontrak data; UI terjemahan dan getaran opsional perlu implementasi terpisah. Rujukan: [XAG 104, subtitle dan caption](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/104).
- Hentikan pengiriman bila core palsu/ganda, mute bocor, crash saat aset hilang, atau slot aktif terus bertambah setelah drain. Laporan tanpa perangkat harus menulis **belum diuji** untuk headphone, HP nyata, pengenalan manusia, performa engine dan latensi jaringan.

# Analisis referensi dan kritik A/B

Mulai dari satu pertanyaan pemain. Contoh: *apakah bidak sudah masuk?* Satu bunyi yang disukai belum tentu menjawabnya. Pisahkan kejadian di layar, bukti dari gameplay, dan sinyal audio. Jangan mengklaim mendengar dari grafik.

## Membaca footage baru

1. Catat asal rekaman, izin, versi build, adegan, sudut dengar, jalur audio, kecepatan pemutaran dan asal waktu. Gunakan materi yang boleh dianalisis. Hak mempelajari referensi **bukan** izin mengemas, mengekstrak atau menyebarkan audionya. Jika hak tidak jelas, ambil pola ritme atau fungsi, buat suara baru.
2. Tonton tanpa audio. Catat antisipasi → pelepasan → kontak visual → perubahan status → residu. Catat frame terakhir sebelum dan frame pertama sesudah perubahan; jangan tebak waktu benturan dari puncak cahaya. Jika hanya ada gambar diam, urutan dan waktu belum terukur.
3. Periksa audio tanpa visual jika tersedia. Tandai transien awal, badan, bunyi susulan, dan ekor. Periksa serangan di tiap kanal bila mono menghilangkan detail. Jangan tafsirkan gelombang musik sebagai hit. Kalau tidak bisa menyimak, laporkan hanya pengukuran file, bukan penilaian rasa.
4. Cocokkan dengan event gameplay per aksi. Nyatakan **teramati** (frame, gelombang, log), **diturunkan** (selisih dua waktu satu basis), **diusulkan** (perubahan), atau **belum diketahui**. Tanpa log, sebuah flash bukan bukti hit; jika klip dipotong/berubah kecepatan atau jalur berbeda jam, jangan laporkan latensi pemain.
5. Ubah satu variabel. Samakan gambar, urutan event, seed dan gain bagian yang tidak diubah. Bandingkan lagi dengan musik dan aksi lain. Jangan mengira versi lebih keras lebih baik. Uji fungsi secara buta dengan urutan diacak dan pilihan “tidak yakin”.

### Bukti dari file lokal

Dari akar skill, jalankan pada salinan pendek tepercaya dengan Node, FFmpeg dan ffprobe:

```sh
node scripts/reference-probe.mjs assets/reference-lab/duel-B.mp4 500
node scripts/reference-probe.mjs assets/reference-lab/puzzle-A.mp4 567 -42
```

Ganti nama file dan angka pertama dengan waktu dugaan dalam ms (0–29999). Dua frame di kedua sisi frame terdekat memakai **PTS aktual** (waktu presentasi); untuk video dengan frame rate berubah, jangan gunakan nomor frame ÷ FPS rata-rata. Nol adalah PTS paling awal di antara track video dan audio pertama yang terbaca. Lihat transisi pada frame tersebut dengan pemutar video. Alat ini tidak mengenali objek atau maksud event.

Audio di sekitar titik itu (±500 ms, data 30 detik pertama) diukur ulang pada 48 kHz mono. `regions`: jendela RMS 2 ms di atas ambang (default −36 dBFS), jeda ≤32 ms digabung. `rms20ms_startMs_dbfs`: ringkasan gelombang dalam pasangan [ms, dBFS], null = diam digital. Uji ambang lain untuk suara halus atau bising. Laporkan pergeseran onset bila hasil tidak stabil. Jika `basis: audio-only`, PTS putus/tidak diketahui: jangan kurangi timestamp audio dari PTS visual. Satu rentang bisa memuat beberapa efek; ini bukan pemisah stem.

## Tiga kasus yang bisa diperiksa ulang

Enam video pendek, **bukan rekaman game**. Geometri, karakter piksel, sintesis dan noise dibuat langsung oleh [generator](../scripts/reference-lab.mjs); tanpa sampel, rekaman eksternal atau font. A/B untuk setiap adegan memakai piksel video hasil decode yang sama. Di pojok kanan atas, bilah menandai antisipasi/pelepasan, kotak hijau menandai hasil simulasi. Kilau kuning = kontak visual. [Catatan pengukuran](../assets/reference-lab/evidence.json) memisahkan `master` (jadwal buatan) dari `observed` (hasil decode).

### 1 · Duel: pukulan terlambat

[Putar A](../assets/reference-lab/duel-A.mp4) · [Putar B](../assets/reference-lab/duel-B.mp4)

- **Master:** tarik pada 83,33 ms, lepas 300 ms, kontak 500 ms, hasil 516,67 ms. A menunggu 10 frame tambahan; B memicu impact saat hasil.
- **Terukur:** sapuan 318–428 ms. Kilau pertama f30, 500 ms, setelah f29 di 483,33 ms. Indikator hasil pertama f31, 516,67 ms. Serangan A 682–900 ms; B 516–726 ms. Selisih awal terhadap indikator turun dari +165,33 ke −0,67 ms. Angka negatif di bawah 2 ms bukan bukti bunyi mendahului hasil.
- **Revisi:** hilangkan penundaan impact, bukan memajukan damage. Pertahankan sapuan netral. Pada miss, jangan jadwalkan versi hit. Uji berikut: bisakah pendengar memilih aksi pemicu di tengah dua serangan berturut-turut?

### 2 · Puzzle: satu transaksi, dua bunyi

[Putar A](../assets/reference-lab/puzzle-A.mp4) · [Putar B](../assets/reference-lab/puzzle-B.mp4)

- **Master:** fokus 116,67 ms, lepas 366,67 ms; bidak berhenti pada 550 ms, transaksi sukses 566,67 ms. A memutar konfirmasi lagi pada 733,33 ms; B tidak.
- **Terukur:** fokus 116–162 ms. Kilau f33 (550 ms); indikator f34 (566,67 ms). A memiliki dua rentang pascahasil 566–668 dan 732–832 ms; B hanya 566–668 ms.
- **Revisi:** satu pemilik playback per ID transaksi. Callback animasi penutup tidak memutar sukses lagi. Fokus lokal tetap ada; penolakan punya identitas sendiri. Uji berikut: konfirmasi cepat dari dua aksi berbeda tetap berbunyi dua kali.

### 3 · Eksplorasi: pendaratan menutupi langkah

[Putar A](../assets/reference-lab/trail-A.mp4) · [Putar B](../assets/reference-lab/trail-B.mp4)

- **Master:** tekuk 133,33 ms, lepas 283,33 ms, mendarat 583,33 ms, langkah 916,67 ms. Hanya konstanta peluruhan butiran sesudah 80 ms pertama yang berubah, 240 → 36 ms.
- **Terukur:** gerak 298–380 ms. Kilau dan indikator f35 (583,33 ms). A menyatu 582–1154 ms pada ambang uji. B berakhir di 748 ms, lalu muncul lagi 916–970 ms. RMS 840–900 ms turun dari −27,85 ke −65,25 dBFS. Pada 918–944 ms, campuran −23,26 vs −24,27 dBFS.
- **Revisi:** pendekkan residu dan pertahankan serangan langkah, bukan menaikkan seluruh bus. Ada celah energi, **belum** bukti bahwa pemain mendengarnya lebih jelas. Uji berikut: hitung jumlah pijakan tanpa gambar, lalu ulangi di atas ambience.

### Verifikasi

```sh
node scripts/reference-lab.mjs check
node scripts/reference-lab.mjs render hasil-baru
```

`check` mengukur ulang contoh bawaan. `render` membutuhkan libx264 dan AAC, membuat direktori baru, lalu mengukur hasilnya. Tidak menimpa folder. Bandingkan kriteria, bukan byte MP4 antarversi codec. Fixture 60 fps (16,67 ms/frame), 96 frame, audio AAC mono. Alat memeriksa gejala yang disuntikkan, kesamaan piksel, dan onset B dalam satu frame dari indikator. Ambang ini hanya untuk fixture, bukan standar universal atau pengukuran perangkat.

## Rubrik keputusan

Per aspek beri **0** gagal, **1** ambigu, **2** lulus dengan bukti, atau **?** belum diuji. Jangan merata-ratakan kegagalan status dengan selera timbre.

| Aspek | Bukti yang dicari |
|---|---|
| Kebenaran | Jumlah bunyi hasil cocok dengan hasil sah per event; tidak ada hasil saat batal. |
| Sinkron | Rentang waktu dan ketidakpastian jelas, tidak ada serangan palsu. |
| Keterbacaan | Identitas aksi dikenali tanpa visual, termasuk saat ada overlap. |
| Karakter | Material, massa dan skala terbaca pada gain setara tanpa meniru aset. |
| Pengulangan | Variasi tidak membalik makna atau melelahkan saat dimainkan cepat. |
| Akses | Uji mono, headphone dan speaker tersedia; sinyal kritis juga punya padanan nonaudio. |

Format keluaran ringkas: **fungsi → fakta + batas waktu → penyebab yang diduga → satu perubahan → bukti A/B → hal yang belum diuji**. Catat sumber per lapisan: pencipta, lokasi/aset, versi lisensi atau bukti izin, tanggal, jenis penggunaan, transformasi, atribusi, boleh redistribusi file mentah atau tidak. Blokir hanya materi bermasalah; ganti dengan rekaman sendiri atau sintesis.

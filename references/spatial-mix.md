# v1.7 · Spatial Audio & Mix

**Tujuan:** pemain mengenali tindakan, bukan sekadar mendengar suara lebih keras. Tentukan dulu apa yang tidak boleh hilang, lalu pilih sumber, jarak, dan jumlah suara aktif. Angka di bawah adalah parameter eksperimen, bukan batas resmi engine.

## Latihan dengar 4,9 detik

Putar [spatial-probe.wav](../examples/spatial-qa/spatial-probe.wav) pada volume rendah. Ini contoh stereo diagnostik, bukan satu aset untuk dipasang ke emitter dunia.

- **0,10 / 0,50 / 0,90 dtk:** satu tekstur berpindah kiri, tengah, kanan. Ulangi mono. Jumlah ketukan harus tetap tiga.
- **1,50 / 2,40 dtk:** nada konfirmasi dua langkah, sendiri lalu di antara tiga tekstur.
- **3,30 / 4,30 dtk:** dua belas permintaan sekaligus. A memainkan semuanya. B mempertahankan enam dan meredam tekstur pendamping. Nada konfirmasi identik; ambience kedua jendela sefase. Bandingkan pada volume playback tetap, lalu cocokkan level keseluruhan untuk uji preferensi terpisah.

| Adegan | Suara aktif¹ | Selisih cue terhadap latar di mono | Simulasi pita sempit | Puncak sampel stereo |
|---|---:|---:|---:|---:|
| Sendiri | 1 | +15,35 dB | +20,61 dB | −13,78 dBFS |
| Sedang | 4 | +8,50 dB | +10,26 dB | −13,48 dBFS |
| A · ramai | 12 | −1,05 dB | −0,31 dB | −6,89 dBFS |
| B · dikelola | 6 | +6,85 dB | +8,38 dB | −13,12 dBFS |

¹ Di luar bed ambience. [Data mentah](../examples/spatial-qa/results.json) memakai RMS mono 100 ms pertama dari dua stem terpisah: `20 log10(RMS(cue)/RMS(latar))`. Simulasi memakai dua filter orde satu, 240 dan 4.800 Hz, sesudah lipatan mono. Selisih naik sekitar **7,9 dB** pada B tanpa menaikkan nada utama. Ini bukan LUFS, bukti persepsi, pengukuran speaker HP, atau pembuktian bahwa hanya satu teknik penyebabnya. Untuk memisahkan sebab, ulangi A/B satu kali khusus pembatas suara dan satu kali khusus peredaman.

## Pilih posisi dan bus secara terpisah

| Informasi | Posisi | Bus dan aturan |
|---|---|---|
| Fokus, transaksi, hasil puzzle lokal | UI 2D, tengah, tak mengikuti kamera | UI. Batasi fokus berulang; jangan buang hasil transaksi unik. |
| Gerak sebelum kontak | Sumber 3D pada pelaku | Dunia. Hentikan bila dibatalkan; jangan memutar hasil dari kilatan visual. |
| Hasil yang disahkan | Target 3D, posisi saat kejadian | Dunia. Penanda HUD non-audio boleh ikut; jangan duplikasi sebagai hasil 2D. |
| Langkah atau landing | Titik kontak tanah 3D | Dunia. Sesuaikan material; jangan timpa langkah lokal dengan kerumunan. |
| Ruang | Bed nonarah atau emitter lokal, bukan keduanya untuk rekaman identik | Ambience. Crossfade antarzona; musik dan dialog tetap bus terpisah bila tersedia. |

Untuk sumber dunia, tentukan pendengar yang konsisten: kepala avatar untuk sudut orang pertama, titik fokus karakter atau kamera yang disepakati untuk tampilan atas. Uji kamera berputar, zoom ekstrem, pindah area dan sumber tepat di posisi pendengar. Jangan biarkan arah berbalik saat menjauh. Jika engine sudah menghitung pan dan jarak, **jangan terapkan lagi** fungsi demo.

### Kurva awal yang bisa diubah

- Normalisasi jarak terhadap radius dekat. Di contoh, `u = clamp((d−1)/11, 0, 1)`, `gain = 1−u²(3−2u)`. Gain 1 sampai satu radius dan nol pada dua belas radius. Ganti dengan skala level nyata, lalu dengarkan dekat, tengah, dan di batas. Untuk perpindahan, interpolasikan perubahan gain dan beri histeresis di ambang. Jangan lakukan normalisasi vektor panjang nol.
- Gunakan proyeksi arah ke sumbu kanan pendengar sebagai pan dalam −1…1. Contoh stereo: `θ = (1 + 0,85 × pan) × π/4`; kiri dan kanan = gain × cos/sin θ. Ini model kiri-kanan, **bukan** HRTF, jarak akustik ruangan, atau informasi depan/belakang. Untuk UI gunakan pan 0 dan lewati jarak.
- Di demo, `gain akhir = master² × slider_bus² × gain_sumber`. Uji slider 0 / 25 / 50 / 75 / 100%. Nilai nol harus benar-benar senyap. Untuk slider bergerak, ramp pendek dari nilai saat ini; simpan nilai sebelum mute dan pulihkan tanpa mengubah bus lain. Uji terpisah pada engine karena probe menguji keadaan statis, bukan klik selama perubahan.

### Saat semuanya berbunyi

1. Tentukan identitas event **sebelum** memilih varian. Bedakan hit index dan target sah sesuai kontrak gameplay. Duplikat dari prediksi dan server tidak mendapat slot kedua.
2. Urutkan core → secondary → decorative. Di kelas yang sama, dahulukan informasi lokal, kemudian gain efektif dan stabilitas urutan. Sediakan ruang untuk cue hasil dan peringatan. Enam slot adalah contoh uji, bukan rekomendasi universal.
3. Jika penuh, lepas detail berprioritas rendah lebih dulu. Fade singkat pada suara yang ditarik; gunakan transisi tanpa melampaui anggaran fisik. Bila semua slot inti, kembalikan status overflow dan pertahankan informasi via teks/ikon yang diizinkan. Jangan menunda konfirmasi hingga tak relevan atau mengulang akibat gameplay.
4. Contoh B mengurangi lapisan kompetitor ke 42% amplitudo dalam 12 ms, lalu pulih selama 130 ms mulai t=180 ms. Uji ulang bila ramai berkelanjutan: kurangi kepadatan dan durasi sebelum menambah kompresi. Jangan biarkan bus yang di-mute memicu peredaman bus lain.
5. Pertahankan serangan pendek dan materi midrange ketika bass lemah. Cek mono dengan `(L+R)/2`, bukan penjumlahan mentah. Hindari menjadikan stereo lebar, sub-bass, pitch tinggi, atau beda volume sebagai satu-satunya petunjuk.

## Loop dan perangkat

Periksa ujung PCM, lompatan sampel di sambungan dan jendela RMS. Probe mencoba dua gelombang periodik, satu sambungan sengaja rusak, dan crossfade 500 ms. Untuk bed tak berkorelasi gunakan pasangan cos/sin; untuk rekaman serupa, cek kenaikan level atau pembatalan fase. Dengarkan sepuluh putaran setelah import/kompresi, baik saat zona berganti maupun saat diam. Cek jeda codec, dengung, klik dan pengulangan yang terlalu mudah dikenali. Tes numerik hanya menyaring cacat jelas.

Catat hasil headphone, mono, HP nyata, perangkat bantu dengar bila bersedia, dan audio mati secara terpisah. Jangan menandai **lulus dengar** dari tabel energi. Lanjutkan ke [prosedur QA](qa-performance.md).

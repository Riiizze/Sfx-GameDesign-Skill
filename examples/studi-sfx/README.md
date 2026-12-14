# Dari gerak ke bunyi dalam game Roblox

Studi delapan klip di folder **Learning1/Sfx** · 3 menit 28,47 detik · 14 Desember 2026

**Prinsip utama untuk Roblox** — Gabungkan lapisan yang selalu berbunyi bersama. Pisahkan bunyi yang bisa berubah waktu, posisi, atau hasilnya. Jika pemain bisa berhenti di tengah aksi, suara juga harus bisa berhenti di titik itu.

[Delapan referensi](#cara-membaca-referensi) · [Proses produksi](#alur-produksi-yang-bisa-diulang) · [Angka dari video](#membaca-angka-di-layar) · [Roblox](#praktik-di-roblox) · [Engine dan genre lain](#pindah-engine-atau-genre)

## Latihan dengar sembilan detik

**Dengarkan [tiga versi gelombang](gelombang-abc.wav) sambil membaca.** Fokus pada saat air bertabrakan. Mana yang terasa lebih tegas? Di bagian mana aksi berhenti sebelum mencapai hasil?

| Detik di WAV | Peristiwa | Yang perlu didengar |
|---|---|---|
| 0,00–3,00 · A | Air naik, nada pendek, benturan pada 1,60. | Deru tetap kuat hampir sampai benturan. |
| 3,00–6,00 · B | Urutan yang sama, benturan pada 4,60. | Deru mulai surut pada 4,26. Perhatikan ruang di depan benturan. |
| 6,00–9,00 · C | Awal sama, aksi dibatalkan pada 6,94. | Nada turun dan deru menghilang. Tak ada tanda terkunci atau benturan. |

Dari awal benturan hingga akhir setiap bagian, A dan B **identik per sampel**. Yang berubah hanya volume deru sebelum benturan. Pada 100 ms mulai 140 ms sebelum benturan, RMS turun dari −27,0 ke −44,7 dBFS. Perbedaan ini bisa diuji tanpa menaikkan volume benturan. C menguji hal lain, yaitu apakah pemain bisa mengenali pembatalan.

Audio dibuat khusus untuk latihan ini dari derau berfilter dan osilator. Semua waktu demo adalah pilihan desain. Tidak ada potongan audio atau musik dari video.

## Cara membaca referensi

Saya memeriksa sampel gambar di sepanjang setiap video, melihat bagian penting lebih rapat, dan menyimak audio dari awal hingga akhir. Waktu di setiap ulasan di bawah dihitung dalam detik dari **awal MP4 masing-masing**, dibulatkan untuk mencari adegan. Nama adegan merupakan deskripsi saya. Kredit VFX mengikuti tulisan pada video.

Klip 01 dan 02 menunjukkan hubungan bunyi dengan aksi. Klip 03–08 juga memperlihatkan proses kreator memakai Claude dan `/sfx-designer`. Proses itu terlihat lewat potongan layar. Tidak tersedia sesi kerja lengkap, track terpisah, kode skill asli, atau log gameplay. Musik dan vokal ikut terdengar pada hasil edit. Karena itu, catatan bunyi menggambarkan campuran yang terdengar. Paragraf *Untuk game* berisi usulan saya.

### 01 · Sapuan biru

25,43 dtk · `i_d_kw87hus_7700591737772756276.mp4`

Dalam tampilan Studio, aksen berat sekitar 3,0–3,9, pose tertahan pada 4,6–5,6, lalu deretan gesekan cepat memenuhi 6,0–8,9. Ada sapuan pendek ketika karakter kembali terlihat sekitar 9,6. Mulai sekitar 12,1 tampak rig berwarna di lantai kotak dengan musik yang lebih menonjol.

**Untuk game.** Baca pose dari rig. Buat satu gerak pembuka, satu rentetan bertekstur, satu penutup. Beri bunyi tersendiri hanya pada kontak yang perlu dihitung pemain. Dua versi visual ini berbeda, sehingga perbandingan A/B terkontrol perlu dibuat terpisah.

### 02 · Mata merah

13,88 dtk · `kamuragivt_7701087084685053198.mp4`

Pada 0,7–1,2 muncul sapuan dan bunyi kasar bergetar di tangan. Sekitar 3,0 objek melesat, 3,6–3,8 layar memerah dengan dentang yang menyisakan dengung. Pada 6,0–6,3 terdengar ujung pendek yang melengkung saat mata lenyap. Pola berulang sekitar tujuh detik kemudian.

**Untuk game.** Pisahkan bunyi yang mengikuti tangan, perpindahan, pembukaan area dan berakhirnya efek. Pemain bisa menahan, melepas, atau membatalkan aksi. Lihat rancangan di bawah.

### 03 · Pilar emas

O_Rin · 29,31 dtk · `lokio289_7712390466993409310.mp4`

Pada 15,0–18,4 kreator memilih rasa, gaya, tujuan penggunaan dan peran vokal. Pada 21,8–22,8 pilar menyala dengan hentakan, lalu sapuan cepat menuju pusaran terang sekitar 23,4–25,7. Gemuruh berlapis membesar lagi sekitar 26,1 dan 27,7.

**Untuk game.** Tentukan puncak utama. Pakai sapuan bernada untuk membuka ruang atau berpindah sudut pandang. Simpan gemuruh terpanjang untuk perubahan terbesar. Jika pemain masih harus bereaksi, pendekkan ekornya.

### 04 · Lingkar api

Rnek · 28,93 dtk · `lokio289_7714581334047378718.mp4`

Pada 17,5–19,7 terlihat daftar lapisan, pengolahan bunyi dan meter. Pada 21,0–21,9 sapuan berputar diikuti beberapa aksen tajam pada 22,8–24,5. Percikan makin rapat sekitar 25,9–26,8. Deru besar memenuhi pola api mulai 27,2.

**Untuk game.** Rekam satu gesekan yang punya tekstur jelas. Potong beberapa versi pendek untuk aksen awal, lalu sisakan bunyi rendah dan panjang khusus penutup. Hindari mengulang penutup penuh untuk setiap percikan.

### 05 · Kubah dan pecahan

Rnek · 32,43 dtk · `lokio289_7717544297062485279.mp4`

Ada serangkaian ketukan terpisah pada 22,0–24,6. Kubah merah-biru terlihat di 25,6–28,1. Sekitar 28,5 terdengar pecah tajam, disusul bunyi kecil, kemudian dentuman lebih rendah sekitar 30,7–31,7.

**Untuk game.** Pisahkan tekstur pecahan, bunyi jatuh kecil dan perubahan besar berikutnya. Jika tahap kedua tidak terjadi, sisa pecahan masih masuk akal tanpa dentuman akhir.

### 06 · Dinding air

Jong Woo Jeong · 25,93 dtk · `lokio289_7717817674134228238.mp4`

Dari 18,3 terdengar kilau tinggi dan butir pendek. Deru melebar saat dua dinding air naik. Lantai memerah sekitar 22,4, bunyi menyusut sesaat, lalu air memenuhi gambar sekitar 23,3. Deru berangsur menipis hingga akhir.

**Untuk game.** Gunakan kilau untuk menandai perubahan keadaan dan deru untuk skala. Redupkan deru menjelang pertemuan air. Pertahankan sinyal peringatan selama pemain masih punya waktu untuk merespons. Ini dasar latihan WAV.

### 07 · Rentetan ungu

yoon dong kyu · 25,51 dtk · `lokio289_7717961091816394014.mp4`

Aksen pertama sekitar 19,0, lalu gesekan dan denting beruntun pada 19,7–21,1. Garis lintasan terlihat sekitar 23,15–23,65. Terdengar aksen lebih penuh saat pusaran muncul dan aksen akhir sekitar 24,65.

**Untuk game.** Bedakan peringatan lintasan, bunyi perjalanan, dan hasil. Potong sisa tiap gesekan agar pemain bisa menghitung ritme. Pakai satu ciri nada khusus penutup.

### 08 · Lingkar emas dan sorot cahaya

yoon dong kyu · 27,03 dtk · `lokio289_7718325698359872798.mp4`

Lingkar emas muncul di beberapa posisi sekitar 20,3. Bunyi besar mengiringi pilar sekitar 21,0–21,8. Jeda diisi denting tipis. Garis biru tampak sebelum sorot terang sekitar 25,3, lalu objek di ujung kanan bawah bercahaya dan mengurai sekitar 26,3–26,8.

**Untuk game.** Tempatkan satu bunyi utama untuk perubahan serentak. Tambahkan aksen posisi seperlunya. Pakai nada berbeda saat efek mencapai tujuan agar pemain bisa membedakan perubahan area dan perubahan satu objek.

## Alur produksi yang bisa diulang

Urutan kerja tampak paling jelas di klip 04 pada 10,5 detik. Berikut cara memakainya untuk proyek sendiri.

1. **Tonton gerak tanpa suara.** Tandai awal gerak, saat energi tertahan, lepas, perubahan di tujuan, dan sisa efek. Catat sudut kamera dan lokasi objek. Di klip 02, mata meninggalkan tangan lebih dulu dan baru membuka area sekitar 0,7 detik kemudian. Keduanya butuh bunyi yang berbeda.
2. **Tulis empat keputusan singkat.** Apa yang pemain harus rasakan atau pahami? Seberapa realistis atau bergaya bunyinya? Apakah untuk permainan berulang, adegan sinematik, atau portofolio? Apa yang sudah mengisi ruang dengar, misalnya musik, suara karakter, atau suasana? Di klip 03 pada 17,5–18,4 pilihan paduan suara berganti ke SFX saja. Musik pada edit media sosial tetap terdengar.
3. **Susun daftar momen bunyi atau *cue sheet*.** Tulis satu baris per perubahan yang bisa didengar pemain. Isi dengan gerak yang terlihat, siapa yang perlu mendengar, pemicu sebenarnya, posisi, prioritas, dan perilaku saat batal. Beri tanda khusus pada bunyi utama yang harus bertahan ketika beberapa pemain beraksi bersamaan.
4. **Pilih bahan dari fungsi.** Rekam kain untuk gerak, air dalam baskom untuk aliran, kerikil dalam wadah untuk butir, atau ketukan cangkir untuk resonansi. Simpan beberapa pengambilan. Gunakan sintesis untuk mengatur nada dan bobot secara konsisten. Catat asal serta izin tiap sumber. Video dan nama file yang tampak di layar cukup untuk studi teknik.
5. **Bangun bunyi dari tiga bagian.** Awal tajam (*transient*) menentukan kapan, isi (*body*) memberi massa, ekor (*tail*) mengisyaratkan bahan dan ruang. Matikan satu lapisan bergantian. Jika pesannya tetap sama, coba hilangkan lapisan itu. Gunakan gerak naik atau desis terbalik hanya jika pemain memang perlu mengantisipasi peristiwa.
6. **Pisahkan hasil kerja studio dan aset game.** Simpan lapisan agar revisi mudah. Gabungkan bagian yang selalu berbunyi bersama di posisi yang sama. Ekspor terpisah jika waktu, lokasi, hasil, atau cara berhentinya bisa berubah. Contohnya, suara pembuka pendek, dengung berulang, pelepasan, hasil, dan penutup.
7. **Periksa lalu revisi.** Putar dengan gambar, ulangi tanpa gambar, lalu dengan musik dan beberapa aksi lain. Cocokkan level saat menilai warna suara. Saat menilai jeda seperti contoh A/B, kunci level bunyi utama dan hanya ubah latarnya. Ukur lagi setelah aset masuk ke game.

### Dua cara mengolah satu sumber

Pada klip 04 dan 05, layar memperlihatkan nama berkas sumber yang sama dan posisi baca awal 0,28 detik. Potongan kode menunjukkan dua tujuan berbeda. Angka di bawah adalah contoh kreator. Uji dengan sumber sendiri pada volume rendah.

| Tampilan | Rantai pengolahan yang terbaca | Hal yang perlu dibandingkan |
|---|---|---|
| 04 · 18,4 dtk · `crimson-blast-body` | Durasi sumber 2,6 dtk. Pitch −5 semiton → distorsi dengan dorongan 14 dB dan proporsi efek 70% → batas atas frekuensi turun dari 10 kHz ke 5 kHz dalam 0,4 dtk pertama. | Coba pada bunyi air jatuh. Dengarkan apakah badan terasa lebih berat dan ujung cukup redup untuk memberi tempat pada gerak berikutnya. |
| 05 · 15,0 dtk · `crimson-blast-crunch` | Durasi sumber 1,6 dtk. Gain −3 dB, distorsi keras dengan dorongan 22 dB dan proporsi efek 80%, lalu filter pita sekitar 1.200 Hz selebar 2,5 oktaf. | Naikkan campuran perlahan dari nol. Cari titik tekstur tetap terbaca pada speaker kecil. Mundurkan jika awal terdengar kasar atau menutupi nada penanda. |

**Contoh latihan produksi.** Rekam satu objek kecil jatuh ke air. Dari satu rekaman ambil tepukan pertama untuk awal, gerakan air untuk isi, dan percikan terlambat untuk ekor. Coba teknik isi pada gerakan air, lalu tambahkan sedikit versi pita tengah pada awal. Bandingkan dalam mono dengan volume setara. Bila dua salinan saling menipiskan, cek lagi posisi awal dan dengarkan masing-masing secara terpisah. Ekspor satu bunyi benturan. Pisahkan deru sebelum benturan karena durasi menahan aksi bisa berubah.

### Membaca angka di layar

Tabel ini menyalin **data yang ditampilkan kreator**, dengan waktu panel dihitung dari awal MP4. Waktu bernama pada grafik berada pada garis waktu kerja kreator. Misalnya, grafik 06 menulis 5,70 detik, sementara pertemuan air pada bagian hasil MP4 terlihat sekitar 23,3 detik. Potongan edit membuat selisih itu tidak bisa dijadikan rumus.

| Klip · waktu panel | Lapisan rekaman + sintesis | Contoh tanda pada grafik kerja, detik | LUFS tertera | Pemeriksaan lolos | Stem tertera |
|---|---|---|---:|---:|---:|
| 04 · 17,5–19,7 | 478 + 10 = 488 | Burst 2,20 · Fan Cut 6,77 · Boom 14,00 | −11,9 | 21/22 | 488 |
| 05 · 14,7–17,5 | 140 + 20 = 160 | Crowned 3,47 · Shatter 13,67 · Eruption 15,97 | −11,11 | 34/35 | 160 |
| 06 · 14,8–17,8 | 77 + 22 = 99 | Walls 2,73 · Lock 4,87 · KA 5,70 | −10,17 | 22/26 | 89 |
| 07 · 14,5–17,5 | 220 + 26 = 246 | Burst 2,52 · Beam 7,25 · Finale 8,20 | −10,12 | 33/48 | 246 |
| 08 · 14,7–17,4 | 145 + 26 = 171 | Pillar sekitar 7,12 · Shot 11,58 · teks kanan bertumpuk | −10,13 | 32/45 | 171 |

Kelima panel menampilkan *true peak* −1,0 dB. Klip 06 mencantumkan 99 lapisan dan 89 hasil render terpisah (*stem*). Penyebab selisihnya tidak ditunjukkan. Tidak ada rincian semua pemeriksaan yang gagal. Beberapa klip menampilkan resep serupa dengan posisi waktu atau gain berbeda. Bukti ini cukup untuk mempelajari cara mengatur lapisan, belum cukup untuk memastikan seluruh sesi produksi atau mutu hasil.

Pada klip 03 sekitar 17,0, pilihan portofolio, game, dan film menyebut perkiraan −10, −16, dan −23 LUFS. Itu pilihan di antarmuka kreator. Untuk Roblox, mulailah dengan membandingkan satu suara terhadap musik, jarak kamera, dan suara lain dalam game yang sama. Menyamakan semua bunyi pendek ke satu target dapat menghilangkan perbedaan antara gerak kecil dan hasil besar.

### Dua pengukuran dari audio MP4

Saya menghitung RMS pada audio mono 24 kHz yang dikembalikan alat analisis. Tiap jendela berdurasi 200 ms dengan pembobotan seragam. Nilainya merupakan energi campuran, termasuk musik. Nilai ini berbeda dari LUFS dan *true peak* yang ditampilkan kreator.

| Klip | Sebelum | Bagian lebih tenang | Sesudah | Makna untuk desain |
|---|---|---|---|---|
| 02 · mata | 2,60–2,80 · −8,0 dBFS | 3,40–3,60 · −24,8 dBFS | 3,80–4,00 · −15,6 dBFS | Saat area memerah, bunyi masih lebih pelan dari dengung di tangan. Perubahan tekstur dan kontras tetap memberi aksen jelas. |
| 06 · air | 22,40–22,60 · −16,5 dBFS | 23,00–23,20 · −25,4 dBFS | 23,40–23,60 · −11,1 dBFS | Dari lembah ke benturan naik sekitar 14,3 dB. Coba kurangi deru sebelum memperkeras hasil. |

Ukuran ini tidak mengungkap setelan kompresor, teknik otomatisasi asli, waktu respons server atau latensi speaker. Saya memakai pola perubahannya untuk menyusun latihan A/B.

## Praktik di Roblox

### Rancangan suara untuk mata merah

Nama pemicu di bawah adalah usulan untuk proyek baru. Saat bekerja di game yang sudah punya animasi atau sistem efek, gunakan peristiwa yang memang dikirim oleh proyek itu.

| Acuan gambar klip 02 | Pemicu yang diusulkan | Isi bunyi dan lokasinya | Aturan berhenti |
|---|---|---|---|
| 0,7–1,2 · mata muncul | `Draw` | Sapuan pendek dari tangan. Coba kain yang disapu cepat ditambah nada yang meluncur naik. | Satu kali per kemunculan. |
| 1,2–2,9 · mata tertahan | `Hold` | Dengung bertekstur di tangan. Pilih bagian tengah yang stabil, buat sambungan putaran halus dan periksa beberapa putaran. | Satu loop per aksi. Redupkan saat lepas, batal, atau karakter hilang. |
| 3,0–3,2 · melesat | `Release` | Hentikan dengung. Mainkan desis bergerak dari sumber. Bila perjalanan panjang, bunyi dapat mengikuti objek. | Berakhir saat perjalanan selesai. Belum ada konfirmasi mengenai target. |
| 3,6–3,8 · area terbuka | `AreaOpened` | Dentang berisi nada rendah dan ekor singkat di pusat area. | Hanya saat area benar-benar terbentuk. Bila kosong, area masih dapat berbunyi tanpa sinyal mengenai pemain. |
| Selama area masih ada | `AreaActive` | Tambahkan dengung tipis bila pemain perlu tahu area masih aktif meski di belakang kamera. | Hentikan saat efek berakhir, termasuk jika objek dihapus lebih awal. |
| 6,0–6,3 · area lenyap | `AreaEnded` | Nada turun cepat dari posisi terakhir area. Sisakan ruang untuk aksi berikutnya. | Satu kali jika area pernah aktif. Batal sebelum lepas memakai ujung kecil tersendiri. |
| Tidak bisa dipastikan dari video | Hasil sah dari gameplay | Jika status target benar-benar berubah, beri penanda yang bisa dibedakan dari pembukaan area. | Simpan identitas sumber, aksi, target dan urutan hasil. Abaikan kiriman ulang yang sama. Pertahankan dua hasil yang sah. |

### Pemasangan pada proyek baru

1. **Gerak.** Di Animation Editor tampilkan *Show Animation Events*, letakkan penanda pada gerakan sebenarnya, lalu dengarkan `AnimationTrack:GetMarkerReachedSignal()`. Pakai pemicu tersebut untuk gestur seperti `Draw` dan `Release`. Jika kecepatan animasi berubah, hindari timer kedua dengan detik tetap dari video. [Panduan peristiwa animasi Roblox](https://create.roblox.com/docs/animation/events).
2. **Ruang.** Isi `AudioPlayer.Asset` dengan audio yang bisa dipakai experience. Untuk sumber dunia, susun `AudioPlayer → Wire → AudioEmitter` pada objek atau titik asal bunyi. Pendengar di kamera atau karakter mengirimkan suara melalui `AudioListener → Wire → AudioDeviceOutput`. Pakai jalur pendengar yang sudah ada dan sesuaikan pelemahan terhadap jarak di `AudioEmitter`. Untuk konfirmasi UI pribadi gunakan jalur 2D `AudioPlayer → Wire → AudioDeviceOutput`. [Objek audio](https://create.roblox.com/docs/audio/objects) dan [AudioEmitter](https://create.roblox.com/docs/reference/engine/classes/AudioEmitter).
3. **Siklus hidup.** Siapkan bunyi penting sebelum dibutuhkan dan cek `IsReady` di klien yang memutar. Gunakan `Looping` untuk bagian yang durasinya berubah. Panggil `Stop()` pada pelepasan atau pembatalan, lalu bersihkan koneksi dan sumber sementara. Jika satu audio gagal dimuat, alur permainan tetap berjalan. [Referensi AudioPlayer](https://create.roblox.com/docs/reference/engine/classes/AudioPlayer).
4. **Hasil.** Biarkan pemain langsung mendengar gerak lokal. Jika server yang mengesahkan hasil, putar konfirmasinya saat hasil itu diterima. Satukan jalur pemutaran lokal dan pesan server agar satu kejadian tidak terdengar ganda. Pisahkan bunyi membuka area dari bunyi perubahan pada tiap target.
5. **Kepadatan.** Bila banyak area aktif, kurangi butir dan ekor dari sumber jauh terlebih dahulu. Jaga tanda yang menentukan keputusan pemain. Periksa dari posisi pelaku, target, dan pengamat. Pastikan tanda penting punya padanan visual dan bisa dikenali dalam mono.

### Pindah engine atau genre

| Engine | Padanan yang bisa dipakai |
|---|---|
| Unity | Gunakan [Animation Events](https://docs.unity3d.com/6000.0/Documentation/Manual/AnimationEventsOnImportedClips.html) untuk memanggil fungsi gestur pada klip. Kendalikan [AudioSource](https://docs.unity3d.com/6000.0/Documentation/Manual/class-AudioSource.html) untuk dengung yang perlu dihentikan. |
| Unreal Engine | [Animation Notifies](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-notifies-in-unreal-engine) cocok untuk aksen berulang. Gunakan *Notify State* bila suatu bagian punya awal dan akhir terkait animasi. Pisahkan masa aktif area jika lebih panjang dari animasinya. |
| Godot | Panggil fungsi gestur lewat [Call Method Track](https://docs.godotengine.org/en/stable/tutorials/animation/animation_track_types.html). Gunakan [AudioStreamPlayer3D](https://docs.godotengine.org/en/stable/classes/class_audiostreamplayer3d.html) untuk sumber dunia dan hentikan pemutar saat objek tidak lagi aktif. |

**Contoh di luar adegan aksi**

- **Puzzle.** Bidak terangkat dengan klik, mengikuti kursor dengan gesekan tipis, lalu terdengar nada mengunci saat slot menerima bidak. Jika dikembalikan, pilih ketukan pendek yang berbeda. Polanya berasal dari perpindahan mata di klip 02.
- **Hadiah atau penetasan.** Pisahkan getaran awal, retakan, lalu nada hasil saat hadiah sudah diberikan. Terapkan pemisahan pecahan dan puncak pada klip 05. Pertahankan hasil saat animasi dilewati, sekalipun bagian dekoratif dipangkas.
- **Eksplorasi.** Ambil pola klip 06 untuk pintu air besar. Dengungkan mekanisme selama bergerak, sisakan celah menjelang penguncian, lalu putar bunyi kait dari posisi pintu. Jika gerak berbalik, jangan putar bunyi terkunci sebelum statusnya benar.

### Uji penerimaan yang disarankan

- Tahan aksi lebih lama dari video lalu batalkan. Dengung harus berhenti dan bunyi hasil tidak muncul.
- Buka area kosong lalu ulangi dengan dua target. Satu pembukaan per area, konfirmasi hanya untuk perubahan sah. Kiriman ulang tidak menghasilkan konfirmasi tambahan.
- Ubah kecepatan animasi. Bunyi gestur mengikuti gerak dan area yang masih aktif tidak hilang hanya karena animasi selesai.
- Ulangi dengan beberapa pemain, musik aktif, mono, headphone dan speaker ponsel. Minta pendengar menyebut kapan aksi dimulai, terkunci, selesai atau batal. Catat bagian yang tertukar.
- Untuk sinkronisasi, bandingkan waktu marker, keputusan gameplay, perintah pemutaran, dan hasil rekaman pada basis waktu yang sama. Catatan video ini belum menguji engine, jaringan, perangkat fisik atau pendengar lain.

## Berkas dan cara memeriksa contoh

[Generator audio](gelombang.mjs) memakai seed 415 dan [encoder PCM di repo](../../scripts/release-wav.mjs). Hasilnya mono, 48 kHz, PCM 16-bit, 432.000 sampel, puncak sampel sekitar −5,19 dBFS dan nol sampel terpotong. Nilai puncak ini diukur pada berkas latihan. Ini bukan target volume untuk seluruh game.

Dari akar repo, perintah pertama memverifikasi data dan kesamaan bagian A/B. Perintah kedua opsional untuk membuat WAV baru tanpa menimpa file yang sudah ada.

```sh
node examples/studi-sfx/gelombang.mjs
node examples/studi-sfx/gelombang.mjs latihan-baru.wav
```

Untuk meneruskan studi pada rekaman sendiri, tersedia [analisis referensi](../../references/reference-analysis.md), [contoh pengaturan waktu per aksi](../../references/vfx-timeline.md), [pembuatan efek dari rekaman dan sintesis](../../references/hybrid-forge.md) dan [uji keterbacaan](../../references/mix-readability.md).

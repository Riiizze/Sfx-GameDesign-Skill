# Protokol uji dengar dan gate v3.0

Tes otomatis membuktikan file, integritas event, serta output audio yang bisa direproduksi. Benchmark di sini menjawab pertanyaan lain: **apakah pemain mengenali hasil gameplay dalam mix nyata?**

1. Tetapkan empat label: **hit, crit, block, miss.** Siapkan versi A dan B dari cue yang sama. Ubah satu ciri (misalnya crit menjadi dua transient), bukan banyak hal sekaligus. Jangan mengubah damage, timing gameplay, atau identitas event supaya cocok dengan bunyi.
2. Samakan level dengan prosedur yang sama untuk A dan B. Matching RMS pada jendela onset adalah pendekatan untuk perbandingan, bukan pengukuran loudness akurat. Dengarkan juga pada volume nyaman; cek apakah tingkat bunyi yang dianggap sama berubah ketika tail lebih panjang.
3. Acak percobaan dan jangan tampilkan jawaban sebelum selesai. Dengar di speaker HP fisik dan headphone, pertama terisolasi, lalu dengan mix yang sama (musik, ambience, cue lain). Jangan campur hasil kondisi.
4. Catat versi WAV, profil mix, perangkat, volume relatif, jumlah pendengar, dan matriks label aktual × tebakan. Target pilot internal: minimal 8 benar dari 10 per kondisi. Itu bukan standar industri atau bukti statistik besar. Catat juga percobaan yang belum selesai.
5. Revisi pasangan yang paling sering tertukar. Untuk hit vs crit, perjelas bentuk transient atau material body dulu; naikkan volume hanya bila fungsinya tetap jelas. Untuk block vs miss, periksa lapisan kontak yang menandai penolakan, bukan sekadar penurunan gain.
6. Jika cue penting gagal meski sudah didesain ulang, kurangi ambience/tail yang menutupinya dan sediakan isyarat visual pendamping. Jangan mengklaim lulus di perangkat yang tidak pernah dipakai.

Tidak ada data tes manusia di paket rilis. Hasil dari kontrol browser otomatis hanya menguji bentuk dan penyimpanan laporan, bukan kualitas pendengaran.

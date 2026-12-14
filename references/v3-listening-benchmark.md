# Listening Benchmark · v2.1

Pakai alat ini sebelum menambah aset. Pertanyaan utama: **pendengar masih bisa mengenali cue ketika mix ramai?** Jalankan file HTML hasil build langsung di browser; semua sampel tersedia offline, tidak ada upload atau telemetri. Pakai aset sendiri atau berizin.

## Build

```sh
node scripts/build-v3-listening.mjs assets/golden/cues.json Listening-Benchmark.html
# Opsional, bandingkan dengan paket kandidat yang terpisah:
node scripts/build-v3-listening.mjs baseline/cues.json Listening-AB.html revisi/cues.json
```

Buat nama keluaran baru. Revision diaktifkan per adegan hanya bila empat cue kelompok lengkap (tidak ada revisi palsu atau fallback diam-diam). Gunakan manifest schemaVersion 1 dan WAV yang lulus checker; maksimum tiga varian/cue, input total 8 MiB. Uji browser menolak cue diam (tidak punya onset) dan cue lebih panjang dari 1,5 detik. Kelompok bawaan: duel (hit/crit/block/miss), puzzle (fokus/konfirmasi/ditolak/hadiah), eksplorasi (rumput/kerikil/kayu/mendarat).

## Protokol pilot

1. Jangan buka pembanding X/Y sebelum uji buta. Tulis model perangkat dan setting volume/aksesibilitas; mulai pada volume nyaman. Gunakan satu kode anonim yang sama per orang untuk sesi berulang, bukan nama.
2. Uji **cue saja**, lalu **mix ramai**. Gunakan headphone dan speaker HP asli, bukan filter HP saja. Buat satu sesi baru setiap kondisi/perangkat; lakukan jeda istirahat. Sesi dengan Simulasi saja tidak dihitung sebagai hasil manusia.
3. Baseline: 10 ronde per kondisi. Dengan revisi lengkap: dua edisi × 10 ronde bercampur acak. Tiap cue muncul 2–3 kali per edisi; pasangan dua edisi memakai cue yang sama dan seed latar sama. Atur seed sendiri bila perlu reproduksi. Pemutaran ulang dicatat; jangan ubah cara tes di antara edisi. Pilihan “Tidak yakin” dicatat sebagai jawaban, bukan dibuang.
4. Ekspor JSON dan matriks CSV. Baris = cue sebenarnya, kolom = tebakan. Identifikasi pasangan tertukar paling sering dan ulangi setelah **satu** perubahan. Contoh: beri crit dua transien rapat, bukan sekadar tambah volume. Gunakan brief pencampuran dan target yang sama sebelum dan sesudah. Pertahankan hasil buruk untuk mencatat regresi.
5. Laporkan jumlah pendengar unik, pengulangan, model/setting alat, kondisi, matriks dan jumlah benar/total per edisi. Target pilot internal: 8/10 pada tiap kondisi speaker HP dan headphone. Satu sesi kecil tidak membuktikan semua pemain dapat membedakannya. Perluas dengan puzzle dan eksplorasi setelah duel.

Level RMS disetarakan pada 120 ms sejak onset (jendela deteksi 2 ms di atas −40 dBFS, suffix pendek diukur dengan durasi 120 ms tetap). Satu target gain bersama memberi headroom, tanpa limiter per cue; cetak ekspor menyertakan target RMS dan hash edisi. Ini proxy level, **bukan** kalibrasi LUFS, SPL, loudness perseptual atau speaker. Mix sintetis memakai pad musik, noise ambience dan dua transien pengganggu; tidak merepresentasikan capture gameplay. Ulangi uji dengan capture mix proyek sebelum rilis.

JSON menyimpan hasil per sesi, hitungan kode pendengar unik dalam tab (sesi tanpa kode tidak membuktikan jumlah orang), tiap jawaban, seed dan kondisi. CSV berisi matriks cue × jawaban per sesi/edisi. Refresh menghapus histori tab, jadi ekspor sebelum tutup. Berkas skor tidak berisi WAV. Builder/QA otomatis hanya membuktikan kontrol, routing pemutaran browser dan perhitungan; **belum ada hasil pendengar atau perangkat fisik**.

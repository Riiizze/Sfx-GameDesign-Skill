# VFX-to-SFX Review Studio · v2.4

Bandingkan rancangan A/B pada video + capture audio lokal. Studio ini alat review, bukan engine playback, pengekstrak sumber audio, atau alat ukur delay speaker.

```sh
node scripts/build-v3-review.mjs Review-Studio.html
```

Buka HTML yang baru dibuat. Tombol **Buka demo duel A/B** memakai dua video sintetis v2, `assets/timeline.example.json`, dan [log demo](../assets/v3-duel.review-log.json). Demo menunjukkan dua rancangan pada gambar sama; A sekitar +165 ms dari keputusan, B dalam satu frame. Tidak ada hasil perangkat atau pendengar. Semua impor diproses di tab lokal, tanpa unggah.

## Baca berdasarkan satu basis waktu

1. **Impor** dua video pendek (≤30 detik, maks. 96 MiB per file) serta cue sheet v1 untuk tiap rancangan. Untuk marker sumber, contoh memakai `atMs`, `beat`, `timing`, `evidence`, dan `contactGuideMs`. Tanpa waktu di cue sheet, tandai frame review manual. MP4 H.264/AAC memerlukan codec browser. Jika track audio tak dapat didekode, ekspor WAV capture sendiri dan pilih **Capture audio alternatif**; waveform memakai WAV tetapi Putar A/B tetap memainkan track bawaan video.
2. **Selaraskan** memakai event referensi atau slate yang sama. Input Video/Audio mulai di = berapa ms titik nol tiap file pada jam review. Nol default hanyalah asumsi, bukan hasil pengukuran. Setel Awal clip rencana dan Speed capture untuk pemetaan perkiraan `awal + waktu clip ÷ speed`. Untuk capture dengan speed berubah, prioritaskan log marker nyata, bukan peta kecepatan konstan. Kecepatan preview 0,5–2× tidak mengubah waktu capture atau log.
3. **Tandai** Wind-up → Release → Contact → Decay setelah seek dan jeda. Browser yang mendukung callback video mencatat waktu frame yang ditampilkan bila dekat posisi seek (≤60 ms); jika tidak, tandanya perkiraan cursor. Ini bukan akses semua PTS atau frame stepping akurat untuk VFR. Pakai probe frame bila membutuhkan batas frame sebelum/sesudah yang tepat.
4. **Impor log** yang jamnya sudah cocok dengan capture. Log tanpa pemetaan waktu yang diketahui belum dapat membuktikan sinkron. Validasi hasil sah per identitas, baca indikator candidate onset dan cek waveform. Jendela uji nominal −25/+240 ms; ambang input RMS 2 ms default −36 dBFS, rentang yang berjarak ≤20 ms digabung. Onset tanpa pasangan bisa berupa gesture atau residu. Lebih dari satu pasangan masuk akal = ambigu, bukan simpan hasil terdekat sebagai fakta. Gunakan track SFX terpisah bila musik menutupi transien; periksa event lewat video/log, tidak dari detektor.
5. **Ekspor** timing CSV dan laporan JSON. Rencana, timestamp frame manual, hasil log, onset terukur, dan offset file dipisah. `deviceOutputLatencyMs:null` karena belum diukur. Ukur delay output perangkat secara terpisah dengan loopback fisik/rekaman referensi yang punya timebase sah.

## Event log fixture

```json
{"reviewLogVersion":1,"clock":"ms dari slate capture",
 "events":[
  {"kind":"marker","atMs":300,"sourceId":"p1","castId":"c1","marker":"Cast"},
  {"kind":"result","atMs":500,"sourceId":"p1","castId":"c1","hitIndex":0,"targetId":"p2","authority":"predicted","outcome":"hit"},
  {"kind":"result","atMs":516.67,"sourceId":"p1","castId":"c1","hitIndex":0,"targetId":"p2","authority":"confirmed","outcome":"block"}
 ]}
```

Event diurutkan menurut `atMs` (waktu log yang sudah diselaraskan, bukan waktu clip). `sourceId` + `castId` wajib pada tiap event. `kind` = marker, speed (dengan `speed` ≥0), result, cancel atau close. Pemetaan ID prediksi lokal dan konfirmasi server dilakukan sebelum ekspor. Pilih `authority: confirmed` hanya untuk event sah yang benar-benar menyebabkan hasil; jangan menebak dari kilau atau jaringan belum stabil. Router membuang hasil prediksi dan echo, membuang event hasil setelah cancel/close, tetap menyimpan kontak ke dua target/ordinal berbeda. `reviewLogVersion:1` perlu adapter kecil bila sumber log proyek memakai skema lain. Impor tidak membuat proyek berubah atau suara impact dipicu.

Uji Node meliputi cancel, dua hit dan dua target, prediksi berubah menjadi block, echo, dan event pada speed berbeda. Chromium memverifikasi buka demo, hasil decode waveform, seek/mark, pemutaran dengan 2×, dan ekspor. Bukti otomatis ≠ uji dengar fisik.

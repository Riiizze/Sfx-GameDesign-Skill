# v2.5 · Runtime Integration Lab

Pakai satu [cue sheet](../assets/runtime-v25/runtime-cues-v25.json) untuk menguji **siapa pemilik bunyi, dari mana bunyi datang, dan kapan bunyi tidak boleh muncul**. Ini kelanjutan [demo dasar v1.8](engine-adapters.md). Tidak perlu membuka atau mengubah proyek game.

## Dengarkan dan ulangi

Buka [preview HTML offline](../assets/runtime-v25/audition-v25.html) di browser, mulai dengan volume rendah, lalu pilih **Putar skenario**. Ada tombol **Stop** dan **Simpan WAV uji** (stereo 48 kHz). Tidak ada koneksi jaringan atau input mikrofon. Log tabel menunjukkan apa yang dijadwalkan, bukan bukti sampai ke speaker.

Untuk uji di engine terpisah, mulai dari akar skill:

```sh
node scripts/check-cue-pack.mjs assets/runtime-v25/runtime-cues-v25.json --rendered
cd assets/runtime-v25
godot --path .
python panda-runtime-v25.py
```

Panda memakai perangkat audio default saat dijalankan langsung. Verifikasi otomatis dapat dijalankan di Linux dengan CLI Godot, Python 3.10+, Panda3D 1.10.16 dengan backend **wave** OpenAL Soft, serta Python Playwright dan Chromium yang kompatibel. Pilih nama folder baru untuk menyimpan hasil:

```sh
python verify-runtime-v25.py --godot godot --chromium /path/to/chromium --save hasil-baru
```

Tanpa `--chromium`, Playwright memakai Chromium yang sudah dimilikinya. Penguji tidak mengunduh dependensi atau browser. Tanpa `--save` ia membersihkan salinan uji dan WAV setelah mencetak laporan. Untuk merakit ulang preview sendiri, jalankan `python build-web-v25.py preview-baru.html`; pembuat HTML juga menolak menimpa file.

## Yang harus terdengar

| Waktu (ms) | Peristiwa | Hasil |
|---:|---|---|
| 200 | `Swing` lokal; marker yang sama tiba lagi | Satu whoosh di kiri |
| 520, 600 | Prediksi hit dan kilat dekoratif | Tidak ada impact |
| 920, 950, 980 | Hit sah kanan; paket ulang; block konflik untuk kontak yang sama | Satu hit di kanan |
| 1460, 1930 | Kontak pada target kiri dengan ordinal yang sama; kontak kiri berikutnya dengan ordinal baru | Dua hit terpisah, kiri |
| 2460 | Primary block belum siap | Fallback block, kanan |
| 2990, 3100 | Primary siap; hasil lama dikirim ulang | Tidak ada suara susulan |
| 3600 | Konfirmasi UI saat bus UI mute | Senyap |
| 3950 | Block baru saat UI masih mute | Primary block tetap terdengar di dunia, kanan |
| 4540 | UI sudah unmute; konfirmasi lama dikirim ulang | Senyap |
| 5060 | Konfirmasi UI dari transaksi baru | Satu bunyi UI di tengah |
| 5600, 5850 | Cast ditutup; paket hasil telat | Tidak ada impact baru |

Kasus kedua benar-benar tidak membawa berkas primary block: di 3950 yang terdengar **fallback** lagi, bukan primary. Lima WAV bawaan berasal dari Forge sintetis asli, lengkap dengan hak dan hash di cue sheet. Varian fallback mengomunikasikan **block**, bukan beep umum atau hit.

## Pindahkan kontrak, bukan timer

- **Pilih pemilik playback.** Gunakan marker hanya untuk cue gerak. Hasil berasal dari resolusi gameplay resmi; nilai `authority: final` hanyalah data contoh, bukan bukti asal yang boleh ditentukan klien. Jangan mengirim hasil dari VFX dekoratif, callback animasi, dan jalur gameplay sekaligus.
- **Konsumsi identitas logis** sebelum keputusan memutar. Untuk kontak: `castId + hitIndex + targetId` per pendengar, indeks mulai dari nol. ID cast juga harus unik antar-sumber dan sesi. Untuk gesture: `castId + marker`; untuk UI: ID transaksi. Variasi, fallback, mute, dan pengiriman ulang tidak menambah satu playback. Di luar fixture, beri masa hidup dan batas ukuran pada cache identitas; penutupan cast tidak boleh membuka jalan bagi paket usang.
- **Kelola resource.** Bedakan belum tahu, pending, siap, dan gagal. Kalau cue inti belum siap, gunakan fallback yang sudah siap dan bermakna sama; jika keduanya gagal, jangan menunggu dan mendadak memutar suara lama. Beri padanan visual untuk hasil penting. Pertahankan state UI dan gameplay walaupun audio tidak ada. Pembatalan dan mute bus harus membersihkan suara yang masih berjalan; jangan memunculkan ulang hasil yang lewat.
- **Gunakan posisi dan bus sesuai fungsi.** Posisi kamera diuji tetap (kiri/kanan); UI nonposisional. Uji rotasi kamera, gerak emitter, x/y/z, rolloff, aksesibilitas dan beban aktual secara terpisah. Jangan menumpuk panner manual dengan audio 3D engine.

## Backend dan batas pembuktian

| Target | Bukti |
|---|---|
| Godot 4.x | Proyek lokal asli; posisi lewat `AudioStreamPlayer3D`, UI lewat player 2D. Bus rekam [AudioEffectCapture](https://docs.godotengine.org/en/stable/classes/class_audioeffectcapture.html). |
| Panda3D 1.10 | [AudioManager](https://docs.panda3d.org/1.10/python/reference/panda3d.core.AudioManager) menjadwalkan voice native, driver wave OpenAL menangkap mix. |
| Browser Chromium | Runtime Web Audio baru: [StereoPannerNode](https://developer.mozilla.org/en-US/docs/Web/API/StereoPannerNode) dan [OfflineAudioContext](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext). Kontrol di viewport 390 px dan ekspor WAV juga diuji otomatis. Ini target browser, bukan engine Unity atau Roblox. |
| Roblox, Unity, Unreal | [Contoh adapter v1.8](engine-adapters.md) belum dikompilasi/dijalankan di engine masing-masing. Belum dapat status runtime; tidak ada perubahan proyek. |

Bukti numerik ada di [verification-v25.json](../assets/runtime-v25/verification-v25.json). Alat membandingkan urutan cue dengan oracle terpisah, bentuk energi (bin 10 ms, cosine ≥0,78, toleransi geser ±120 ms), dan energi stereo per cue. Lima jendela senyap menolak amplitudo lebih dari lima unit PCM16 untuk menoleransi dither. Ukuran ini membantu mendeteksi bunyi ekstra, jalur salah dan substitusi resource; **bukan** batas latensi gameplay. Pemutaran nyata di speaker, masking, latensi perangkat/jaringan, dan konsumsi CPU pada HP belum diuji.

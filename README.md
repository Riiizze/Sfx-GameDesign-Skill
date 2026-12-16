# Game SFX Design v4.0.0

Skill lintas genre dan engine untuk merancang, membuat, menyinkronkan, dan menguji efek suara gameplay. [SKILL.md](SKILL.md) adalah entry point di akar repo.

## Buat suara dari video

Di Codex, panggil skill dengan contoh berikut.

> $game-sfx-design Buat SFX dari video portal.mp4, mulai pada detik 2 sampai 9. Sinkronkan saat portal terbuka. Berikan MP4, WAV per cue dan empat track untuk Audacity.

Untuk menjalankan sendiri dari akar repo, gunakan Node.js 20+, Python 3.10+ dengan NumPy, serta FFmpeg dan FFprobe dengan dukungan libx264 dan AAC.

```sh
node scripts/vfx-sfx.mjs assets/reference-lab/duel-A.mp4 --out output-v4/duel --style storm
```

Putar `preview.mp4`, lalu buka `stems/audacity.lof` di Audacity. Gunakan `--audacity` untuk menyimpan sesi AUP3 langsung bila Audacity sudah siap. [Panduan v4](references/vfx-to-sfx.md) mencakup pemasangan, deteksi otomatis, koreksi timing, foley dan pengujian. Render dilakukan lokal tanpa mengambil suara bawaan video.

## Update lewat Git

Dari checkout repo yang sudah dipakai Antigravity:

```sh
git pull --ff-only origin main
```

Jika Git menolak karena perubahan lokal atau riwayat bercabang, simpan perubahanmu dulu. Pastikan folder checkout tersebut masih terdaftar sebagai sumber skill, lalu buka sesi Antigravity baru dan panggil `/game-sfx-design`. Periksa versi di `SKILL.md` pada folder yang aktif. [Dokumentasi skill Antigravity](https://antigravity.google/docs/skills/).

## Coba v3

- Buka [Listening Benchmark](Listening-Benchmark-v3.html) secara lokal untuk uji buta, perbandingan A/B, dan ekspor hasil.
- Buka [Review Studio](Review-Studio-v3.html) secara lokal untuk waveform, footage, cue sheet, dan event log.
- [Prioritas SFX dan sumber aset legal](references/priority-sfx-sources.md) tetap tersedia.
- [Hybrid Forge](references/hybrid-forge.md), [Mix & Readability](references/mix-readability.md), [Asset Catalog](references/release-catalog.md), dan [tiga demo Production Suite](assets/production-v30/index.html).
- [Riwayat versi](CHANGELOG.md) dan [hasil serta batas verifikasi](VERIFICATION.md).

Dari akar repo jalankan `node --test tests/*.test.mjs`. Buka file HTML dari checkout, bukan dari tampilan kode pada GitHub. Tidak ada file game produksi atau data pemain di repo ini.

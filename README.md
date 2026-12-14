# Game SFX Design v3.0.0

Skill lintas genre dan engine untuk merancang, membuat, menyinkronkan, dan menguji efek suara gameplay. [SKILL.md](SKILL.md) adalah entry point di akar repo.

## Update lewat Git

Dari checkout repo yang sudah dipakai Antigravity:

```sh
git pull --ff-only origin main
```

Perintah itu hanya melakukan fast-forward; jika Git menolak karena perubahan lokal atau riwayat bercabang, simpan perubahanmu dulu. Pastikan folder checkout tersebut masih terdaftar sebagai sumber skill, lalu buka sesi Antigravity baru dan panggil `/game-sfx-design`. Judul di `SKILL.md` harus menunjukkan v3.0.0. [Dokumentasi skill Antigravity](https://antigravity.google/docs/skills/).

## Coba v3

- Buka [Listening Benchmark](Listening-Benchmark-v3.html) secara lokal untuk uji buta, perbandingan A/B, dan ekspor hasil.
- Buka [Review Studio](Review-Studio-v3.html) secara lokal untuk waveform, footage, cue sheet, dan event log.
- [Prioritas SFX dan sumber aset legal](references/priority-sfx-sources.md) tetap tersedia.
- [Hybrid Forge](references/hybrid-forge.md), [Mix & Readability](references/mix-readability.md), [Asset Catalog](references/release-catalog.md), dan [tiga demo Production Suite](assets/production-v30/index.html).
- [Riwayat versi](CHANGELOG.md) dan [hasil serta batas verifikasi](VERIFICATION.md).

Dari akar repo jalankan `node --test tests/*.test.mjs`. Buka file HTML dari checkout, bukan dari tampilan kode pada GitHub. Tidak ada file game produksi atau data pemain di repo ini.

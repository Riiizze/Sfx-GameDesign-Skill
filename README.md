# Game SFX Design v2.0.0

Skill lintas engine untuk merancang, membuat, dan menguji efek suara game: combat, sinkronisasi VFX, UI, foley, ambience, dan spatial mix.

- [SKILL.md](SKILL.md): panduan utama dan referensi.
- [Prioritas SFX & sumber aset legal](references/priority-sfx-sources.md): hierarki cue game umum (Tier 1–3), perbandingan lisensi pustaka gratis/CC0, generator prosedural, dan referensi studi.
- [Audition Lab](Game-SFX-Audition-Lab.html): unduh lalu buka secara lokal untuk A/B, mono, dan uji buta.
- [Contoh dan verifikasi](references/verification.md): berisi batas pengujian dan langkah untuk mengulang tes.
- [WAV asli hasil sintesis dan cue sheet](assets/golden/): 19 jenis cue, tiga varian per jenis.

## Pasang atau perbarui di Google Antigravity

1. Di GitHub, pilih **Code → Download ZIP**, lalu ekstrak.
2. Ubah nama folder hasil ekstrak (mis. `Sfx-GameDesign-Skill-main`) menjadi `game-sfx-design`. Pindahkan **folder itu beserta isinya**, sehingga `SKILL.md` langsung berada di dalam `game-sfx-design`, ke salah satu lokasi:
   - **Untuk semua workspace di Windows:** `%USERPROFILE%\.gemini\config\skills\game-sfx-design\`
   - **Hanya untuk satu proyek:** `<workspace>/.agents/skills/game-sfx-design/`
3. Jika sudah ada versi lama, cadangkan di luar folder skills sebelum menggantinya. Buka sesi baru dan minta Antigravity menggunakan skill `game-sfx-design`. Pastikan judul SKILL.md menunjukkan v2.0.0.

Lihat [dokumentasi Agent Skills Antigravity](https://antigravity.google/docs/skills/). Download ZIP atau checkout repo tidak otomatis menyinkronkan versi yang sudah terpasang.

## Verifikasi

Dari folder yang memuat `SKILL.md`, jalankan `node --test tests/*.test.mjs`. Lihat [catatan verifikasi](references/verification.md) untuk contoh engine, dependensi opsional, dan batas pengujian.

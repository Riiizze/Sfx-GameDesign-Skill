# Prioritas SFX Game Umum, Sumber Aset Legal, dan Referensi Studi

Dokumen ini memetakan **daftar SFX paling krusial yang diprioritaskan** saat membangun game secara umum (lintas genre: Action, Platformer, RPG, Puzzle, Casual, maupun Roblox/Unity/Godot/Unreal), lengkap dengan **anatomi bentuk bunyi** sesuai [SKILL.md](../SKILL.md), **sumber aset gratis & legal**, **generator prosedural**, serta **referensi video YouTube terverifikasi**.

> [!IMPORTANT]
> **Aturan Hak Pakai (`game-sfx-design`):** Referensi YouTube dan rekaman gameplay komersial hanya digunakan untuk **mempelajari pola ritme, lapisan bunyi (layering), dan fungsi informasi** — **jangan pernah** mengekstrak atau mengambil audio dari video referensi untuk dimasukkan ke proyek game. Gunakan pustaka **CC0**, bundel **Royalty-Free resmi**, rekaman sendiri, atau **sintesis prosedural** (seperti Forge Lab & ChipTone), lalu catat sumber lisensi tiap lapisan aset.

---

## 1. Hierarki Prioritas SFX Game Umum

Pemain membutuhkan audio untuk menjawab tiga hal secara instan: **apa yang terjadi, kapan terjadi, dan dari mana asalnya**. Saat anggaran waktu terbatas atau jumlah *voice* audio padat, utamakan bunyi yang **menyatakan hasil gameplay sah (outcome)** di atas bunyi dekoratif.

```mermaid
flowchart TD
    A["Mulai Produksi SFX Game"] --> B["Tier 1: Core Feedback & Outcome (Wajib di Prototype)"]
    B --> C["Tier 2: Game State, Transisi & Movement (Wajib di Vertical Slice)"]
    C --> D["Tier 3: Spatial Bed, Ambience & Variasi Polish (Tahap Beta / Release)"]

    B --- B1["UI Click / Confirm / Error"]
    B --- B2["Hit / Crit / Block / Miss"]
    B --- B3["Pickup / Reward Dasar"]

    C --- C1["Game Over / KO / Defeat"]
    C --- C2["Victory / Level Up / Stage Clear"]
    C --- C3["Jump / Landing / Footsteps"]

    D --- D1["Ambience Loop Zona"]
    D --- D2["Foley Sekunder & Rare Stingers"]
```

### Tier 1 — Core Gameplay Outcome & UI Inti (Prioritas Tertinggi)

Tanpa SFX di Tier 1, interaksi game terasa tumpul atau tidak responsif.

| Kategori | Nama Cue | Fungsi bagi Pemain | Anatomi Bentuk Bunyi (Kisaran Awal\*) | Kesalahan Umum yang Harus Dihindari | Contoh Master Sintetis Bawaan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **UI** | `ui_confirm` (Click / OK) | Memastikan tombol/aksi diterima satu kali per transaksi | Klik mikro bersih + 2 nada naik singkat (`40–120 ms`), **0% sub-bass** | Ekor panjang yang bertumpuk saat klik cepat; memutar ulang saat animasi popup tutup | [ui_confirm_01.wav](../assets/golden/wav/ui_confirm_01.wav) |
| **UI** | `ui_error` (Invalid / Locked) | Memberi tahu aksi ditolak atau resource kurang | Ketukan tumpul + 2 nada turun / interval disonan pendek (`80–180 ms`) | Memakai bunyi klik biasa sehingga pemain mengira tombol rusak | [ui_error_01.wav](../assets/golden/wav/ui_error_01.wav) |
| **UI** | `ui_focus` (Hover / Move) | Penanda perpindahan fokus kursor atau slot | Satu ketuk sangat halus (`15–50 ms`), dibatasi interval minimum ~`80 ms` | Terlalu keras/nyaring sehingga melelahkan saat navigasi cepat | [ui_focus_01.wav](../assets/golden/wav/ui_focus_01.wav) |
| **Combat** | `hit` (Normal Hit) | Konfirmasi kontak damage masuk ke target sah | Transient crack tajam (`5–30 ms`) → body padat turun cepat (`40–150 ms`) → residu kering (`~275 ms`) | Memicu `hit` dari *flash* animasi padahal serangan meleset | [hit_01.wav](../assets/golden/wav/hit_01.wav) |
| **Combat** | `crit` (Critical / Heavy) | Membedakan serangan kritikal dari hit biasa | Kontak awal + aksen retak kedua singkat (`~42–57 ms` kemudian) + serpihan terang (`~360 ms`) | Hanya menaikkan volume `hit` normal tanpa mengubah bentuk/material bunyi | [crit_01.wav](../assets/golden/wav/crit_01.wav) / [heavy_hit_01.wav](../assets/golden/wav/heavy_hit_01.wav) |
| **Combat** | `block` / `parry` | Menyatakan serangan ditahan / tidak tembus HP | Henti mendadak + resonansi pelat/logam tak harmonis (`399–1841 Hz`), minim sub-bass | Decay bass panjang yang terbaca sebagai damage | [block_01.wav](../assets/golden/wav/block_01.wav) / [parry_01.wav](../assets/golden/wav/parry_01.wav) |
| **Combat** | `miss` / `whoosh` | Umpan balik ayunan/aksi tanpa kontak target | Hembusan udara di sumber serangan (`240–330 ms`), **tanpa lapisan kontak** | Tetap memutar bunyi benturan saat serangan tidak mengenai target | [miss_01.wav](../assets/golden/wav/miss_01.wav) / [whoosh_01.wav](../assets/golden/wav/whoosh_01.wav) |
| **Reward** | `pickup` / `ui_reward` | Konfirmasi item, koin, atau hadiah berhasil diambil | Transient petik/pop cepat + 2–3 nada konsonan naik + embusan tipis (`150–450 ms`) | Menggabungkan `ui_confirm` + `ui_reward` sekaligus pada satu transaksi klaim | [ui_reward_01.wav](../assets/golden/wav/ui_reward_01.wav) |

*\*Catatan: Angka durasi dan frekuensi adalah kisaran awal dari [resep combat](combat-sound-recipes.md) dan [Forge Lab](forge-lab.md), bukan aturan universal untuk semua genre.*

---

### Tier 2 — Game State (Game Over, Victory, KO) & Movement Dasar

Tier 2 memberi penanda transisi status permainan (menang/kalah/bahaya) dan bobot pijakan karakter di dunia game.

| Kategori | Nama Cue | Karakteristik & Resep Desain | Sumber Rekomendasi Tercepat |
| :--- | :--- | :--- | :--- |
| **State** | `ko` (Death / Defeat Fisik) | Benturan jatuh berat → pitch turun lebih panjang → residu serpihan mengendap (`~880 ms`). **Menggantikan** `hit`/`crit` terakhir bila satu outcome. | Bawaan: [ko_01.wav](../assets/golden/wav/ko_01.wav) atau **Sonniss GDC** |
| **State** | `game_over` (Layar Kalah) | Motif 3–4 nada menurun (*descending minor / detuned*), tempo melambat (`1.2–3.0 s`), diikuti *ducking* atau berhentinya BGM aktif. | **OpenGameArt (`CC0`)**, **Kenney Music Jingles**, atau **ChipTone / DAW** |
| **State** | `victory` / `stage_clear` | Fanfare singkat naik (*ascending major / fifth interval*), karakter cerah (`1.5–3.5 s`), jelas terpisah dari `pickup` biasa. | **Kenney Music Jingles (`CC0`)** atau **Freesound (Filter `CC0`)** |
| **State** | `low_hp_warning` / `timer_tick` | Pulsa ritmis mid-range yang jelas di speaker HP kecil, wajib disertai padanan visual ([aksesibilitas](qa-performance.md)) dan berhenti saat pause/selesai. | **Kenney UI/Sci-Fi Audio (`CC0`)** atau **jsfxr** |
| **Movement** | `jump` & `landing` | `jump`: *swipe/spring* naik ringan saat lepas landas. `landing`: kontak kaki + residu permukaan singkat (`<200 ms` agar tidak menutupi langkah berikutnya). | Bawaan (`landing`): [landing_01.wav](../assets/golden/wav/landing_01.wav) |
| **Movement** | `footsteps` (Per Material) | Minimal **3–5 varian** per permukaan (rumput, kerikil, kayu) tanpa pengulangan beruntun; dipicu kontak animasi, bukan timer lepas. | Bawaan: [step_grass_01.wav](../assets/golden/wav/step_grass_01.wav), [step_gravel_01.wav](../assets/golden/wav/step_gravel_01.wav), [step_wood_01.wav](../assets/golden/wav/step_wood_01.wav) |
| **UI** | `menu_open` / `pause` | *Whoosh* lembut atau *filter sweep* singkat + peredaman (*ducking / low-pass*) bus dunia game. | **Kenney Interface Sounds (`CC0`)** |

---

### Tier 3 — Ambience, Foley Sekunder & Variasi Elemen

Ditambahkan setelah Tier 1 dan Tier 2 lulus uji mono dan tumpukan (*polyphony*):

- **Ambience Bed (`ambience_*`):** Loop mulus tanpa lompatan sampel di titik sambung (mis. [ambience_forest_01.wav](../assets/golden/wav/ambience_forest_01.wav) berdurasi 6 detik), dipisah dari *one-shot* kejadian langka (burung, petir, mesin) agar tidak terdengar berulang setiap putaran loop.
- **Variasi Material Combat:** Pertahankan kontak awal dan panjang `hit` (`275 ms`), lalu ubah ekor material pascakontak — misalnya pecahan getas es ([hit_ice_01.wav](../assets/golden/wav/hit_ice_01.wav)) atau pulsa elektronik ([hit_pulse_01.wav](../assets/golden/wav/hit_pulse_01.wav)).

---

## 2. Pustaka Aset SFX Gratis & Ketentuan Lisensinya

Periksa lisensi per file sebelum mengemas aset ke dalam repositori terbuka atau rilis komersial:

| Situs / Pustaka | Tautan Resmi | Lisensi Utama | Wajib Atribusi? | Terbaik Untuk Kategori SFX Apa? | Batasan Penting |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Kenney Audio Packs** | https://kenney.nl/assets/category:Audio | **CC0 (Public Domain)** | **Tidak** | **UI Click/Hover**, Impact dasar, RPG, Sci-Fi, Casino/Card, **Music Jingles (Game Over / Win)** | Paling aman dan konsisten untuk prototipe maupun rilis komersial; tersedia dalam OGG/WAV. |
| **Sonniss GDC Game Audio Bundles** | https://gdc.sonniss.com/ (arsip: https://sonniss.com/gameaudiogdc) | **Royalty-Free Komersial Seumur Hidup** | **Tidak** | **Combat Hit & Impact kelas studio**, ledakan, logam, foley realistis, ambience | Bebas untuk jumlah proyek tak terbatas; dilarang menjual/mendistribusikan ulang file mentah atau melatih model AI/ML. |
| **Freesound.org** | https://freesound.org/ | Campuran (**wajib filter `CC0`**) | **Tidak** (khusus `CC0`) | Foley organik spesifik, stinger **Game Over / Victory** orkestra, objek unik | Selalu centang filter **Creative Commons 0** jika tidak ingin kewajiban atribusi `CC-BY` atau larangan komersial `CC-BY-NC`. |
| **OpenGameArt.org** | https://opengameart.org/art-search-advanced?field_art_type_tid%5B%5D=13 | Campuran (`CC0`, `CC-BY`, `GPL`) | Sesuai label (utamakan **CC0**) | Paket retro/indie satu tema (**Start + Pickup + Hit + Game Over**) | Periksa lisensi tiap unggahan; hindari `GPL` bila proyek memakai kode tertutup. |
| **Pixabay Sound Effects** | https://pixabay.com/sound-effects/ | **Pixabay Content License** | **Tidak** | Stinger **Game Over**, fanfare menang, UI pop kasual | Bebas dipakai di dalam game komersial, tetapi dilarang mendistribusikan ulang file audio mentah sebagai *sound pack* mandiri. |
| **Zapsplat** | https://www.zapsplat.com/ | **Zapsplat Standard License** | **Ya** (akun Gratis) | Variasi UI modern, kartun, mobile casual | Akun gratis wajib mencantumkan kredit Zapsplat dan umumnya berformat MP3 (WAV tanpa atribusi memerlukan tier Gold). |

> [!TIP]
> **Kombinasi "Starter Kit" Paling Aman untuk Proyek Baru:**
> 1. Ambil **UI Click, Switch, Hover, & Jingles (Victory / Game Over)** dari **Kenney (`CC0`)**.
> 2. Buat atau ambil **Combat Hit, Crit, Block, Miss, & Footsteps** dari **Forge Lab** (`scripts/forge-sfx.mjs`) atau **Sonniss GDC Archive**.
> 3. Tambahkan efek spesifik dari **Freesound.org** dengan filter **`Creative Commons 0`**, lalu simpan catatan asal file di manifest proyek.

---

## 3. Generator SFX Prosedural Gratis (Bebas Hak Cipta)

1. **Forge Lab (`game-sfx-design` — Bawaan Skill Ini):**
   - Sintesis prosedural deterministik via `node scripts/forge-sfx.mjs --out <folder-baru> --seed 1701 --variants 3` (`PCM 16-bit 48 kHz mono`, 19 cue × 3 varian).
   - Evaluasi A/B, mono fold-down, dan uji buta 10 ronde tersedia langsung di [Game-SFX-Audition-Lab.html](../Game-SFX-Audition-Lab.html) dan reel [showcase.wav](../assets/golden/preview/showcase.wav).
2. **ChipTone (SFB Games):** https://sfbgames.itch.io/chiptone — Keluaran berlisensi **CC0**; cocok untuk UI blip, pickup, power-up, dan motif pendek *Game Over* / *Victory*.
3. **jsfxr:** https://sfxr.me/ — Generator Web Audio ringan untuk prototipe cepat (*Pickup/Coin*, *Laser*, *Explosion*, *Powerup*, *Hit/Hurt*, *Jump*, *Blip/Select*).
4. **LabChirp:** https://labbed.net/software/labchirp/ — Generator 8-channel di Windows dengan fitur *batch variation export* untuk merancang layer sintetis yang lebih tebal dari chiptune 1-oscillator.

---

## 4. Referensi Video YouTube Terverifikasi (Untuk Studi & Breakdown)

Gunakan video berikut untuk mempelajari teknik *layering*, pembedaan kontur UI, dan psikologi feedback (lihat juga panduan [analisis referensi](reference-analysis.md)):

### A. UI Sound Design (Click, Hover, Confirm, Menu)
- **Video Game Sound Design Tutorial - User Interface Sounds** (*TREGENZA // Composer x Sound Designer*): https://www.youtube.com/watch?v=0Ljf3KKhi6g — Merancang keluarga bunyi UI (navigate, select, back, error) yang kohesif dan tidak melelahkan.
- **How to make UI sounds for Games** (*Gravity Sound*): https://www.youtube.com/watch?v=mq1kWnOVoAk — Pembentukan transient singkat dan arah pitch naik/turun untuk konfirmasi vs pembatalan.
- **How to Use JRPG UI Sound Effects | Demo with Game Examples & Sound Design Tips** (*WOW Sound*): https://www.youtube.com/watch?v=yTsKxahxD8c — Studi penempatan bunyi hover, equip, save, dan transisi menu pada layar permainan.

### B. Combat Hit, Punch & Impact Layering (Transient + Body + Weight)
- **Making a powerful punch sound from scratch || Waveform** (*Marshall McGee*): https://www.youtube.com/watch?v=vGM7dFFfmJ4 — Anatomi foley pukulan/hit dari nol (transient snap + daging/body + bobot low-end).
- **Video Game Sound Design Tutorial - Making Bassy Impacts** (*Akash Thakkar*): https://www.youtube.com/watch?v=SxWIIqZJoI8 — Menjaga bobot benturan berat tanpa membuat mix keruh.
- **Make Better Sound Design, Faster | The HMLS Technique** (*Akash Thakkar*): https://www.youtube.com/watch?v=g1utgjEgcxM — Pembagian spektrum *High, Mid, Low, Sub (HMLS)* agar impact tetap terbaca di speaker kecil maupun headphone.
- **How To Make Modern Gun Sound Effects For Film & Video Games Part 2** (*Aftertouch Audio*): https://www.youtube.com/watch?v=zoiicofPPPU — Penyusunan transient mekanis, punch midrange, dan ekor ruang.

### C. Game Over, Victory Fanfare & Reward Feedback
- **How to make a "Game Over" theme. | Vasq Co. Music** (*Another Banger*): https://www.youtube.com/watch?v=TMdh-b6Xm9o — Penyusunan motif pendek *Game Over* yang langsung menyampaikan status gagal secara ringkas.
- **On Victory Fanfare In Video Games** (*NintendoCapriSun*): https://www.youtube.com/watch?v=HhTY4v8anus — Analisis mengapa fanfare kemenangan dan stage-clear memberi kepuasan instan.
- **Winning Sound Effects And Jingles (Fanfare, Ta-Da, Cha-Ching)** (*TunePocket*): https://www.youtube.com/watch?v=bAjJLvmX6RM — Perbandingan karakter stinger reward, koin, dan kemenangan untuk game kasual/arcade.
- **Victory Sound Effects** (*All Sounds*): https://www.youtube.com/watch?v=CAJvC5xrH2Q — Referensi perbandingan durasi stinger kemenangan pendek.

### D. Footsteps, Movement & Alur Kerja Indie Game Audio
- **Video Game Sound Design Tutorial - Footsteps!** (*TREGENZA // Composer x Sound Designer*): https://www.youtube.com/watch?v=KHMfVYMhMpg — Variasi tekstur permukaan pijakan dan pencegahan *machine-gun effect*.
- **Video Game Sound Design 101 with Marshall McGee** (*Native Instruments*): https://www.youtube.com/watch?v=2EkZjppztyo — Gambaran alur kerja desain SFX game dari referensi visual hingga variasi siap integrasi.
- **Beginner’s Guide to Game Audio from a Sound Design Expert!** (*GameDev.tv*): https://www.youtube.com/watch?v=TjRZ3897xI4 — Dasar prioritas aset audio dan alur integrasi untuk proyek game indie.

---

## 5. Checklist Sebelum Integrasi ke Engine

1. **Siapkan ≥ 3 Varian untuk Cue Berfrekuensi Tinggi:** Gunakan minimal tiga varian (`_01`, `_02`, `_03`) dengan bobot setara pada `hit`, `whoosh`, dan `footsteps`, serta cegah varian yang sama terputar dua kali beruntun.
2. **Pisahkan Gesture dari Outcome:** Animasi memicu gesture/foley (`whoosh`, `step_*`); hanya hasil gameplay yang sah memicu outcome (`hit`, `crit`, `block`, `ko`, `ui_confirm`, `game_over`).
3. **Verifikasi Mono & Pemeriksa Pack:** Jalankan `node scripts/check-cue-pack.mjs <cue-sheet.json> --rendered` untuk validasi PCM/kontrak dan uji pendengaran mono di [Game-SFX-Audition-Lab.html](../Game-SFX-Audition-Lab.html) (target uji buta ≥ 8/10 tanpa `miss` terbaca sebagai `hit`).
4. **Standar Master File:** Gunakan **WAV PCM 16-bit, 48 kHz** (mono untuk *positional one-shot* 3D) dan sisakan *headroom* (mis. puncak `-4.5` s.d. `-6 dBFS`), bukan menormalisasi semua cue ke `0 dBFS`.

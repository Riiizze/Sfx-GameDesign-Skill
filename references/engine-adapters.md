# v1.8 · Satu cue sheet, beberapa engine

Gunakan [Signal Yard](../assets/engine-demo/cues.json) untuk memeriksa integrasi tanpa menyentuh game. Empat WAV dari Forge (varian `_01`), satu jadwal input, dan satu daftar hasil ada dalam satu folder. Contoh sengaja memakai satu varian per cue supaya hasil antarmesin bisa dibandingkan. Jangan menganggap empat bunyi ini cukup untuk produksi.

## Coba dulu

Jalankan dari **folder skill**. Langkah pertama hanya membutuhkan Node, langkah kedua hanya Godot. Untuk mendengar hasil gunakan volume kecil lebih dulu.

```sh
node scripts/check-cue-pack.mjs assets/engine-demo/cues.json --rendered
cd assets/engine-demo
godot --path .
```

Untuk membandingkan dengan Panda3D, gunakan Python 3.10+ dalam virtual environment kosong. Jika perlu, pasang paket resmi `panda3d==1.10.16` di environment tersebut. Mulai dari folder `assets/engine-demo`:

```sh
python panda_demo.py
python verify.py --godot godot --save hasil-baru
```

- Perintah pertama memakai perangkat audio default. Perintah kedua perlu kedua engine dan backend **wave** OpenAL Soft. Pilih nama folder keluaran yang belum ada. Tanpa `--save`, file rekaman dibuang setelah pengujian.
- `godot` bisa diganti dengan path executable Godot CLI. Pada Windows gunakan executable **console** Godot. Verifikasi otomatis paket ini dijalankan di Linux, bukan Windows. Jika backend **wave** tidak tersedia, nyatakan tes capture belum jalan; jangan mengganti buktinya dengan file sumber.
- [Hasil yang sudah diukur](../assets/engine-demo/verification.json) menyimpan versi, hash input, urutan cue, jumlah frame, sample peak, dan pemeriksaan sinyal. Godot 4.7.2 dan Panda3D 1.10.16 masing-masing menghasilkan audio stereo nonhening 48 kHz, lima cue sesuai urutan dan lima pemeriksaan posisi lulus. Ini hasil **render headless**, bukan uji dengar manusia, latensi perangkat, FPS, atau jaminan bahwa tiap engine terdengar identik.
- Godot menangkap bus Master dengan [AudioEffectCapture](https://docs.godotengine.org/en/stable/classes/class_audioeffectcapture.html) setelah memuat [WAV](https://docs.godotengine.org/en/stable/classes/class_audiostreamwav.html). Panda3D menjalankan [AudioManager](https://docs.panda3d.org/1.10/python/reference/panda3d.core.AudioManager) dan [audio 3D](https://docs.panda3d.org/1.10/python/programming/audio/3d-audio) ke keluaran WAV OpenAL Soft. Bandingkan energi kanal, bukan kesamaan byte antarmesin.
- Dalam setiap jendela suara, penguji membandingkan bentuk energi (bin 10 ms, cosine ≥0,70, toleransi geser ±140 ms) serta keseimbangan daya `(R−L)/(R+L)` (kiri <−0,10; kanan >0,10; UI |nilai| <0,05). Ini pagar regresi untuk fixture, **bukan** ambang ketepatan sinkron video. Penguji juga menolak audio nyaris hening, saturasi skala penuh, atau urutan salah. Waktu uji di bawah bukan rekomendasi timing desain.

## Kontrak yang harus tetap sama

Cari rute dengan pasangan **trigger + nama sinyal**. Nama sinyal berasal dari `marker` untuk gerakan, `outcome` untuk hasil kontak, atau `id` untuk umpan balik UI. Pemicu dan sumber suara berasal dari `cues[]`; `scenario[]` hanya menyuntikkan kejadian uji. Jangan menghubungkan hasil kontak sekaligus ke marker animasi dan konfirmasi gameplay.

| ms | Input di fixture | Yang semestinya terdengar |
|---:|---|---|
| 180 | Marker Swing | Whoosh dari sumber, kiri |
| 410 | Marker Impact | Tidak ada pukulan otomatis |
| 750 | Hit A:0 terkonfirmasi | Hit dari target, kanan |
| 850 | Hit A:0 dikirim ulang | Tidak ada bunyi tambahan |
| 1020 | Block untuk A:0 yang sudah diproses | Tidak menimpa hasil pertama |
| 1350 | Block A:1 | Block kanan, kontak baru |
| 2000 | Hit B:1 | Hit kanan, aksi baru |
| 2630 | UI confirm | Konfirmasi di tengah, tanpa posisi dunia |

Dalam game, ganti pewaktu fixture dengan callback marker, hasil resmi dari gameplay, dan event UI. Gunakan **ID aksi unik dan indeks kontak nonnegatif**. Aturan demo: hanya hasil final pertama yang diputar per pasangan ID. Bila sistem mengirim prediksi atau koreksi, pisahkan keduanya dari hasil resmi. Buang catatan dedupe sesudah masa pengiriman ulang aksi berakhir; di demo catatan hidup hanya selama satu putaran. Untuk multi-target, beri indeks kontak unik per target. Jika beberapa cue mewakili hasil sama (misal `hit` dan `heavy_hit`), pilih satu keluarga berdasarkan kekuatan/material di resolver terlebih dahulu. Jangan memasukkan seluruh katalog sebagai rute yang bertabrakan.

## Contoh integrasi di tiga engine lain

Ketiganya **contoh kode, belum dikompilasi atau dijalankan di editor masing-masing**. Pakai hanya di proyek uji terpisah. Inputnya tetap `cues.json` di atas. Nama klip = nama file tanpa ekstensi: `whoosh_01`, `hit_01`, `block_01`, `ui_confirm_01`. Untuk hasil manual, cocokkan log `ACCEPTED`, lalu dengarkan kelima bunyi. Log saja tidak membuktikan aset dimuat dan terdengar.

### Roblox

1. Salin [LocalScript](../assets/engine-demo/native/SignalYard.client.luau) ke StarterPlayerScripts di place uji. Buat anak `CueSheet` (StringValue berisi teks JSON mentah), `Source` dan `Target` (ObjectValue yang menunjuk Attachment di kiri dan kanan kamera), serta Folder `Clips`.
2. Isi `Clips` dengan empat template [Sound](https://create.roblox.com/docs/reference/engine/classes/Sound) bernama sesuai klip, memakai ID audio berizin yang tersedia untuk place tersebut. Tidak ada ID rekaan, unduhan, atau unggahan otomatis. Contoh memanggil [PreloadAsync](https://create.roblox.com/docs/reference/engine/classes/ContentProvider#PreloadAsync), lalu menolak template yang belum dimuat.
3. Pada adapter produksi, [GetMarkerReachedSignal](https://create.roblox.com/docs/animation/events) hanya untuk bunyi gerakan. Lepas koneksi saat ganti animasi. Pakai jalur hasil resmi yang sudah ada untuk hit, bukan klaim dari input lokal.

### Unity 6

Pasang [SignalYard.cs](../assets/engine-demo/native/SignalYard.cs) pada GameObject kosong. Isi Cue Sheet sebagai TextAsset, empat AudioClip dengan Preload Audio Data aktif, dan tiga AudioSource terpisah, Play On Awake nonaktif. Satu AudioListener menghadap ke depan; tempatkan Source dan Target di kiri dan kanan depan. Contoh membaca [JsonUtility.FromJson](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/JsonUtility.FromJson.html), mengatur [spatialBlend](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/AudioSource-spatialBlend.html), lalu memakai [PlayOneShot](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/AudioSource.PlayOneShot.html). Batasi tumpang-tindih di luar fixture.

### Unreal Engine 5

Tambahkan [header](../assets/engine-demo/native/SignalYardComponent.h) dan [implementasi C++](../assets/engine-demo/native/SignalYardComponent.cpp) ke modul proyek uji. Tambahkan `Json` ke `PrivateDependencyModuleNames` di Build.cs. Setelah kompilasi, pasang Signal Yard Component pada Actor di level lokal. Masukkan JSON mentah ke Cue Sheet Json, isi peta Clips dengan empat Sound Wave, dan pilih Sound Attenuation dengan spatialization aktif serta jangkauan melebihi 150 cm. Kamera pemain lokal menjadi acuan. Adapter memakai [PlaySoundAtLocation dan PlaySound2D](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Engine/UGameplayStatics?application_version=5.8), bukan pemutaran di dedicated server.

## Middleware opsional

[Ganti backend dengan Wwise atau FMOD](middleware-adapters.md) hanya apabila proyek sudah menggunakannya. Jangan memutar backend asli dan middleware bersamaan untuk event yang sama.


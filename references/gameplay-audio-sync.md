# Kontrak sinkronisasi gameplay dan VFX

| Yang pemain dengar | Sumber kebenaran | Contoh posisi |
|---|---|---|
| Gesture: ayun, tarik napas, charge | Marker clip atau timeline asli | Senjata, mulut, tangan, atau emitter VFX |
| Hit/crit/block/miss | Hasil gameplay yang dikonfirmasi; offline dari simulasi lokal, multiplayer dari alur otoritatif proyek | Titik kontak/target, atau emitter serangan untuk miss |
| Foley/landing | Marker kaki atau event kontak dunia yang nyata | Permukaan tempat kaki mendarat |
| UI pilih/sukses/error | State yang benar-benar berubah; pisahkan fokus lokal dan hasil transaksi | UI 2D |
| Aura/mesin/ambience | Start, perubahan keadaan/param, lalu stop/despawn | Objek dunia atau bus sesuai zona |

## Jangan membuat cue ganda

- Pilih satu pemilik playback per cue. Wind-up boleh lokal dan responsif; hit tidak diduga dari marker visual. VFX contact yang dekoratif bukan konfirmasi.
- Deduplikasi hit memakai identitas cast + indeks hit untuk tiap pendengar yang relevan; bila indeks tidak unik antar target, sertakan identitas target. Deduplikasi hadiah, notifikasi, atau UI hasil dengan identitas event yang sesuai. Jangan memakai nama skill sebagai kunci global; dua pemain bisa memakai skill yang sama.
- Gunakan marker/durasi asli, bukan delay statis, jika clip dapat blend, berubah speed, diulang, atau dibatalkan. Jangan memindahkan timing damage agar cocok dengan audio. Untuk frame yang sama, utamakan transient dan sisakan tail tipis jika benturan bertumpuk.
- Tempatkan bus dan prioritas berdasarkan konteks. Pilih satu cue utama untuk aksi aktif; kurangi ekor panjang, varian lingkungan dekoratif dan bunyi yang jauh dulu. Uji ketika beberapa objek berbunyi bersama, bukan solo saja.
- Ketika sesi berakhir, hentikan loop dan bersihkan koneksi/emitter. Uji cancel, multi-hit, cepat mengulang, perubahan bus/volume pemain, dan audio yang belum termuat.

## Adapter singkat (pakai hanya yang sesuai proyek)

- **Roblox:** [adapter Roblox](roblox-sync.md).
- **Unity:** gunakan [Animation Events](https://docs.unity3d.com/6000.0/Documentation/Manual/AnimationEventsOnImportedClips.html) untuk gesture/foley yang mengikuti clip; route hasil ke komponen audio yang dipanggil dari gameplay dan [Audio Mixer](https://docs.unity3d.com/6000.0/Documentation/Manual/AudioMixer.html) yang ada.
- **Unreal:** gunakan [Animation Notifies](https://dev.epicgames.com/documentation/unreal-engine/animation-notifies-in-unreal-engine) untuk gesture/foley; beri scope pada [Sound Concurrency](https://dev.epicgames.com/documentation/unreal-engine/sound-concurrency-reference-guide) yang relevan agar suara penting tidak direbut bunyi dekoratif.
- **Engine lain / custom:** gunakan event dan mixer yang benar-benar ada di proyek. Bila timing atau event belum ditemukan, beri cue sheet sebagai rencana, bukan klaim implementasi.

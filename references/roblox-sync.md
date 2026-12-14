# Adapter Roblox: SFX untuk VFX dan gameplay

Buka hanya jika proyek menggunakan Roblox. Gunakan [kontrak umum](gameplay-audio-sync.md) untuk prioritas dan keputusan gameplay.

- Untuk clip AnimationTrack asli, gunakan [marker animasi](https://create.roblox.com/docs/animation/events) yang sudah aktif; putus koneksi saat track diganti atau berhenti sesuai lifecycle. Jika clip memakai sampler khusus, pakai dispatcher marker aktualnya. Jangan memasang AnimationTrack palsu atau menebak delay.
- Pakai [Sound](https://create.roblox.com/docs/reference/engine/classes/Sound) pada emitter/attachment untuk bunyi 3D atau jalur nonpositional untuk UI; jika proyek memakai API audio lain, ikuti setup yang tersedia. Gunakan [Sound Groups](https://create.roblox.com/docs/sound/groups) atau mix bus yang sudah ada. Pertahankan kontrol volume dan jangan membuat mixer kedua.
- Sebelum menghubungkan cue, periksa hasil server, siapa saja yang menerima playback, posisi kontak, dan jalur prediksi lokal. Pemain yang sama tidak boleh mendengar suara dari marker lokal dan broadcast untuk outcome yang sama.
- Periksa pengalaman asli punya hak akses dan audio benar-benar termuat; lihat [Audio assets](https://create.roblox.com/docs/audio/assets). Prewarm cue inti yang diperlukan; jika load gagal, combat tetap berjalan. Gunakan emitter yang dibersihkan dengan benar dan attenuation sesuai scene, bukan volume global dinaikkan.
- Validasi hit/miss/block, dua hit dalam satu cast, cancel, respawn dan jarak. Bedakan uji Edit/isolasi, Play, dan perangkat fisik. Jangan memublikasikan bila yang diminta hanya preview atau perubahan Studio.

<h1 align="center">
  <img src="public/logo.png" alt="Ü Toolbox Logo" width="128" /><br>
  Ü Toolbox
</h1>
<p align="center">
  <a href="https://github.com/obteknoloji/u-toolbox/releases/latest"><img src="https://img.shields.io/github/v/release/obteknoloji/u-toolbox?label=version&color=blue" alt="Latest Release"></a>
  <a href="https://github.com/obteknoloji/u-toolbox/releases"><img src="https://img.shields.io/github/downloads/obteknoloji/u-toolbox/total?label=downloads&color=2ecc71" alt="Total Downloads"></a>
  <a href="https://github.com/microsoft/winget-pkgs/tree/master/manifests/o/obteknoloji/UToolbox"><img src="https://img.shields.io/badge/winget-obteknoloji.UToolbox-0078d7?logo=windows&logoColor=white" alt="winget"></a>
  <img src="https://img.shields.io/badge/license-GPLv3-blue" alt="License">
  <img src="https://img.shields.io/badge/platform-Windows_11-0078d7" alt="Platform">
</p>
<p align="center">
  <a href="README.en.md"><img src="https://img.shields.io/badge/Read_in-English-0078d7?logo=googletranslate&logoColor=white" alt="Read in English"></a>
</p>
<br>

**Ü Toolbox**, Windows 11 deneyiminizi iyileştirmek, gizliliğinizi artırmak ve sistem performansını maksimize etmek için özel olarak tasarlanmış **açık kaynaklı** bir araç setidir. Ağır sistem programlarına ihtiyaç duymadan, modern bir arayüz ile bilgisayarınızın kontrolünü tamamen elinize alın.

<img src="https://raw.githubusercontent.com/obteknoloji/u-toolbox/refs/heads/main/preview.png">

## 📥 Kurulum

### 🚀 Windows Package Manager (winget) ile Kurulum (Önerilen)
Komut İstemi (CMD) veya PowerShell üzerinden tek komutla hızlıca kurabilirsiniz:

```powershell
winget install obteknoloji.UToolbox
```

> **Mevcut sürümü güncellemek için:**
> ```powershell
> winget upgrade obteknoloji.UToolbox
> ```

### 📦 Manuel Kurulum (.exe)
En son sürüm kurulum dosyasını doğrudan [Releases](https://github.com/obteknoloji/u-toolbox/releases/latest) sayfasından `u-toolbox-setup-X.X.X.exe` olarak indirip çalıştırabilirsiniz.

## Öne Çıkan Özellikler

### 📊 Sistem İzleme ve Analiz
- **Canlı Donanım ve Sistem Özeti:** İşlemci, anakart, ekran kartı (VRAM kapasitesi dahil), bellek yuva bilgileri ve depolama birimlerini detaylı olarak anlık takip edin.
- **Sistem Çalışma Süresi (Uptime):** Bilgisayarınızın kesintisiz çalışma süresini ve işletim sistemi yapı numarasını anlık izleyin.
- **PC Kullanım Geçmişi:** Bilgisayarın hangi gün ve saat aralıklarında açık kaldığını interaktif Gantt grafiği üzerinde görselleştirin.

### ⚡ Performans ve Bellek Yönetimi
- **Kapsamlı Disk Temizliği:** Kullanıcı ve sistem geçici dosyaları (%TEMP%, Windows Temp), Prefetch, Windows Update indirme önbelleği, Dağıtım İyileştirme (Delivery Optimization), Windows Hata Raporları (WER), DirectX gölgelendirici önbelleği, Minidump ve Defender tarama geçmişini güvenle temizleyerek gigabaytlarca disk alanı kazanın.
- **Akıllı RAM Optimizasyonu:** Beklemede olan ve askıda kalan arka plan süreçlerinin bellek çalışma kümesini (Working Set) sistem seviyesinde zorla boşaltarak kullanılabilir RAM miktarını artırın.
- **Otomatik RAM Temizliği (Watchdog):** Belirlenen RAM kullanım eşiği (%X) aşıldığında veya kullanıcı tanımlı periyotlarda (dakika/saat döngüsü) arka planda sessiz ve kesintisiz otomatik bellek temizliği gerçekleştirin.
- **Nihai (Ultimate) Performans Güç Planı:** İşlemcinin çekirdek park etme ve mikro uyku durumlarını devre dışı bırakıp donanım tepki süresini maksimize eden gizli Windows güç modunu etkinleştirin.
- **Hazırda Bekletme (Hibernation) Yönetimi:** `hiberfil.sys` dosyasını sistemden kaldırarak RAM kapasiteniz kadar devasa depolama alanını anında geri kazanın.

### 🛡️ Gizlilik ve Windows İnce Ayarları (Tweaks)
- **Gizlilik ve Telemetri Koruması:** Windows arka plan tanılama verilerini, reklam kimliği takibini, Başlat Menüsü Bing arama entegrasyonunu, konum servislerini ve etkinlik geçmişi kaydını tek tıkla devre dışı bırakın.
- **Gelişmiş Ağ ve Düşük Gecikme (Low Latency):** Windows Ağ Kısıtlamasını (Network Throttling) kaldırın ve Nagle algoritmasını (TCPNoDelay/TcpAckFrequency) optimize ederek çevrim içi oyunlarda ağ gecikmesini (ping) minimuma indirin.
- **Sistem Geri Yükleme Entegrasyonu:** Kritik sistem yapılandırmaları öncesinde tek tıkla güvenli Windows Geri Yükleme Noktası (Restore Point) oluşturun.
- **Gömülü Bileşen Yönetimi (Debloat):** Microsoft Edge ve OneDrive gibi yerleşik bileşenlerin durumunu denetleyin ve sistemden arındırın.

### 🛠️ Gelişmiş Sistem Araçları
- **Akıllı DNS Testi & Hızlandırıcı:** Popüler ve güvenilir global DNS sağlayıcılarının (Cloudflare, Google, Quad9, AdGuard, Control D, OpenDNS, Yandex) yanıt sürelerini canlı yarış simülasyonuyla milisaniye (ping) hassasiyetinde test edin. En hızlı DNS sunucusunu tek tıkla ağ bağdaştırıcınıza uygulayın, DNS önbelleğini temizleyin veya dilediğiniz zaman tek tıkla otomatik DHCP yapılandırmasına geri dönün.
- **Çoklu Ses Çıkışı & Eşitleyici:** Windows sesini (kulaklık, hoparlörlü monitörler, televizyon, harici USB/Bluetooth ses aygıtları vb.) milisaniyelik gecikmeyle aynı anda birden fazla ses çıkış aygıtına canlı olarak aktarın. Donanımsal WASAPI Loopback teknolojisiyle çalışan yerel ses köprüsü sayesinde her aygıtın ses düzeyini bağımsız ayarlayın, dinamik simgeli akıllı susturma uygulayın ve test tonuyla doğrulayın.
- **Monitör Karartıcı & Dinlendirici (Display Blackout):** Çoklu ekran kurulumlarında istediğiniz monitörleri bağımsız olarak siyah perdeyle karartın veya tüm ekranları zaman ayarlı olarak uyutun. Pencerelerinizin yeri bozulmaz, OLED ekranlarda tam siyah ve piksel dinlenmesi sağlanır; fareyi hareket ettirince veya tuşa basınca ekran anında uyanır.
- **Toplu Program Kurucu (Winget):** Geliştirici ortamları, tarayıcılar, oyun platformları ve yardımcı araçları resmi Microsoft Winget deposu üzerinden tek tıkla, sessiz ve güvenli şekilde kurun.
- **Klasör Sıkıştırıcı (Compact OS Engine):** Oyun ve uygulama dizinlerini performans veya dosya bütünlüğü kaybı yaşamadan Windows'un yerel sıkıştırma algoritmalarıyla (XPRESS4K, XPRESS8K, XPRESS16K, LZX) sıkıştırarak disk alanından tasarruf edin.
- **Masaüstü Düzen Yöneticisi:** Masaüstü simge yerleşimlerinizi profiller halinde yedekleyin; çözünürlük veya monitör değişimlerinde bozulan simge dizilimlerini saniyeler içinde geri yükleyin.
- **Kalıcı Dosya Öğütücü (File Shredder):** Hassas verileri disk üzerinden kurtarılamaz şekilde kalıcı olarak yok etmek için DoD 5220.22-M standartlarına uygun 3 aşamalı rastgele veri üzerine yazma (3-pass wipe) algoritmasını kullanın.
- **Gelişmiş Kapanış & Akıllı İndirme Bekçisi:**
  - Belirli bir saatte veya geri sayım sayacıyla otomatik kapanma planlayın.
  - **Akıllı İndirme Bekçisi (Smart Shutdown):** Ağ indirme hızınız belirlenen eşiğin (MB/s) altına düştüğünde ve indirme tamamlandığında bilgisayarınızı otomatik ve güvenli şekilde kapatın.
- **Zamanlanmış Görev Yöneticisi:** Windows Görev Zamanlayıcısı üzerinde özel komut ve betiklerinizi zamanlayın, denetleyin ve yönetin.

### 🌟 Kullanıcı Deneyimi ve Sistem Entegrasyonu
- **Sistem Tepsisi (System Tray) Desteği:** Uygulamayı arka planda minimum kaynak tüketimiyle çalıştırın, sistem tepsisinden tek tıkla RAM temizliği yapın.
- **Modern ve Akıcı Arayüz:** Göz yormayan modern koyu (Dark) ve aydınlık (Light) tema seçenekleri.
- **Tam Çoklu Dil Desteği:** Türkçe ve İngilizce dil seçenekleri arasında anında dinamik geçiş.
- **Dahili Güncelleme Denetleyicisi:** Yeni sürümleri doğrudan uygulama içinden kontrol edin ve güncelleyin.
---
## 💻 Geliştirme ve Kaynak Koddan Derleme
Projeyi kendi bilgisayarınızda çalıştırmak veya geliştirmeye katkıda bulunmak için aşağıdaki adımları izleyin.
### Gereksinimler
- [Node.js](https://nodejs.org/) (Sürüm 18+ önerilir)
- Windows 11 İşletim Sistemi.
### 1. Klonlama ve Yükleme
```bash
# Repoyu bilgisayarınıza indirin
git clone https://github.com/obteknoloji/u-toolbox.git
# Proje klasörüne girin
cd u-toolbox
# Gerekli kütüphaneleri yükleyin
npm install
```

## 2. Geliştirici Modunda Başlatma
Koddaki değişiklikleri anında görebilmek (Hot-reload) için geliştirici modunda şu komutla çalıştırın:
```bash
npm run electron:dev
```
## Paketleme ve Derleme (.exe oluşturma)
Projeyi düzenledikten sonra kendiniz veya son kullanıcılar için yüklenebilir/çalıştırılabilir bir .exe dosyası oluşturmak istiyorsanız:
```bash
npm run electron:build
```
Bu işlem tamamlandığında proje klasörünün içindeki release klasöründe uygulamanızın çalıştırılabilir yükleme dosyası bulunacaktır.

## Kullanılan Teknolojiler
- Electron.js: Masaüstü entegrasyonu ve çekirdek yapısı.
- Vite: Hızlı frontend derleyicisi ve HMR.
- Vanilla JS & CSS3: Saf ve yüksek performanslı, framework-bağımsız ön yüz donanımı.
- Koffi(FFI): Windows'un kalbine C/C++ hızında doğrudan erişim sağlayan ultra hızlı Foreign Function Interface kütüphanesi
- Windows Native APIs: Kernel32.dll, Ntdll.dll, Advapi32.dll, Psapi.dll
- C# / WASAPI CoreAudio Engine (AudioBridge): Doğrudan Windows ses alt sistemine bağlanan bağımsız, sıfır gecikmeli loopback capture ve render köprüsü.

## Katkıda Bulunma
Bu proje topluluğa açıktır! Herhangi bir eksiği tamamlayabilir, hata bildirebilir (Issues) veya yeni bir özellik ekleyip çekme isteği (Pull Request) gönderebilirsiniz. Yeni ince ayarlar ve araçlar eklemek için her zaman açığız.

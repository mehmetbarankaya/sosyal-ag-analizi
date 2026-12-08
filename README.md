# Sosyal Ağ Analizi Web Uygulaması ve Performans Karşılaştırma Aracı

Sosyal ağ ilişkilerini görselleştiren, graf algoritmalarını (en kısa yol, arkadaş önerisi) çalıştıran ve Komşuluk Listesi ile Komşuluk Matrisi veri yapılarını işlem sayısı ve bellek kullanımı açısından karşılaştıran web tabanlı uygulama.  

## Öne Çıkan Özellikler
* **Etkileşimli Ağ Simülasyonu:** Kullanıcılar (düğümler) ve bağlantılar (kenarlar) üzerinden sosyal ağ topolojisini tarayıcıda inceleme.
* **Graf ve Öneri Algoritmaları:** En kısa yol bulma (BFS / DFS) ve arkadaş önerisi (Max-Heap / MergeSort) algoritmalarının uygulanması.
* **Veri Yapısı Performans Analizi (Benchmark):** Komşuluk Listesi ve Komşuluk Matrisi yaklaşımlarının 10.000 kullanıcıya kadar ölçeklenen testlerde işlem sayısı ve bellek kullanımı bakımından karşılaştırılması.
* **Modüler Arayüz:** Katlanabilir akordeon (collapsible accordion) menü düzeniyle sade ve düzenli kullanım.

## Klasör Yapısı
* `index.html`: Ana uygulama arayüzü.
* `css/`: Arayüz stil dosyaları.
* `src/`: Veri yapıları, graf algoritmaları, benchmark motoru ve kullanıcı arayüzü modülleri.
* `scripts/`: Performans ve test otomasyon scriptleri.
* `package.json`: Proje yapılandırması ve Node.js script tanımları.
* `docs/`: Proje teknik raporu (yakında eklenecek).

## Kullanılan Teknolojiler
* **Ön Yüz (Frontend):** HTML5, CSS3, JavaScript
* **Test ve Çalıştırma Ortamı:** Node.js, Python HTTP Server

## Kurulum ve Çalıştırma

### 1. Web Uygulamasını Yerelde Başlatma
```bash
git clone https://github.com/mehmetbarankaya/sosyal-ag-analizi.git
cd sosyal-ag-analizi
python -m http.server 8000
```
Tarayıcıda `localhost:8000` adresini açarak uygulamayı kullanabilirsiniz.

### 2. Performans Testleri (Node.js)
```bash
npm run benchmark
```
*(Alternatif doğrudan `node scripts/runBenchmarkNode.js` komutuyla çalıştırabilirsiniz.)*

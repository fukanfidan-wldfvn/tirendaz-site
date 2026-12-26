// Ana sayfadaki müze vitrininin parçaları. Künyeler müze kayıtlarından ve Wikimedia Commons'tan alındı (22 Aralık 2026).
// file: public/images/muze/ içindeki ad; url: yerelde yoksa kullanılan kaynak. Yerele indirmek için: node src/db/muze-vitrini.mjs
const T = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/';
const C = 'https://commons.wikimedia.org/wiki/File:';

// Furkan Fidan'ın müzelerde çektiği fotoğraflar. url yok: dosyalar doğrudan public/images/muze/ içinde.
// Tarih (d) ve müze (m) etiketten ya da eserin üstünden okunabiliyorsa oradan, okunamıyorsa aşağıdaki ortak künyeden gelir.
const FF = { credit: 'Furkan Fidan', own: true };
// Dönemi ve yeri etikette okunamayan kendi fotoğraflarımız için ortak künye (Furkan Fidan'ın verdiği bilgi, 23 Aralık 2026)
const DONEM = { tr: '18.–19. yüzyıl', en: '18th–19th century' };
const ESLIHA = { tr: 'Esliha-i Hümâyun Müzesi, Darphane-i Âmire, Topkapı Sarayı', en: 'Esliha-i Hümâyun (Imperial Arms) Museum, Darphane-i Âmire, Topkapı Palace' };
const OWN = [
  {
    ...FF, file: 'ff-ok-cantasi-beyaz.jpg', fit: 'contain', bg: '#fff',
    tr: { t: 'Tirkeş (ok çantası)', d: 'Osmanlı, 16. yüzyıl', m: 'Millî Saraylar Koleksiyonu (117/1309.1)', x: 'Lacivert kadife üzerine altın renkli lale, gül ve ajurlu şemselerle bezenmiş. Askı kordonları hâlâ üzerinde.' },
    en: { t: 'Quiver (tirkeş)', d: 'Ottoman, 16th century', m: 'National Palaces Collection, Türkiye (117/1309.1)', x: 'Dark blue velvet decorated with golden tulips, roses and openwork medallions. Its hanging cords are still attached.' },
  },
  {
    ...FF, file: 'ff-yay-basi-beyaz.jpg', fit: 'contain', bg: '#fff', pos: '0% 50%',
    tr: { t: 'Tarihli bir yayın başı', d: 'H. 1116 (1704–1705)', m: ESLIHA.tr, x: 'Yayın en uç bölümüne “yay başı” denir. Kiriş, ucundaki “tonç” adlı ilmekle buradaki tonç kertiğine takılır. Kırmızı zemin üzerindeki altın yazı ise yayın yaşını söylüyor: “sene 1116”, yani günümüzden üç yüz yılı aşkın bir süre öncesi.' },
    en: { t: 'Tip of a dated bow', d: 'AH 1116 (1704–05)', m: ESLIHA.en, x: 'The very end of the bow is called the yay başı, or bow tip. The string is attached here by its end loop, the tonç, which sits in the notch. The gold inscription on red tells us the age of the bow: “year 1116”, more than three hundred years ago.' },
  },
  {
    ...FF, file: 'ff-bilek-siperi-beyaz.jpg', fit: 'contain', bg: '#fff', article: 'bilek-siperi',
    tr: { t: 'Bilek siperi', d: DONEM.tr, m: ESLIHA.tr, x: 'Yay tutan kolun bileğine takılan bir tabla ile üzerindeki oluktan oluşur; okun kabza gerisine çekilmesini sağlar. Böylece menzil atışında daha kısa ve hafif oklarla daha uzağa atılabilir. Tablası genellikle bağadan, oluğu kemikten yapılır, “tasma” denen deri kayışla bağlanırdı.' },
    en: { t: 'Arrow guide (siper)', d: DONEM.en, m: ESLIHA.en, x: 'A plate with a groove, worn on the wrist of the bow arm, that lets the arrow be drawn back behind the grip. In flight shooting this made shorter, lighter arrows and longer distances possible. The plate was usually tortoiseshell and the groove bone, fastened with a leather strap called tasma.' },
  },
  {
    ...FF, file: 'ff-sadak-beyaz.jpg', fit: 'contain', bg: '#fff',
    tr: { t: 'Sırma işlemeli tirkeş', d: DONEM.tr, m: ESLIHA.tr, x: 'Okların taşındığı çanta, bel kemeriyle birlikte sergileniyor. Şemse ve bordürleri altın renkli tellerle işlenmiş.' },
    en: { t: 'Embroidered quiver (tirkeş)', d: DONEM.en, m: ESLIHA.en, x: 'A quiver displayed with its belt. The medallions and borders are worked in gold-coloured thread.' },
  },
  {
    ...FF, file: 'ff-kadife-sadak-beyaz.jpg', fit: 'contain', bg: '#fff',
    tr: { t: 'Sadak (yay çantası)', d: DONEM.tr, m: ESLIHA.tr, x: 'Sadak, okçunun yayını taşıdığı çantadır; biçimi, içine giren yayın kıvrımını izler. Bu örnekte yeşil kadifenin üzeri kabartma sırma işiyle bezenmiş: ortada davul, sancak, kılıç, boru ve tüfekten oluşan bir arma, çevresinde ay ve güneş motifleri.' },
    en: { t: 'Bow case (sadak)', d: DONEM.en, m: ESLIHA.en, x: 'The sadak is the case in which an archer carried the bow; its shape follows the curve of the bow inside. Here green velvet is covered with raised metal-thread embroidery: in the centre a trophy of drum, banners, swords, horns and musket, surrounded by crescents and suns.' },
  },
  {
    ...FF, file: 'ff-oymali-kandil-beyaz.jpg', fit: 'contain', bg: '#fff',
    tr: { t: 'Oymalı kandil', d: DONEM.tr, m: ESLIHA.tr, x: 'Kandil, menzil oklarının muhafaza edildiği ahşap kutudur. Bu örneğin çok köşeli gövdesi, oyularak kesilmiş yaprak ve çiçek motifleriyle kaplı. Sivrilen ucu, okların yerleştirildiği kutunun kapağıdır.' },
    en: { t: 'Openwork kandil (flight-arrow box)', d: DONEM.en, m: ESLIHA.en, x: 'A kandil is a wooden box in which flight arrows were kept. The faceted body of this one is covered with cut-out leaf and flower motifs. Its tapering end is the lid of the box.' },
  },
  {
    ...FF, file: 'ff-deri-kubur-beyaz.jpg', fit: 'contain', bg: '#fff',
    tr: { t: 'Deri kubur', d: DONEM.tr, m: ESLIHA.tr, x: 'Kubur, okların saklandığı deri kutudur. Kapağı, okları toz ve nemden korumak için ağzın üzerine kapanır; örgü kordon ve püskülle bağlanır. Derisi, kenarları dolaşan kıvrımlı bir bordür ve kapağın ortasındaki yuvarlak bir motifle süslenmiş.' },
    en: { t: 'Leather arrow box (kubur)', d: DONEM.en, m: ESLIHA.en, x: 'A kubur is a leather box for storing arrows. Its lid folds over the mouth to protect them from dust and damp, and is tied with a braided cord and tassels. The leather is decorated with a scrolling border along the edges and a round motif in the middle of the lid.' },
  },
  {
    ...FF, file: 'ff-kancali-ok.jpg', fit: 'whole',
    tr: { t: 'Yangın oku', d: DONEM.tr, m: ESLIHA.tr, x: 'Genellikle deniz savaşlarında, düşman gemisinin yelkenlerini tutuşturmak için atılırdı. Uçtaki kanca yelkene girdikten sonra açılır, okun aşağı düşmesini önlerdi. Gerideki geniş kanca ise okun yelkeni delip geçmesine engel olurdu. Böylece alevli ok yelkende asılı kalırdı.' },
    en: { t: 'Fire arrow', d: DONEM.en, m: ESLIHA.en, x: 'Mostly shot in sea battles to set the sails of enemy ships alight. The hook at the tip opened once it had entered the sail and kept the arrow from falling. The wide hook behind it stopped the arrow from passing straight through. The burning arrow was thus left hanging in the sail.' },
  },
  {
    ...FF, file: 'ff-kakmali-kubur-beyaz.jpg', fit: 'contain', bg: '#fff',
    tr: { t: 'Kandil', d: DONEM.tr, m: ESLIHA.tr, x: 'Menzil oklarının muhafaza edildiği ahşap kutu. Aşağı doğru daralan yüzü, açık renkli kıvrık dal ve rumi motifleriyle bezenmiş.' },
    en: { t: 'Kandil (flight-arrow box)', d: DONEM.en, m: ESLIHA.en, x: 'A wooden box in which flight arrows were kept. Its tapering face is decorated with scrolls and arabesques in a lighter colour.' },
  },
];

// "-beyaz" dosyaları: arka planı silinip beyaz zemine alınmış kopyalar (url yok, dosya doğrudan klasörde)
const PUBLIC_DOMAIN = [
  {
    file: 'met-yay-tezhip.jpg', url: T + 'f/f5/Composite_Bow_with_Forty_Arrows_MET_DP165526.jpg/1280px-Composite_Bow_with_Forty_Arrows_MET_DP165526.jpg', fit: 'cover',
    tr: { t: 'Tezhipli Türk yayı', d: '1719–1720 (H. 1132)', m: 'Metropolitan Sanat Müzesi, New York', x: 'Kırk okuyla birlikte korunan bir bileşik yayın ayrıntısı. Boynuz, ağaç ve sinirden yapılmış; üzeri boya, lake ve altınla bezenmiş.' },
    en: { t: 'Illuminated Turkish bow', d: '1719–20 (AH 1132)', m: 'The Metropolitan Museum of Art, New York', x: 'Detail of a composite bow preserved with its forty arrows. Made of horn, wood and sinew, and decorated with pigment, lacquer and gold.' },
    credit: 'Rogers Fund, 1935 (35.113.1) · CC0', src: 'https://www.metmuseum.org/art/collection/search/32139',
  },
  {
    file: 'ambras-kalkan-sadak-beyaz.jpg', fit: 'contain', bg: '#fff',
    tr: { t: 'Sadak, tirkeş ve söğüt kalkan', d: '16. yüzyıl', m: 'Ambras Şatosu, Innsbruck', x: 'Bir Osmanlı savaşçısının takımı: sadağındaki yay, oklarla dolu tirkeş ve söğüt dallarından örülmüş yuvarlak kalkan.' },
    en: { t: 'Bow case, quiver and willow shield', d: '16th century', m: 'Ambras Castle, Innsbruck', x: 'The gear of an Ottoman warrior: a bow in its case (sadak), a quiver (tirkeş) full of arrows and a round shield woven from willow rods.' },
    credit: 'Wolfgang Sauber · CC BY-SA 4.0', edited: true, src: C + 'Ambras_R%C3%BCstkammer_-_T%C3%BCrkische_Waffen.jpg',
  },
  {
    file: 'met-zihgir-osmanli-beyaz.jpg', fit: 'contain', bg: '#fff',
    views: ['met-zihgir-osmanli-tas.jpg', 'met-zihgir-osmanli-yan.jpg', 'met-zihgir-osmanli-on.jpg'], // farklı açılar: görselin üstünde minik resimler
    tr: { t: 'Zümrüt ve yakut kakmalı zihgîr', d: 'Osmanlı, 16.–17. yüzyıl', m: 'Metropolitan Sanat Müzesi, New York', x: 'Zihgîr, okçunun başparmağına taktığı yüzüktür; kirişi daha sağlam kavramasını sağlar. Yeşimden yapılan bu örnek altın dallar, zümrütler ve bir yakutla süslenmiş. Böyle zihgîrler kuşaktan sarkan iplere asılarak taşınır, sahibinin mevkisini gösterirdi.' },
    en: { t: 'Archer’s ring with emeralds and a ruby', d: 'Ottoman, 16th–17th century', m: 'The Metropolitan Museum of Art, New York', x: 'A zihgîr is worn on the archer’s thumb and gives a firmer hold on the string. This jade example is decorated with gold scrolls, emeralds and a ruby. Rings like this hung from the belt on cords and showed the rank of their owner.' },
    credit: 'Bequest of George C. Stone, 1935 (36.25.2793) · CC0', src: 'https://www.metmuseum.org/art/collection/search/30261',
  },
];

// Sıra: kendi fotoğraflarımız ile dünya müzelerinden parçalar dönüşümlü gelir
export const MUSEUM = [];
for (let i = 0; i < Math.max(OWN.length, PUBLIC_DOMAIN.length); i++) {
  if (OWN[i]) MUSEUM.push(OWN[i]);
  if (PUBLIC_DOMAIN[i]) MUSEUM.push(PUBLIC_DOMAIN[i]);
}

// Osmanlı okları: kullanıcının verdiği stüdyo fotoğrafı. Dosya adı ve parça, Magnum Opus Gallery'nin (Londra)
// "Ottoman Horn Bow and Arrows" sayfasını gösteriyor. Yayından önce kaynak doğrulanmalı ve izin alınmalı.
MUSEUM.splice(6, 0, {
  credit: 'Magnum Opus Gallery, London', file: 'osmanli-oklari.jpg', fit: 'cover', pos: '0% 50%',
  tr: { t: 'Osmanlı okları', d: '18. yüzyıl', m: '', x: 'Osmanlı okunun gövdesi düz bir silindir değildir; yer yer kalınlaşıp incelir, bu biçime “endâm” denir. Kirişe oturan çatallı uçlar gezdir, çoğu kırmızıya boyanmış. Hemen önlerinde kuş tüyünden yelekler, gövdelerinde ise elle yazılmış işaretler görülüyor.' },
  en: { t: 'Ottoman arrows', d: '18th century', m: '', x: 'The shaft of an Ottoman arrow is not a plain cylinder: it swells and tapers, a profile known as endâm. The forked ends that sit on the string are the nocks, most of them painted red. In front of them are the feather fletchings, and handwritten marks can be seen on the shafts.' },
});

// Kaynak: Bonhams, satış 32276, parça 58 (2026). Fotoğrafın hakları Bonhams'a ait:
// site yayına alınmadan önce yazılı izin alınmalı; izin çıkmazsa yalnızca bu bloğu silmek yeterli.
MUSEUM.splice(0, 0, {
  file: 'ay-yildizli-yay-2.jpg', fit: 'cover', pos: '0% 50%',
  tr: { t: 'Tezhipli Osmanlı-Türk yayı ve okları', d: '18. yüzyıl', m: '', x: 'Yasık haldeki, yani kirişi takılı olmayan, tezhipli bir Osmanlı-Türk yayı ve okları. Siyah zemin altınla çekilmiş hilal, yıldız ve kıvrık dallarla bezenmiş.' },
  en: { t: 'Illuminated Ottoman-Turkish bow and arrows', d: '18th century', m: '', x: 'An illuminated Ottoman-Turkish bow in its unstrung state (yasık), with its arrows. The black ground is decorated with a crescent, a star and scrolling foliage in gold.' },
  credit: '© Bonhams, 2026 (32276 / 58)', src: 'https://www.bonhams.com/auction/32276/lot/58/an-ottoman-lacquered-composite-bow-with-six-arrows-turkey-18th-century8/',
});

// Viyana Sanat Tarihi Müzesi (KHM), env. C 8 ve C 8a: https://www.khm.at/kunstwerke/bogenkoecher-373802 ve /pfeilkoecher-373811 (23 Aralık 2026).
// Lisans: müzenin görsel bankası koşulları CC BY-NC-SA 4.0 diyor (yalnızca ticari olmayan kullanım), eser sayfası ise yayın için
// başvuru istiyor. Yayından önce müzeye yazıp onay almak en sağlamı; izin çıkmazsa bu bloğu silmek yeterli.
MUSEUM.push({
  file: 'khm-sadak-tirkes-beyaz.jpg', fit: 'contain', bg: '#fff',
  tr: { t: 'Deri sadak ve tirkeş', d: 'Yaklaşık 1550', m: 'Sanat Tarihi Müzesi (Kunsthistorisches Museum), Viyana', x: 'Solda yayın konduğu sadak, sağda oklarıyla birlikte tirkeş. İkisi de deriden yapılmış, üzerleri ipek iplikle çiçek ve kıvrık dal motifleri işlenerek süslenmiş. Tirkeşin altın yaldızlı gümüş düğmeleri ve kemere asmaya yarayan kancası hâlâ üzerinde.' },
  en: { t: 'Leather bow case and quiver', d: 'c. 1550', m: 'Kunsthistorisches Museum, Vienna', x: 'On the left the bow case (sadak), on the right the quiver (tirkeş) with its arrows. Both are made of leather and embroidered in silk thread with flowers and scrolling stems. The quiver still has its silver-gilt mounts and the hook by which it hung from the belt.' },
  credit: '©KHM-Museumsverband (C 8, C 8a) · CC BY-NC-SA 4.0', edited: true, src: 'https://www.khm.at/kunstwerke/bogenkoecher-373802',
});

// Elle seçilen sıra: buradaki dosyalar başa, yazıldıkları sırayla gelir; kalanlar yukarıdaki sırasını korur
const FIRST = ['ay-yildizli-yay-2.jpg', 'khm-sadak-tirkes-beyaz.jpg', 'ff-kancali-ok.jpg', 'met-zihgir-osmanli-beyaz.jpg'];
const place = (p) => { const i = FIRST.indexOf(p.file); return i < 0 ? FIRST.length : i; };
MUSEUM.sort((a, b) => place(a) - place(b));

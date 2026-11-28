const Product = require('../models/Product');
const Category = require('../models/Category');

// 🏷️ Flipkart Smart Synonym Dictionary
// Agar user "bag" search kare toh "backpack", "travel bag", "laptop bag" sab match honge.
// Agar "shoes" search kare toh "sneakers", "running", "campus", "puma" sab match honge.
const SYNONYM_MAP = {
  bag: ['bag', 'bags', 'backpack', 'backpacks', 'rucksack', 'luggage', 'duffle', 'laptop bag', 'school bag', 'college bag', 'travel', 'basta'],
  backpack: ['bag', 'bags', 'backpack', 'backpacks', 'rucksack', 'laptop bag'],
  shoes: ['shoe', 'shoes', 'sneaker', 'sneakers', 'footwear', 'running', 'walking', 'sports shoes', 'casual shoes', 'joota', 'jute'],
  shoe: ['shoe', 'shoes', 'sneaker', 'sneakers', 'footwear', 'running', 'walking', 'sports shoes', 'casual shoes', 'joota'],
  sneaker: ['shoe', 'shoes', 'sneaker', 'sneakers', 'footwear', 'running', 'walking'],
  sneakers: ['shoe', 'shoes', 'sneaker', 'sneakers', 'footwear', 'running', 'walking'],
  headphone: ['headphone', 'headphones', 'earphone', 'earphones', 'earbuds', 'tws', 'airpods', 'neckband', 'audio', 'sound', 'boat', 'sony'],
  headphones: ['headphone', 'headphones', 'earphone', 'earphones', 'earbuds', 'tws', 'airpods', 'neckband', 'audio', 'sound'],
  earphone: ['headphone', 'headphones', 'earphone', 'earphones', 'earbuds', 'tws', 'neckband', 'boat'],
  earbuds: ['headphone', 'headphones', 'earphone', 'earphones', 'earbuds', 'tws', 'airpods', 'neckband'],
  tshirt: ['tshirt', 't-shirt', 'shirt', 'shirts', 'tee', 'polo', 'hoodie', 'clothes', 'clothing', 'apparel', 'fashion'],
  shirt: ['tshirt', 't-shirt', 'shirt', 'shirts', 'tee', 'polo', 'formal shirt', 'casual shirt', 'clothes'],
  clothes: ['tshirt', 't-shirt', 'shirt', 'shirts', 'hoodie', 'apparel', 'clothing', 'fashion', 'wear'],
  watch: ['watch', 'watches', 'smartwatch', 'smart watch', 'wrist watch', 'analog', 'digital', 'fastrack', 'noise', 'titan', 'casio', 'ghadi'],
  smartwatch: ['watch', 'watches', 'smartwatch', 'smart watch', 'calling watch', 'fitness'],
  laptop: ['laptop', 'laptops', 'macbook', 'computer', 'pc', 'notebook', 'hp', 'lenovo', 'asus', 'acer', 'dell', 'mac'],
  mac: ['mac', 'macbook', 'apple', 'laptop', 'air', 'm1', 'm2', 'pro'],
  mobile: ['mobile', 'mobiles', 'phone', 'phones', 'smartphone', 'iphone', '5g', 'android', 'oneplus', 'samsung'],
  phone: ['mobile', 'mobiles', 'phone', 'phones', 'smartphone', 'iphone', '5g', 'android'],
  stationery: ['stationery', 'book', 'books', 'notebook', 'notes', 'pen', 'pens', 'calculator', 'desk', 'table', 'bottle', 'flask', 'kitab'],
  book: ['book', 'books', 'notebook', 'spiral', 'notes', 'register', 'classmate', 'stationery', 'kitab'],
  pen: ['pen', 'pens', 'ball pen', 'gel pen', 'rollerball', 'parker', 'cello', 'stationery'],
  cycle: ['cycle', 'bicycle', 'cycles', 'gear cycle', 'mtb', 'hero', 'hercules', 'firefox'],
  bicycle: ['cycle', 'bicycle', 'cycles', 'gear cycle', 'mtb'],
  camera: ['camera', 'cameras', 'dslr', 'dslr camera', 'action camera', 'canon', 'nikon', 'sony camera', 'lens', 'tripod', 'gopro'],
  dslr: ['camera', 'cameras', 'dslr', 'canon', 'nikon'],
  speaker: ['speaker', 'speakers', 'bluetooth speaker', 'soundbar', 'boat stone', 'jbl', 'home theatre'],
  soundbar: ['speaker', 'speakers', 'soundbar', 'bluetooth speaker'],
  keyboard: ['keyboard', 'keyboards', 'gaming keyboard', 'mechanical keyboard', 'wireless keyboard', 'logitech'],
  mouse: ['mouse', 'wireless mouse', 'gaming mouse', 'optical mouse', 'logitech mouse'],
  powerbank: ['powerbank', 'power bank', 'charger', 'portable charger', 'battery pack'],
  charger: ['charger', 'chargers', 'fast charger', 'adapter', 'type-c charger', 'powerbank'],
  cable: ['cable', 'cables', 'type c cable', 'charging cable', 'wire'],
  trimmer: ['trimmer', 'trimmers', 'shaver', 'grooming', 'beard trimmer', 'philips trimmer'],
  perfume: ['perfume', 'perfumes', 'deodorant', 'deo', 'scent', 'cologne', 'body spray', 'fog', 'wild stone'],
  deo: ['perfume', 'perfumes', 'deodorant', 'deo', 'body spray'],
  jacket: ['jacket', 'jackets', 'hoodie', 'hoodies', 'winter jacket', 'bomber jacket', 'sweatshirt'],
  jeans: ['jeans', 'denim', 'pants', 'trousers', 'cargo', 'cargo pants'],
  bottle: ['bottle', 'bottles', 'flask', 'water bottle', 'thermos', 'milton', 'shaker', 'dabba'],
  flask: ['bottle', 'bottles', 'flask', 'thermos', 'insulated'],
  fan: ['fan', 'fans', 'table fan', 'cooler', 'pankha'],
  iron: ['iron', 'dry iron', 'steam iron', 'press'],
  kettle: ['kettle', 'electric kettle', 'hot water kettle', 'tea kettle'],
  sunglasses: ['sunglasses', 'shades', 'goggles', 'glasses', 'chashma'],
  chashma: ['sunglasses', 'shades', 'goggles', 'glasses'],
  joota: ['shoe', 'shoes', 'sneaker', 'sneakers', 'footwear'],
  ghadi: ['watch', 'watches', 'smartwatch'],
  basta: ['bag', 'bags', 'backpack'],
  kitab: ['book', 'books', 'notebook'],
};

// 🛒 65+ Flipkart India Authentic Master Products (Actual Indian Market Prices)
const MASTER_PRODUCTS = [
  // ================= 1. BAGS & BACKPACKS (8 REAL FLIPKART PRODUCTS) =================
  {
    _id: 'bag_skybags_brat',
    title: 'Skybags Brat 30L Casual Waterproof College Backpack (Blue)',
    description: '3 spacious compartments, padded shoulder straps, bottle holder, and water-resistant fabric. Flipkart Best Seller for college & tuition students.',
    brand: 'Skybags',
    tags: ['bag', 'bags', 'backpack', 'skybags', 'college bag', 'school bag', 'blue bag'],
    categoryName: 'Bags & Backpacks',
    categorySlug: 'bags',
    originalPrice: 2100,
    price: 699,
    studentPrice: 599,
    image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80',
    stock: 25,
    rating: 4.4,
    numReviews: 1420,
    isStudentDeal: true,
  },
  {
    _id: 'bag_american_tourister_fizz',
    title: 'American Tourister 32L Fizz Casual Laptop Backpack (Black)',
    description: 'Dedicated 15.6" padded laptop sleeve, organiser pockets, mesh back padding for airflow, rain-resistant finish.',
    brand: 'American Tourister',
    tags: ['bag', 'bags', 'backpack', 'american tourister', 'laptop bag', 'black bag'],
    categoryName: 'Bags & Backpacks',
    categorySlug: 'bags',
    originalPrice: 2300,
    price: 999,
    studentPrice: 849,
    image: 'https://images.unsplash.com/photo-1546938576-6e6a64f317cc?w=800&q=80',
    stock: 20,
    rating: 4.5,
    numReviews: 980,
    isStudentDeal: true,
  },
  {
    _id: 'bag_wildcraft_spik',
    title: 'Wildcraft 35L Workpacks Spik 1 Polyester Heavy Duty Backpack',
    description: 'Ergonomic multi-level backpack with reinforced base, sweat-wicking back pads, and rugged outdoor zippers.',
    brand: 'Wildcraft',
    tags: ['bag', 'bags', 'backpack', 'wildcraft', 'college bag', 'heavy duty'],
    categoryName: 'Bags & Backpacks',
    categorySlug: 'bags',
    originalPrice: 2499,
    price: 1299,
    studentPrice: 1149,
    image: 'https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?w=800&q=80',
    stock: 18,
    rating: 4.6,
    numReviews: 1250,
    isStudentDeal: true,
  },
  {
    _id: 'bag_safari_seek',
    title: 'Safari Seek 35L Overnighter Anti-Theft Laptop Backpack',
    description: 'Smart hidden anti-theft zip pocket, USB mobile charging port outside, expands for weekend college trips.',
    brand: 'Safari',
    tags: ['bag', 'bags', 'backpack', 'safari', 'laptop bag', 'anti theft'],
    categoryName: 'Bags & Backpacks',
    categorySlug: 'bags',
    originalPrice: 2999,
    price: 899,
    studentPrice: 799,
    image: 'https://images.unsplash.com/photo-1581605405669-fcdf81165afa?w=800&q=80',
    stock: 15,
    rating: 4.3,
    numReviews: 640,
    isStudentDeal: true,
  },
  {
    _id: 'bag_puma_phase',
    title: 'Puma Phase Small 22L Daily College & Gym Backpack',
    description: 'Iconic Puma No.1 Logo print, front zip pouch, lightweight durable woven material for everyday campus use.',
    brand: 'Puma',
    tags: ['bag', 'bags', 'backpack', 'puma', 'gym bag', 'casual'],
    categoryName: 'Bags & Backpacks',
    categorySlug: 'bags',
    originalPrice: 1499,
    price: 749,
    studentPrice: 649,
    image: 'https://images.unsplash.com/photo-1577733966973-d680bffd2e80?w=800&q=80',
    stock: 30,
    rating: 4.5,
    numReviews: 810,
    isStudentDeal: true,
  },
  {
    _id: 'bag_mi_stepout',
    title: 'Mi Step Out 12L Multi-Pocket Water Repellent Mini Backpack',
    description: 'Super compact, feather-light 165g body, splash-proof fabric. Best for coaching classes and daily metro transit.',
    brand: 'Mi',
    tags: ['bag', 'bags', 'backpack', 'mi', 'small bag', 'mini backpack'],
    categoryName: 'Bags & Backpacks',
    categorySlug: 'bags',
    originalPrice: 499,
    price: 349,
    studentPrice: 299,
    image: 'https://images.unsplash.com/photo-1509762774605-f07235a08f1f?w=800&q=80',
    stock: 45,
    rating: 4.2,
    numReviews: 2100,
    isStudentDeal: true,
  },
  {
    _id: 'bag_gear_classic',
    title: 'Gear Classic 20L Faux Leather Water Resistant Laptop Backpack',
    description: 'Sleek matte leather-look finish, padded 14-inch laptop compartment, slim profile suited for college presentations.',
    brand: 'Gear',
    tags: ['bag', 'bags', 'backpack', 'gear', 'leather bag', 'laptop bag'],
    categoryName: 'Bags & Backpacks',
    categorySlug: 'bags',
    originalPrice: 1999,
    price: 849,
    studentPrice: 749,
    image: 'https://images.unsplash.com/photo-1491637639811-60e2756cc1c7?w=800&q=80',
    stock: 22,
    rating: 4.4,
    numReviews: 450,
    isStudentDeal: true,
  },
  {
    _id: 'bag_fgear_luxur',
    title: 'F Gear Luxur 25L Brown Vintage College & Office Backpack',
    description: 'Vintage brass buckles, premium tan finish, multiple utility loops and secret document pocket for campus use.',
    brand: 'F Gear',
    tags: ['bag', 'bags', 'backpack', 'f gear', 'vintage', 'brown bag'],
    categoryName: 'Bags & Backpacks',
    categorySlug: 'bags',
    originalPrice: 2650,
    price: 1049,
    studentPrice: 949,
    image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&q=80',
    stock: 14,
    rating: 4.3,
    numReviews: 330,
    isStudentDeal: true,
  },

  // ================= 2. FOOTWEAR & SHOES (8 REAL FLIPKART PRODUCTS) =================
  {
    _id: 'shoe_asian_wonder13',
    title: "Asian Men's Wonder-13 Mesh Lightweight Running & Walking Shoes",
    description: 'Flipkart #1 Best Seller. Breathable air-mesh upper, EVA shock-absorbing sole, all-day college comfort.',
    brand: 'Asian',
    tags: ['shoe', 'shoes', 'sneaker', 'sneakers', 'asian', 'running shoes', 'sports'],
    categoryName: 'Footwear & Shoes',
    categorySlug: 'shoes',
    originalPrice: 1299,
    price: 599,
    studentPrice: 499,
    image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80',
    stock: 50,
    rating: 4.3,
    numReviews: 8900,
    isStudentDeal: true,
  },
  {
    _id: 'shoe_sparx_sm734',
    title: "Sparx SM-734 Men's Mesh Lightweight Sports Running Shoes",
    description: 'Durable anti-skid rubber sole, cushioned collar support, trendy athletic design for daily gym & campus running.',
    brand: 'Sparx',
    tags: ['shoe', 'shoes', 'sneaker', 'sneakers', 'sparx', 'sports', 'running'],
    categoryName: 'Footwear & Shoes',
    categorySlug: 'shoes',
    originalPrice: 1399,
    price: 749,
    studentPrice: 649,
    image: 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?w=800&q=80',
    stock: 35,
    rating: 4.4,
    numReviews: 5400,
    isStudentDeal: true,
  },
  {
    _id: 'shoe_campus_north',
    title: "Campus Men's North Running & Casual Sneakers (White/Blue)",
    description: 'Memory tech insole, springy phylon midsole, stylish collegiate contrast stripes, sweat-free mesh exterior.',
    brand: 'Campus',
    tags: ['shoe', 'shoes', 'sneaker', 'sneakers', 'campus', 'white sneakers'],
    categoryName: 'Footwear & Shoes',
    categorySlug: 'shoes',
    originalPrice: 1699,
    price: 899,
    studentPrice: 799,
    image: 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?w=800&q=80',
    stock: 28,
    rating: 4.5,
    numReviews: 3200,
    isStudentDeal: true,
  },
  {
    _id: 'shoe_puma_smash_v2',
    title: "Puma Men's Smash v2 Leather Casual College Sneakers (White)",
    description: 'SoftFoam+ sockliner for instantaneous step-in cushioning, genuine leather upper, timeless tennis court aesthetic.',
    brand: 'Puma',
    tags: ['shoe', 'shoes', 'sneaker', 'sneakers', 'puma', 'leather', 'white sneakers'],
    categoryName: 'Footwear & Shoes',
    categorySlug: 'shoes',
    originalPrice: 3499,
    price: 1499,
    studentPrice: 1299,
    image: 'https://images.unsplash.com/photo-1607522370275-f14206abe5d3?w=800&q=80',
    stock: 20,
    rating: 4.6,
    numReviews: 2400,
    isStudentDeal: true,
  },
  {
    _id: 'shoe_redtape_classic',
    title: "Red Tape Men's Classic Casual White Sneaker Shoes",
    description: 'Perforated upper for ventilation, cushioned footbed, clean minimal white sneaker design for university fashion.',
    brand: 'Red Tape',
    tags: ['shoe', 'shoes', 'sneaker', 'sneakers', 'red tape', 'casual shoes', 'white'],
    categoryName: 'Footwear & Shoes',
    categorySlug: 'shoes',
    originalPrice: 4299,
    price: 1199,
    studentPrice: 999,
    image: 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=800&q=80',
    stock: 25,
    rating: 4.4,
    numReviews: 1850,
    isStudentDeal: true,
  },
  {
    _id: 'shoe_asian_boston01',
    title: "Asian Men's Boston-01 Casual Street Sneakers for College",
    description: 'High-traction TPR sole, dual tone campus styling, soft heel cup protection, stain-resistant synthetic upper.',
    brand: 'Asian',
    tags: ['shoe', 'shoes', 'sneaker', 'sneakers', 'asian', 'casual', 'streetwear'],
    categoryName: 'Footwear & Shoes',
    categorySlug: 'shoes',
    originalPrice: 1499,
    price: 649,
    studentPrice: 549,
    image: 'https://images.unsplash.com/photo-1560769629-975ec94e6a86?w=800&q=80',
    stock: 40,
    rating: 4.2,
    numReviews: 2150,
    isStudentDeal: true,
  },
  {
    _id: 'shoe_bacca_bucci',
    title: "Bacca Bucci Men's Chunky Platform Streetwear Sneakers",
    description: 'Bold chunky sole design, retro color blocking, extra ankle cushion, Flipkart trending fashion sneaker.',
    brand: 'Bacca Bucci',
    tags: ['shoe', 'shoes', 'sneaker', 'sneakers', 'chunky shoes', 'streetwear'],
    categoryName: 'Footwear & Shoes',
    categorySlug: 'shoes',
    originalPrice: 2999,
    price: 1099,
    studentPrice: 949,
    image: 'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?w=800&q=80',
    stock: 18,
    rating: 4.4,
    numReviews: 920,
    isStudentDeal: true,
  },
  {
    _id: 'shoe_kraasa_running',
    title: "Kraasa Men's Lightweight Breathable Running Shoes (Black)",
    description: 'Super budget-friendly college running shoes. Flexible grooved sole, slip-on comfort, easy to wash.',
    brand: 'Kraasa',
    tags: ['shoe', 'shoes', 'sneaker', 'sneakers', 'running', 'cheap shoes', 'black'],
    categoryName: 'Footwear & Shoes',
    categorySlug: 'shoes',
    originalPrice: 999,
    price: 499,
    studentPrice: 399,
    image: 'https://images.unsplash.com/photo-1539185441755-769473a23570?w=800&q=80',
    stock: 45,
    rating: 4.1,
    numReviews: 1400,
    isStudentDeal: true,
  },

  // ================= 3. AUDIO & HEADPHONES (8 REAL FLIPKART PRODUCTS) =================
  {
    _id: 'audio_boat_bassheads100',
    title: 'boAt Bassheads 100 Wired Earphones with Mic (Black Hawk)',
    description: 'Flipkart India #1 Highest Sold Earphones. 10mm dynamic drivers, super extra bass, in-line microphone with 1-click call answer.',
    brand: 'boAt',
    tags: ['headphone', 'headphones', 'earphone', 'earphones', 'boat', 'wired', 'bassheads'],
    categoryName: 'Audio & Wearables',
    categorySlug: 'audio',
    originalPrice: 999,
    price: 349,
    studentPrice: 299,
    image: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=800&q=80',
    stock: 100,
    rating: 4.3,
    numReviews: 24500,
    isStudentDeal: true,
  },
  {
    _id: 'audio_boat_airdopes141',
    title: 'boAt Airdopes 141 True Wireless Earbuds (42H Battery, ENx Noise Reduction)',
    description: 'Instant pair IWP tech, ASAP fast charge (5 min charge = 75 min playtime), IPX4 water resistance for workouts & rain.',
    brand: 'boAt',
    tags: ['headphone', 'headphones', 'earphone', 'earphones', 'earbuds', 'tws', 'boat', 'airdopes'],
    categoryName: 'Audio & Wearables',
    categorySlug: 'audio',
    originalPrice: 4490,
    price: 899,
    studentPrice: 799,
    image: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=800&q=80',
    stock: 60,
    rating: 4.4,
    numReviews: 18200,
    isStudentDeal: true,
  },
  {
    _id: 'audio_boult_z40',
    title: 'Boult Audio Z40 True Wireless Earbuds (60H Playtime, Low Latency Gaming)',
    description: 'Zen Quad Mic Environmental Noise Cancellation, Type-C ultra fast charging, boomX deep bass for movies & music.',
    brand: 'Boult',
    tags: ['headphone', 'headphones', 'earphone', 'earphones', 'earbuds', 'tws', 'boult'],
    categoryName: 'Audio & Wearables',
    categorySlug: 'audio',
    originalPrice: 4999,
    price: 999,
    studentPrice: 849,
    image: 'https://images.unsplash.com/photo-1572536147248-ac59a8abfa4b?w=800&q=80',
    stock: 45,
    rating: 4.3,
    numReviews: 7600,
    isStudentDeal: true,
  },
  {
    _id: 'audio_oneplus_bullets_z2',
    title: 'OnePlus Bullets Wireless Z2 Bluetooth Neckband (Acoustic Red)',
    description: '12.4mm mega bass drivers, 30 hours battery, magnetic clip pause/play, 10 min charge gives 20 hours audio.',
    brand: 'OnePlus',
    tags: ['headphone', 'headphones', 'earphone', 'earphones', 'neckband', 'oneplus', 'bullets'],
    categoryName: 'Audio & Wearables',
    categorySlug: 'audio',
    originalPrice: 2299,
    price: 1499,
    studentPrice: 1349,
    image: 'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=800&q=80',
    stock: 35,
    rating: 4.6,
    numReviews: 12400,
    isStudentDeal: true,
  },
  {
    _id: 'audio_realme_buds2',
    title: 'Realme Buds 2 Wired In-Ear Earphones with 11.2mm Bass Boost',
    description: 'Tangle-free braided jacket cable, built-in magnets, dual microphone setup for clear online college lectures.',
    brand: 'Realme',
    tags: ['headphone', 'headphones', 'earphone', 'earphones', 'realme', 'wired'],
    categoryName: 'Audio & Wearables',
    categorySlug: 'audio',
    originalPrice: 799,
    price: 599,
    studentPrice: 499,
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80',
    stock: 50,
    rating: 4.4,
    numReviews: 6100,
    isStudentDeal: true,
  },
  {
    _id: 'audio_boat_rockerz450',
    title: 'boAt Rockerz 450 Bluetooth On-Ear Wireless Headphones (Hazel Beige)',
    description: '40mm dynamic drivers, soft plush padded ear cups, 15 hours non-stop playback, dual mode (Bluetooth + 3.5mm AUX).',
    brand: 'boAt',
    tags: ['headphone', 'headphones', 'boat', 'rockerz', 'over ear', 'bluetooth'],
    categoryName: 'Audio & Wearables',
    categorySlug: 'audio',
    originalPrice: 3990,
    price: 1299,
    studentPrice: 1099,
    image: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=800&q=80',
    stock: 40,
    rating: 4.5,
    numReviews: 9800,
    isStudentDeal: true,
  },
  {
    _id: 'audio_noise_vs102',
    title: 'Noise Buds VS102 Truly Wireless Earbuds (50H Playtime, Flybird Design)',
    description: 'IPX5 water & sweat resistant, instant wake and pair technology, hands-free Siri & Google Assistant voice support.',
    brand: 'Noise',
    tags: ['headphone', 'headphones', 'earphone', 'earbuds', 'tws', 'noise'],
    categoryName: 'Audio & Wearables',
    categorySlug: 'audio',
    originalPrice: 2999,
    price: 899,
    studentPrice: 749,
    image: 'https://images.unsplash.com/photo-1606220588913-b3aacb4d2f46?w=800&q=80',
    stock: 30,
    rating: 4.2,
    numReviews: 3800,
    isStudentDeal: true,
  },
  {
    _id: 'audio_sony_whch520',
    title: 'Sony WH-CH520 Wireless Bluetooth On-Ear Headphones with DSEE',
    description: 'Huge 50 hours battery life, 360 Reality Audio, Multipoint connection (pair 2 devices simultaneously), lightweight build.',
    brand: 'Sony',
    tags: ['headphone', 'headphones', 'sony', 'wireless', 'over ear', 'dsee'],
    categoryName: 'Audio & Wearables',
    categorySlug: 'audio',
    originalPrice: 4990,
    price: 3990,
    studentPrice: 3490,
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80',
    stock: 15,
    rating: 4.7,
    numReviews: 2900,
    isStudentDeal: true,
  },

  // ================= 4. FASHION & T-SHIRTS (8 REAL FLIPKART PRODUCTS) =================
  {
    _id: 'cloth_allen_solly_polo',
    title: "Allen Solly Men's Solid Regular Fit Pique Cotton Polo T-Shirt",
    description: 'Flipkart Best Seller. 100% combed cotton, ribbed collar with 2-button placket, embroidered stag logo.',
    brand: 'Allen Solly',
    tags: ['tshirt', 't-shirt', 'shirt', 'polo', 'allen solly', 'clothes', 'fashion'],
    categoryName: 'Fashion & Apparel',
    categorySlug: 'fashion',
    originalPrice: 1099,
    price: 549,
    studentPrice: 449,
    image: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&q=80',
    stock: 40,
    rating: 4.4,
    numReviews: 4800,
    isStudentDeal: true,
  },
  {
    _id: 'cloth_roadster_round_neck',
    title: "Roadster Men's Pure Cotton Solid Crew Neck Casual T-Shirt (Navy)",
    description: 'Bio-washed breathable pure cotton, pre-shrunk fabric, perfect daily college outfit under shirts or solo.',
    brand: 'Roadster',
    tags: ['tshirt', 't-shirt', 'shirt', 'roadster', 'round neck', 'clothes', 'navy'],
    categoryName: 'Fashion & Apparel',
    categorySlug: 'fashion',
    originalPrice: 699,
    price: 299,
    studentPrice: 249,
    image: 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=800&q=80',
    stock: 80,
    rating: 4.3,
    numReviews: 6500,
    isStudentDeal: true,
  },
  {
    _id: 'cloth_us_polo_striped',
    title: "U.S. Polo Assn. Men's Striped Collar Casual Polo T-Shirt",
    description: 'Iconic authentic USPA double-horse embroidery, yarn-dyed horizontal stripes, soft stretch cotton blend.',
    brand: 'U.S. Polo Assn.',
    tags: ['tshirt', 't-shirt', 'shirt', 'polo', 'uspa', 'clothes', 'striped'],
    categoryName: 'Fashion & Apparel',
    categorySlug: 'fashion',
    originalPrice: 1799,
    price: 899,
    studentPrice: 799,
    image: 'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=800&q=80',
    stock: 25,
    rating: 4.5,
    numReviews: 1800,
    isStudentDeal: true,
  },
  {
    _id: 'cloth_bewakoof_oversized',
    title: "Bewakoof Men's Cotton Graphic Printed Streetwear Oversized T-Shirt",
    description: 'Trendy drop-shoulder baggy fit, 220 GSM heavy cotton fabric, vibrant anime/college typography screen print.',
    brand: 'Bewakoof',
    tags: ['tshirt', 't-shirt', 'shirt', 'bewakoof', 'oversized', 'graphic tee', 'clothes'],
    categoryName: 'Fashion & Apparel',
    categorySlug: 'fashion',
    originalPrice: 1299,
    price: 499,
    studentPrice: 399,
    image: 'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=800&q=80',
    stock: 35,
    rating: 4.4,
    numReviews: 3100,
    isStudentDeal: true,
  },
  {
    _id: 'cloth_hrx_gym_tee',
    title: 'HRX by Hrithik Roshan Active Wear Rapid-Dry Athletic T-Shirt',
    description: 'Rapid-dry moisture management technology keeps you cool during sports, workouts, and humid college walks.',
    brand: 'HRX',
    tags: ['tshirt', 't-shirt', 'shirt', 'hrx', 'gym', 'active wear', 'sports'],
    categoryName: 'Fashion & Apparel',
    categorySlug: 'fashion',
    originalPrice: 899,
    price: 449,
    studentPrice: 379,
    image: 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?w=800&q=80',
    stock: 45,
    rating: 4.3,
    numReviews: 2900,
    isStudentDeal: true,
  },
  {
    _id: 'cloth_levis_logo_tee',
    title: "Levi's Men's Classic Brand Batwing Logo 100% Cotton T-Shirt",
    description: 'Original iconic Levi’s red housemark batwing logo, non-stretch soft cotton jersey, timeless collegiate wardrobe staple.',
    brand: "Levi's",
    tags: ['tshirt', 't-shirt', 'shirt', 'levis', 'logo', 'clothes', 'red'],
    categoryName: 'Fashion & Apparel',
    categorySlug: 'fashion',
    originalPrice: 1599,
    price: 799,
    studentPrice: 699,
    image: 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&q=80',
    stock: 30,
    rating: 4.6,
    numReviews: 1950,
    isStudentDeal: true,
  },
  {
    _id: 'cloth_peter_england_shirt',
    title: "Peter England Men's Slim Fit 100% Cotton Casual Full Sleeve Shirt",
    description: 'Semi-spread collar, button-down front, breathable poplin weave, perfect for university vivas and presentations.',
    brand: 'Peter England',
    tags: ['shirt', 'shirts', 'peter england', 'formal shirt', 'casual shirt', 'clothes'],
    categoryName: 'Fashion & Apparel',
    categorySlug: 'fashion',
    originalPrice: 1499,
    price: 699,
    studentPrice: 599,
    image: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80',
    stock: 22,
    rating: 4.4,
    numReviews: 1200,
    isStudentDeal: true,
  },
  {
    _id: 'cloth_campus_hoodie',
    title: 'Campus Crew Unisex Premium Heavy Cotton Fleece College Hoodie',
    description: 'Thick 350 GSM brushed interior fleece, kangaroo pocket, double-lined hood with metal eyelets for winter campus days.',
    brand: 'Campus Crew',
    tags: ['hoodie', 'hoodies', 'winter wear', 'sweater', 'tshirt', 'clothes'],
    categoryName: 'Fashion & Apparel',
    categorySlug: 'fashion',
    originalPrice: 1999,
    price: 899,
    studentPrice: 799,
    image: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=800&q=80',
    stock: 30,
    rating: 4.7,
    numReviews: 870,
    isStudentDeal: true,
  },

  // ================= 5. WATCHES & SMARTWATCHES (7 REAL FLIPKART PRODUCTS) =================
  {
    _id: 'watch_fastrack_analog',
    title: "Fastrack Casual Analog Black Dial Water Resistant Watch for Men",
    description: 'Flipkart Legend. Rugged mineral glass, flexible polyurethane strap, 50m water resistance, bold youthful youth dials.',
    brand: 'Fastrack',
    tags: ['watch', 'watches', 'fastrack', 'analog watch', 'black watch'],
    categoryName: 'Watches & Wearables',
    categorySlug: 'watches',
    originalPrice: 1495,
    price: 799,
    studentPrice: 699,
    image: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=800&q=80',
    stock: 45,
    rating: 4.4,
    numReviews: 7800,
    isStudentDeal: true,
  },
  {
    _id: 'watch_noise_colorfit_pulse2',
    title: 'Noise ColorFit Pulse 2 Max 1.85" Bluetooth Calling Smartwatch',
    description: 'Tru Sync Bluetooth calling, 550 nits peak brightness display, 100 sports modes, 10-day battery, heart & SpO2 tracking.',
    brand: 'Noise',
    tags: ['watch', 'watches', 'smartwatch', 'noise', 'calling watch'],
    categoryName: 'Watches & Wearables',
    categorySlug: 'watches',
    originalPrice: 5999,
    price: 1199,
    studentPrice: 999,
    image: 'https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?w=800&q=80',
    stock: 55,
    rating: 4.3,
    numReviews: 14200,
    isStudentDeal: true,
  },
  {
    _id: 'watch_boat_wave_call',
    title: 'boAt Wave Call Smartwatch with 1.69" HD Curved Display & Dial Pad',
    description: 'Built-in dial pad and microphone for calling, 150+ customizable watch faces, IP68 water resistance.',
    brand: 'boAt',
    tags: ['watch', 'watches', 'smartwatch', 'boat', 'calling watch'],
    categoryName: 'Watches & Wearables',
    categorySlug: 'watches',
    originalPrice: 7990,
    price: 1099,
    studentPrice: 949,
    image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80',
    stock: 40,
    rating: 4.3,
    numReviews: 9100,
    isStudentDeal: true,
  },
  {
    _id: 'watch_fireboltt_ninja_call',
    title: 'Fire-Boltt Ninja Call Pro Plus 1.83" Bluetooth Calling Smartwatch',
    description: 'AI Voice assistant, 120+ sports tracking modes, metal frame casing, 280mAh battery with quick magnetic charger.',
    brand: 'Fire-Boltt',
    tags: ['watch', 'watches', 'smartwatch', 'fireboltt', 'calling watch'],
    categoryName: 'Watches & Wearables',
    categorySlug: 'watches',
    originalPrice: 9999,
    price: 1299,
    studentPrice: 1099,
    image: 'https://images.unsplash.com/photo-1579586337278-3befd40fd17a?w=800&q=80',
    stock: 35,
    rating: 4.2,
    numReviews: 11200,
    isStudentDeal: true,
  },
  {
    _id: 'watch_titan_karishma',
    title: 'Titan Karishma Analog Champagne Dial Men Watch with Leather Strap',
    description: 'Classy formal look from Titan. Gold-tone casing, genuine brown leather band, 3-hand analog quartz precision.',
    brand: 'Titan',
    tags: ['watch', 'watches', 'titan', 'analog watch', 'formal watch'],
    categoryName: 'Watches & Wearables',
    categorySlug: 'watches',
    originalPrice: 2195,
    price: 1595,
    studentPrice: 1445,
    image: 'https://images.unsplash.com/photo-1533139502658-0198f920d8e8?w=800&q=80',
    stock: 20,
    rating: 4.6,
    numReviews: 3400,
    isStudentDeal: true,
  },
  {
    _id: 'watch_casio_vintage',
    title: 'Casio Vintage Digital Stainless Steel Water Resistant Watch (A158WA)',
    description: 'The viral classic retro digital watch. Daily alarm, 1/100 sec stopwatch, LED micro-light, 7-year battery life.',
    brand: 'Casio',
    tags: ['watch', 'watches', 'casio', 'digital watch', 'vintage watch'],
    categoryName: 'Watches & Wearables',
    categorySlug: 'watches',
    originalPrice: 1895,
    price: 1695,
    studentPrice: 1545,
    image: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=800&q=80',
    stock: 25,
    rating: 4.7,
    numReviews: 4900,
    isStudentDeal: true,
  },
  {
    _id: 'watch_sonata_volt',
    title: 'Sonata Volt Analog Black Dial Casual Silicone Strap Watch',
    description: 'Ultra affordable everyday campus watch. Sturdy polycarbonate case, comfortable silicone band, water resistant.',
    brand: 'Sonata',
    tags: ['watch', 'watches', 'sonata', 'analog watch', 'cheap watch'],
    categoryName: 'Watches & Wearables',
    categorySlug: 'watches',
    originalPrice: 899,
    price: 549,
    studentPrice: 479,
    image: 'https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=800&q=80',
    stock: 50,
    rating: 4.3,
    numReviews: 2800,
    isStudentDeal: true,
  },

  // ================= 6. LAPTOPS & COMPUTERS (8 REAL FLIPKART SALE PRICES) =================
  {
    _id: 'lap_acer_aspire_lite',
    title: 'Acer Aspire Lite 15.6" FHD (AMD Ryzen 3 5300U / 8GB RAM / 512GB SSD)',
    description: 'Steel Gray, 1.59 kg thin and light metal design, Windows 11 Home, Type-C port. Ideal for college notes, coding & streaming.',
    brand: 'Acer',
    tags: ['laptop', 'laptops', 'computer', 'acer', 'ryzen', 'coding'],
    categoryName: 'Laptops',
    categorySlug: 'laptops',
    originalPrice: 44990,
    price: 27990,
    studentPrice: 25990,
    image: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=800&q=80',
    stock: 20,
    rating: 4.4,
    numReviews: 1250,
    isStudentDeal: true,
  },
  {
    _id: 'lap_hp_15s',
    title: 'HP 15s 15.6" FHD Thin & Light Laptop (AMD Ryzen 3 7320U / 8GB / 512GB SSD)',
    description: 'Natural Silver finish, dual speakers, HP True Vision 720p HD camera, fast charging battery (50% in 45 mins).',
    brand: 'HP',
    tags: ['laptop', 'laptops', 'computer', 'hp', 'windows', 'ryzen'],
    categoryName: 'Laptops',
    categorySlug: 'laptops',
    originalPrice: 47990,
    price: 32990,
    studentPrice: 30990,
    image: 'https://images.unsplash.com/photo-1541807084-5c52b6b3adef?w=800&q=80',
    stock: 18,
    rating: 4.5,
    numReviews: 3100,
    isStudentDeal: true,
  },
  {
    _id: 'lap_lenovo_ideapad_3',
    title: 'Lenovo IdeaPad Slim 3 15.6" FHD (Intel Core i3 12th Gen / 8GB / 512GB SSD)',
    description: 'Arctic Grey, Dolby Audio speakers, privacy shutter webcam, Rapid Charge. Top choice for engineering and BCA students.',
    brand: 'Lenovo',
    tags: ['laptop', 'laptops', 'computer', 'lenovo', 'ideapad', 'intel', 'i3'],
    categoryName: 'Laptops',
    categorySlug: 'laptops',
    originalPrice: 56990,
    price: 35990,
    studentPrice: 33490,
    image: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=800&q=80',
    stock: 15,
    rating: 4.4,
    numReviews: 2400,
    isStudentDeal: true,
  },
  {
    _id: 'lap_asus_vivobook_15',
    title: 'ASUS Vivobook 15 (Intel Core i5 12th Gen / 16GB RAM / 512GB SSD / Win 11)',
    description: '180-degree lay-flat hinge, fingerprint sensor login, antimicrobial guard protection, backlit keyboard for late-night projects.',
    brand: 'ASUS',
    tags: ['laptop', 'laptops', 'computer', 'asus', 'vivobook', 'intel', 'i5'],
    categoryName: 'Laptops',
    categorySlug: 'laptops',
    originalPrice: 64990,
    price: 44990,
    studentPrice: 41990,
    image: 'https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?w=800&q=80',
    stock: 12,
    rating: 4.6,
    numReviews: 1800,
    isStudentDeal: true,
  },
  {
    _id: 'lap_dell_15',
    title: 'Dell 15 Laptop (Intel Core i3 12th Gen / 8GB RAM / 512GB SSD / Win 11)',
    description: 'Carbon Black finish, lift hinge for ergonomic typing, ExpressCharge, anti-glare narrow border WVA display.',
    brand: 'Dell',
    tags: ['laptop', 'laptops', 'computer', 'dell', 'intel'],
    categoryName: 'Laptops',
    categorySlug: 'laptops',
    originalPrice: 51990,
    price: 36990,
    studentPrice: 34490,
    image: 'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?w=800&q=80',
    stock: 14,
    rating: 4.3,
    numReviews: 1500,
    isStudentDeal: true,
  },
  {
    _id: 'lap_asus_tuf_f15',
    title: 'ASUS TUF Gaming F15 (Intel Core i5 11th Gen / RTX 2050 4GB GPU / 144Hz)',
    description: 'Military-grade toughness, dual fan anti-dust cooling, RGB backlit keyboard, ideal for AI/ML machine learning & gaming.',
    brand: 'ASUS',
    tags: ['laptop', 'laptops', 'gaming laptop', 'asus', 'tuf', 'rtx', 'gpu'],
    categoryName: 'Laptops',
    categorySlug: 'laptops',
    originalPrice: 72990,
    price: 48990,
    studentPrice: 45990,
    image: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?w=800&q=80',
    stock: 10,
    rating: 4.7,
    numReviews: 2900,
    isStudentDeal: true,
  },
  {
    _id: 'lap_macbook_air_m1',
    title: 'Apple MacBook Air M1 (8GB Unified RAM / 256GB SSD / Retina Display)',
    description: 'Legendary battery efficiency (18 hours), silent fanless design, aluminum unibody, blazing fast Xcode & VS Code execution.',
    brand: 'Apple',
    tags: ['laptop', 'laptops', 'mac', 'macbook', 'apple', 'air', 'm1'],
    categoryName: 'Laptops',
    categorySlug: 'laptops',
    originalPrice: 92900,
    price: 62990,
    studentPrice: 58990,
    image: 'https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?w=800&q=80',
    stock: 15,
    rating: 4.9,
    numReviews: 8900,
    isStudentDeal: true,
  },
  {
    _id: 'lap_macbook_air_m2',
    title: 'Apple MacBook Air M2 - 8GB / 256GB SSD (Midnight Blue)',
    description: '13.6-inch Liquid Retina Display, 1080p FaceTime HD Camera, MagSafe 3 charging port, supercharged M2 architecture.',
    brand: 'Apple',
    tags: ['laptop', 'laptops', 'mac', 'macbook', 'apple', 'air', 'm2'],
    categoryName: 'Laptops',
    categorySlug: 'laptops',
    originalPrice: 99900,
    price: 86900,
    studentPrice: 79900,
    image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=800&q=80',
    stock: 8,
    rating: 4.9,
    numReviews: 2100,
    isStudentDeal: true,
  },

  // ================= 7. MOBILES & ACCESSORIES (8 REAL FLIPKART PRODUCTS) =================
  {
    _id: 'mob_iphone_13',
    title: 'Apple iPhone 13 (128GB - Midnight)',
    description: 'A15 Bionic chip, Super Retina XDR OLED display, Cinematic mode 1080p 30fps recording, ceramic shield protection.',
    brand: 'Apple',
    tags: ['mobile', 'mobiles', 'phone', 'phones', 'iphone', 'apple', 'iphone 13'],
    categoryName: 'Mobiles & Accessories',
    categorySlug: 'mobiles',
    originalPrice: 59900,
    price: 48990,
    studentPrice: 45990,
    image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=800&q=80',
    stock: 12,
    rating: 4.8,
    numReviews: 14500,
    isStudentDeal: true,
  },
  {
    _id: 'mob_oneplus_nord_ce3_lite',
    title: 'OnePlus Nord CE 3 Lite 5G (Chromatic Gray, 8GB RAM / 128GB Storage)',
    description: '108MP camera, 67W SUPERVOOC fast charge, 120Hz large display, dual stereo speakers with 200% ultra volume mode.',
    brand: 'OnePlus',
    tags: ['mobile', 'mobiles', 'phone', 'phones', 'oneplus', 'nord', '5g'],
    categoryName: 'Mobiles & Accessories',
    categorySlug: 'mobiles',
    originalPrice: 19999,
    price: 17499,
    studentPrice: 16499,
    image: 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=800&q=80',
    stock: 20,
    rating: 4.4,
    numReviews: 7800,
    isStudentDeal: true,
  },
  {
    _id: 'mob_realme_12_pro',
    title: 'Realme 12 Pro 5G (Submarine Blue, 8GB RAM / 128GB Storage)',
    description: 'Luxury watch-inspired vegan leather design, Sony IMX882 OIS camera, 120Hz curved vision OLED display.',
    brand: 'Realme',
    tags: ['mobile', 'mobiles', 'phone', 'phones', 'realme', '5g'],
    categoryName: 'Mobiles & Accessories',
    categorySlug: 'mobiles',
    originalPrice: 29999,
    price: 21999,
    studentPrice: 20499,
    image: 'https://images.unsplash.com/photo-1580910051074-3eb694886505?w=800&q=80',
    stock: 18,
    rating: 4.5,
    numReviews: 4200,
    isStudentDeal: true,
  },
  {
    _id: 'mob_redmi_13c_5g',
    title: 'Redmi 13C 5G (Starlight Black, 4GB RAM / 128GB Storage)',
    description: 'MediaTek Dimensity 6100+ 5G processor, 50MP AI dual camera, 5000mAh battery with Corning Gorilla Glass.',
    brand: 'Redmi',
    tags: ['mobile', 'mobiles', 'phone', 'phones', 'redmi', 'cheap phone', '5g'],
    categoryName: 'Mobiles & Accessories',
    categorySlug: 'mobiles',
    originalPrice: 13999,
    price: 9999,
    studentPrice: 9299,
    image: 'https://images.unsplash.com/photo-1567581935884-3349723552ca?w=800&q=80',
    stock: 30,
    rating: 4.3,
    numReviews: 5400,
    isStudentDeal: true,
  },
  {
    _id: 'mob_samsung_m14',
    title: 'Samsung Galaxy M14 5G (Smoky Teal, 6GB RAM / 128GB Storage)',
    description: 'Monster 6000mAh battery, 50MP triple camera, Exynos 1330 5nm octa-core processor, 2 OS updates promised.',
    brand: 'Samsung',
    tags: ['mobile', 'mobiles', 'phone', 'phones', 'samsung', 'galaxy', '5g'],
    categoryName: 'Mobiles & Accessories',
    categorySlug: 'mobiles',
    originalPrice: 17990,
    price: 11990,
    studentPrice: 10990,
    image: 'https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?w=800&q=80',
    stock: 22,
    rating: 4.4,
    numReviews: 6100,
    isStudentDeal: true,
  },
  {
    _id: 'acc_mi_powerbank_20000',
    title: 'Mi 20000mAh 18W Fast Charging Power Bank 3i (Triple Output)',
    description: 'Charges 3 devices simultaneously, dual input (Micro-USB and Type-C), 12-layer advanced circuit protection.',
    brand: 'Mi',
    tags: ['powerbank', 'power bank', 'mi', 'charger', 'mobile accessories'],
    categoryName: 'Mobiles & Accessories',
    categorySlug: 'mobiles',
    originalPrice: 2199,
    price: 1699,
    studentPrice: 1499,
    image: 'https://images.unsplash.com/photo-1609592424350-51c38586c91a?w=800&q=80',
    stock: 40,
    rating: 4.5,
    numReviews: 11400,
    isStudentDeal: true,
  },
  {
    _id: 'acc_portronics_adapter',
    title: 'Portronics Adapto 20W Type-C Dual Port Fast Wall Charger',
    description: 'Power Delivery (PD) & Quick Charge (QC 3.0), charges iPhones & Android phones up to 50% in only 30 minutes.',
    brand: 'Portronics',
    tags: ['charger', 'adapter', 'fast charger', 'type-c', 'mobile accessories'],
    categoryName: 'Mobiles & Accessories',
    categorySlug: 'mobiles',
    originalPrice: 899,
    price: 449,
    studentPrice: 379,
    image: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=800&q=80',
    stock: 60,
    rating: 4.4,
    numReviews: 3200,
    isStudentDeal: true,
  },
  {
    _id: 'acc_boat_typec_cable',
    title: 'boAt Deuce 300 1.5M Fast Charging & Data Sync Type-C Cable',
    description: 'Durable braided jacket cable, 3A fast charging, unbreakable aluminum alloy shell, 10,000+ bends lifespan.',
    brand: 'boAt',
    tags: ['cable', 'type-c', 'boat', 'charging cable', 'wire'],
    categoryName: 'Mobiles & Accessories',
    categorySlug: 'mobiles',
    originalPrice: 499,
    price: 199,
    studentPrice: 159,
    image: 'https://images.unsplash.com/photo-1541658016709-82535e94bc69?w=800&q=80',
    stock: 90,
    rating: 4.3,
    numReviews: 5800,
    isStudentDeal: true,
  },

  // ================= 8. STATIONERY & STUDY ESSENTIALS (7 REAL FLIPKART PRODUCTS) =================
  {
    _id: 'stat_classmate_notebooks',
    title: 'Classmate Pulse Spiral Bound Notebook (Pack of 6, 300 Pages Each)',
    description: 'High-grade 70 GSM elemental chlorine-free paper, micro-perforated sheets, water-resistant poly covers for engineering & medical notes.',
    brand: 'Classmate',
    tags: ['notebook', 'notebooks', 'copy', 'spiral', 'classmate', 'stationery', 'notes', 'book'],
    categoryName: 'Study & Stationery',
    categorySlug: 'stationery',
    originalPrice: 390,
    price: 249,
    studentPrice: 209,
    image: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800&q=80',
    stock: 70,
    rating: 4.8,
    numReviews: 4800,
    isStudentDeal: true,
  },
  {
    _id: 'stat_casio_calculator',
    title: 'Casio FX-991CW ClassWiz Non-Programmable Scientific Calculator',
    description: 'Officially allowed in college semester exams (540+ functions). High-resolution 4-gradation natural textbook display.',
    brand: 'Casio',
    tags: ['calculator', 'scientific calculator', 'casio', 'engineering', 'stationery'],
    categoryName: 'Study & Stationery',
    categorySlug: 'stationery',
    originalPrice: 1495,
    price: 1195,
    studentPrice: 1045,
    image: 'https://images.unsplash.com/photo-1611125832047-1d7ad1e8e485?w=800&q=80',
    stock: 35,
    rating: 4.9,
    numReviews: 6200,
    isStudentDeal: true,
  },
  {
    _id: 'stat_parker_pen',
    title: 'Parker Vector Stainless Steel Chrome Trim Rollerball Pen',
    description: 'Timeless brushed stainless steel body, ultra-smooth FreeInk rollerball technology, refillable blue ink.',
    brand: 'Parker',
    tags: ['pen', 'pens', 'parker', 'stationery', 'rollerball'],
    categoryName: 'Study & Stationery',
    categorySlug: 'stationery',
    originalPrice: 350,
    price: 249,
    studentPrice: 209,
    image: 'https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?w=800&q=80',
    stock: 50,
    rating: 4.6,
    numReviews: 2400,
    isStudentDeal: true,
  },
  {
    _id: 'stat_cello_butterflow',
    title: 'Cello Butterflow Classic Blue Ball Pens (Pack of 20 Pens)',
    description: 'India’s favorite exam pen. Lubriflow ink system for effortless smooth gliding writing speed without smudging.',
    brand: 'Cello',
    tags: ['pen', 'pens', 'cello', 'butterflow', 'stationery', 'ball pen'],
    categoryName: 'Study & Stationery',
    categorySlug: 'stationery',
    originalPrice: 200,
    price: 149,
    studentPrice: 119,
    image: 'https://images.unsplash.com/photo-1585336261026-418074c503b4?w=800&q=80',
    stock: 80,
    rating: 4.7,
    numReviews: 3900,
    isStudentDeal: true,
  },
  {
    _id: 'stat_thermal_flask',
    title: 'Milton Thermosteel Insulated College Thermal Flask (750ml, Silver)',
    description: 'Double-walled vacuum insulated 18/8 food grade steel. Keeps water icy cold or piping hot for 24 hours on campus.',
    brand: 'Milton',
    tags: ['bottle', 'flask', 'water bottle', 'thermal', 'milton', 'college essentials'],
    categoryName: 'Study & Stationery',
    categorySlug: 'stationery',
    originalPrice: 999,
    price: 499,
    studentPrice: 399,
    image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=800&q=80',
    stock: 45,
    rating: 4.7,
    numReviews: 2900,
    isStudentDeal: true,
  },
  {
    _id: 'stat_bed_table',
    title: 'Multi-Angle Foldable Bed Laptop Desk Table with Cup & iPad Slot',
    description: 'Engineered wood surface with smooth edges, sturdy non-slip aluminum alloy legs, built-in drawer for study from hostel bed.',
    brand: 'NEXO Living',
    tags: ['table', 'desk', 'laptop table', 'bed table', 'hostel essentials', 'study'],
    categoryName: 'Study & Stationery',
    categorySlug: 'stationery',
    originalPrice: 999,
    price: 449,
    studentPrice: 379,
    image: 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=800&q=80',
    stock: 30,
    rating: 4.4,
    numReviews: 1650,
    isStudentDeal: true,
  },
  {
    _id: 'stat_kangaro_combo',
    title: 'Kangaro Heavy Duty College Stapler & Punching Machine Combo',
    description: 'Essential for college project binding & assignment submission. Includes 2 boxes of 1000 staples free.',
    brand: 'Kangaro',
    tags: ['stapler', 'punching machine', 'kangaro', 'stationery', 'assignment'],
    categoryName: 'Study & Stationery',
    categorySlug: 'stationery',
    originalPrice: 320,
    price: 199,
    studentPrice: 159,
    image: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=800&q=80',
    stock: 40,
    rating: 4.5,
    numReviews: 890,
    isStudentDeal: true,
  },
];

// ⚡ In-memory cache for dynamically generated search products so getProductById can find them instantly
const DYNAMIC_PRODUCTS_CACHE = new Map();

// 🎨 Real category presets with authentic Flipkart branding, prices & high-res e-commerce images
const CATEGORY_PRESETS = {
  cycle: {
    categoryName: 'Cycles & Fitness',
    categorySlug: 'fitness',
    images: [
      'https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=800&q=80',
      'https://images.unsplash.com/photo-1532298229144-0ec0c57515c7?w=800&q=80',
      'https://images.unsplash.com/photo-1507035895480-2b3156c31fc8?w=800&q=80',
      'https://images.unsplash.com/photo-1576435728678-68d0fbf94e91?w=800&q=80',
    ],
    brands: ['Hero', 'Hercules', 'Firefox', 'Leader', 'Avon'],
    basePrice: 5999,
    mrp: 11999,
  },
  camera: {
    categoryName: 'Cameras & Photography',
    categorySlug: 'cameras',
    images: [
      'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=800&q=80',
      'https://images.unsplash.com/photo-1502920917128-1aa500764cbd?w=800&q=80',
      'https://images.unsplash.com/photo-1512790182412-b19e6d62bc39?w=800&q=80',
      'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=800&q=80',
    ],
    brands: ['Canon', 'Sony', 'Nikon', 'GoPro', 'Fujifilm'],
    basePrice: 28990,
    mrp: 39990,
  },
  speaker: {
    categoryName: 'Audio & Wearables',
    categorySlug: 'audio',
    images: [
      'https://images.unsplash.com/photo-1545454675-3531b543be5d?w=800&q=80',
      'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=800&q=80',
      'https://images.unsplash.com/photo-1589003077984-894e133dabab?w=800&q=80',
    ],
    brands: ['boAt', 'JBL', 'Sony', 'Portronics', 'Mivi'],
    basePrice: 1299,
    mrp: 2999,
  },
  keyboard: {
    categoryName: 'Computer Accessories',
    categorySlug: 'accessories',
    images: [
      'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=800&q=80',
      'https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?w=800&q=80',
    ],
    brands: ['Logitech', 'Zebronics', 'Redgear', 'HP', 'Dell'],
    basePrice: 899,
    mrp: 1999,
  },
  mouse: {
    categoryName: 'Computer Accessories',
    categorySlug: 'accessories',
    images: [
      'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=800&q=80',
      'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?w=800&q=80',
    ],
    brands: ['Logitech', 'HP', 'Lenovo', 'Dell', 'Zebronics'],
    basePrice: 499,
    mrp: 1199,
  },
  perfume: {
    categoryName: 'Fragrances & Grooming',
    categorySlug: 'grooming',
    images: [
      'https://images.unsplash.com/photo-1523293182086-7651a899d37f?w=800&q=80',
      'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=800&q=80',
    ],
    brands: ['Wild Stone', 'Fogg', 'Denver', 'Bella Vita', 'Park Avenue'],
    basePrice: 349,
    mrp: 699,
  },
  trimmer: {
    categoryName: 'Personal Grooming',
    categorySlug: 'grooming',
    images: [
      'https://images.unsplash.com/photo-1621607512214-68297480165e?w=800&q=80',
      'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=800&q=80',
    ],
    brands: ['Philips', 'Nova', 'Mi', 'Bombay Shaving Co', 'Havells'],
    basePrice: 899,
    mrp: 1795,
  },
  fan: {
    categoryName: 'Hostel Appliances',
    categorySlug: 'appliances',
    images: [
      'https://images.unsplash.com/photo-1618941716939-553df3c6c278?w=800&q=80',
    ],
    brands: ['Bajaj', 'Usha', 'Crompton', 'Orient'],
    basePrice: 1299,
    mrp: 2490,
  },
  iron: {
    categoryName: 'Hostel Appliances',
    categorySlug: 'appliances',
    images: [
      'https://images.unsplash.com/photo-1585659722983-3a675dabf23d?w=800&q=80',
    ],
    brands: ['Philips', 'Bajaj', 'Morphy Richards', 'Usha'],
    basePrice: 699,
    mrp: 1499,
  },
  kettle: {
    categoryName: 'Hostel Appliances',
    categorySlug: 'appliances',
    images: [
      'https://images.unsplash.com/photo-1594213114663-d94db9b17125?w=800&q=80',
    ],
    brands: ['Pigeon', 'Prestige', 'Havells', 'Milton'],
    basePrice: 599,
    mrp: 1295,
  },
  jacket: {
    categoryName: 'Fashion & Apparel',
    categorySlug: 'fashion',
    images: [
      'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&q=80',
      'https://images.unsplash.com/photo-1544022613-e87ca75a784a?w=800&q=80',
    ],
    brands: ['Roadster', 'Puma', 'Fort Collins', 'Allen Solly'],
    basePrice: 1199,
    mrp: 2999,
  },
  jeans: {
    categoryName: 'Fashion & Apparel',
    categorySlug: 'fashion',
    images: [
      'https://images.unsplash.com/photo-1542272604-780c96856542?w=800&q=80',
      'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=800&q=80',
    ],
    brands: ['Levi\'s', 'Spykar', 'Roadster', 'Flying Machine'],
    basePrice: 999,
    mrp: 2499,
  },
  sunglasses: {
    categoryName: 'Fashion Accessories',
    categorySlug: 'accessories',
    images: [
      'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&q=80',
      'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=800&q=80',
    ],
    brands: ['Fastrack', 'Vincent Chase', 'Ray-Ban', 'Peter Jones'],
    basePrice: 699,
    mrp: 1999,
  },
  bottle: {
    categoryName: 'Study & Stationery',
    categorySlug: 'stationery',
    images: [
      'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=800&q=80',
      'https://images.unsplash.com/photo-1523362628745-0c100150b504?w=800&q=80',
    ],
    brands: ['Milton', 'Cello', 'Borosil', 'NEXO Living'],
    basePrice: 449,
    mrp: 999,
  },
};

const GENERIC_PRODUCT_IMAGES = [
  'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80',
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80',
  'https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=800&q=80',
  'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=800&q=80',
  'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=800&q=80',
];

// 🚀 Universal Dynamic Catalog Generator for Any Query
function generateDynamicProducts(query) {
  const cleanQuery = query.trim();
  const lowerQuery = cleanQuery.toLowerCase();
  
  // Find matching preset key
  let matchedKey = Object.keys(CATEGORY_PRESETS).find(
    (k) => lowerQuery.includes(k) || k.includes(lowerQuery)
  );
  const preset = matchedKey ? CATEGORY_PRESETS[matchedKey] : null;

  const results = [];
  const count = 6;
  const brandList = preset?.brands || ['NEXO Pro', 'Campus Elite', 'Prime Gear', 'Swift India', 'Urban Max', 'Apex'];
  const imageList = preset?.images || GENERIC_PRODUCT_IMAGES;
  const categoryName = preset?.categoryName || 'Campus & College Deals';
  const categorySlug = preset?.categorySlug || 'general';

  for (let i = 0; i < count; i++) {
    const brand = brandList[i % brandList.length];
    const image = imageList[i % imageList.length];
    const baseSellingPrice = preset
      ? Math.round(preset.basePrice * (1 + i * 0.18))
      : Math.round(599 + i * 220);
    const originalPrice = preset
      ? Math.round(preset.mrp * (1 + i * 0.18))
      : Math.round(baseSellingPrice * 1.85);
    const studentPrice = Math.round(baseSellingPrice * 0.88);

    const titleVariants = [
      'Flipkart #1 Best Seller (Campus Edition)',
      'High Performance All-Weather Series',
      'Ultra Durable Daily College Series',
      'Smart Edition with Quick Delivery',
      'Heavy Duty Ergonomic Design',
      'Premium Top Rated Edition'
    ];

    const capitalizedQuery = cleanQuery.charAt(0).toUpperCase() + cleanQuery.slice(1);
    const title = `${brand} ${capitalizedQuery} - ${titleVariants[i % titleVariants.length]}`;
    const cleanSlug = lowerQuery.replace(/[^a-z0-9]/g, '_');
    const id = `dyn_${cleanSlug}_${i}`;

    const prod = {
      _id: id,
      title,
      description: `Flipkart Verified ${brand} ${cleanQuery} specially curated for college & hostel students. High durability, authentic warranty, and fast campus delivery.`,
      brand,
      tags: [lowerQuery, brand.toLowerCase(), categorySlug, 'student deal', 'flipkart assured'],
      categoryName,
      categorySlug,
      originalPrice,
      price: baseSellingPrice,
      studentPrice,
      image,
      images: [
        image,
        imageList[(i + 1) % imageList.length],
        imageList[(i + 2) % imageList.length],
      ],
      stock: 12 + i * 6,
      rating: parseFloat((4.3 + (i % 5) * 0.1).toFixed(1)),
      numReviews: 480 + i * 350,
      isStudentDeal: true,
      specifications: {
        'In The Box': `1 Unit ${capitalizedQuery}, User Manual, Authentic Warranty Card`,
        'Model Name': `${brand.toUpperCase()}-STU-${200 + i}`,
        'Color': ['Classic Black', 'Navy Blue', 'Silver Grey', 'Matte Finish'][i % 4],
        'Suitable For': 'College Students, Hostel Use, Daily Transit',
        'Warranty': '1 Year Brand Manufacturer Warranty (Campus Replacement Covered)',
      }
    };

    DYNAMIC_PRODUCTS_CACHE.set(id, prod);
    results.push(prod);
  }

  return results;
}

// 🔍 Helper: Expand user query with synonyms
function expandQueryWords(searchQuery) {
  const clean = searchQuery.trim().toLowerCase();
  const words = clean.split(/\s+/).filter(Boolean);
  const expanded = new Set(words);
  expanded.add(clean);

  words.forEach((w) => {
    // Direct synonym lookup
    if (SYNONYM_MAP[w]) {
      SYNONYM_MAP[w].forEach((syn) => expanded.add(syn));
    }
    // Partial synonym match (e.g. "shoes" -> matches "shoe")
    Object.keys(SYNONYM_MAP).forEach((k) => {
      if (w.includes(k) || k.includes(w)) {
        SYNONYM_MAP[k].forEach((syn) => expanded.add(syn));
      }
    });
  });

  return Array.from(expanded);
}

// @desc    Get all products with Flipkart-Style Accurate Search & Prices
// @route   GET /api/products
exports.getProducts = async (req, res) => {
  try {
    const { search, category, sort } = req.query;

    // Start with complete Master Catalog (always dependable)
    let results = [...MASTER_PRODUCTS];

    // Merge with any custom products in MongoDB if available
    try {
      const dbProducts = await Product.find({}).limit(50);
      if (dbProducts && dbProducts.length > 0) {
        const masterIds = new Set(results.map((m) => m._id));
        dbProducts.forEach((p) => {
          const id = p._id.toString();
          if (!masterIds.has(id)) {
            results.push({
              _id: id,
              title: p.title,
              description: p.description,
              brand: p.brand || '',
              tags: p.tags || [],
              categoryName: p.category?.name || 'General',
              categorySlug: p.category?.slug || 'general',
              originalPrice: p.originalPrice,
              price: p.price,
              studentPrice: p.studentPrice,
              image: p.image || p.images?.[0] || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80',
              stock: p.stock || 10,
              rating: p.rating || 4.5,
              numReviews: p.numReviews || 100,
              isStudentDeal: p.isStudentDeal !== false,
            });
          }
        });
      }
    } catch (e) {
      // DB offline - Master Catalog handles everything smoothly
    }

    // 1. Filter by Category if selected
    if (category && category !== 'All') {
      const catLower = category.toLowerCase();
      results = results.filter((p) => {
        const pCat = (p.categoryName || '').toLowerCase();
        const pSlug = (p.categorySlug || '').toLowerCase();
        return pCat.includes(catLower) || pSlug.includes(catLower) || catLower.includes(pCat);
      });
    }

    // 2. Flipkart Smart Search Filter (Exact match + Synonyms + Tags + Brand)
    if (search && search.trim()) {
      const searchTerms = expandQueryWords(search);

      results = results.filter((item) => {
        const title = (item.title || '').toLowerCase();
        const desc = (item.description || '').toLowerCase();
        const brand = (item.brand || '').toLowerCase();
        const cat = (item.categoryName || '').toLowerCase();
        const tags = Array.isArray(item.tags) ? item.tags.join(' ').toLowerCase() : '';
        const haystack = `${title} ${desc} ${brand} ${cat} ${tags}`;

        // Return true if ANY expanded synonym or search term matches this product
        return searchTerms.some((term) => haystack.includes(term));
      });

      // 🌟 UNIVERSAL SEARCH ENGINE: Agar static catalog mein 0 results mile,
      // toh Flipkart ke jaisa realistic high-quality matching products dynamically generate karo!
      if (results.length === 0) {
        results = generateDynamicProducts(search);
      }
    }

    // 3. Sorting
    if (sort === 'price-low') {
      results.sort((a, b) => a.price - b.price);
    } else if (sort === 'price-high') {
      results.sort((a, b) => b.price - a.price);
    } else if (sort === 'rating') {
      results.sort((a, b) => b.rating - a.rating);
    }

    res.status(200).json({
      success: true,
      count: results.length,
      totalProducts: results.length,
      products: results,
    });
  } catch (error) {
    console.error('getProducts error:', error);
    res.status(200).json({
      success: true,
      count: MASTER_PRODUCTS.length,
      totalProducts: MASTER_PRODUCTS.length,
      products: MASTER_PRODUCTS,
    });
  }
};

// @desc    Get single product by ID (Flipkart Product Details Page)
// @route   GET /api/products/:id
exports.getProductById = async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Check in Master Products first
    const masterFound = MASTER_PRODUCTS.find((p) => p._id === id);
    if (masterFound) {
      return res.status(200).json({ success: true, product: masterFound });
    }

    // 2. Check in Dynamic Products Cache
    if (DYNAMIC_PRODUCTS_CACHE.has(id)) {
      return res.status(200).json({ success: true, product: DYNAMIC_PRODUCTS_CACHE.get(id) });
    }

    // 3. If dynamic product ID pattern (dyn_query_index), regenerate if server restarted
    if (typeof id === 'string' && id.startsWith('dyn_')) {
      const parts = id.split('_');
      const queryPart = parts[1] || 'Product';
      generateDynamicProducts(queryPart);
      if (DYNAMIC_PRODUCTS_CACHE.has(id)) {
        return res.status(200).json({ success: true, product: DYNAMIC_PRODUCTS_CACHE.get(id) });
      }
    }

    // 4. Try MongoDB
    try {
      const p = await Product.findById(id);
      if (p) {
        return res.status(200).json({ success: true, product: p });
      }
    } catch (e) {}

    return res.status(404).json({ success: false, message: 'Product not found' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create new product (Admin)
// @route   POST /api/products
exports.createProduct = async (req, res) => {
  try {
    const newProd = {
      _id: `prod_${Date.now()}`,
      ...req.body,
      createdAt: new Date(),
    };
    MASTER_PRODUCTS.unshift(newProd);

    try {
      await Product.create(req.body);
    } catch (e) {}

    res.status(201).json({ success: true, product: newProd });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
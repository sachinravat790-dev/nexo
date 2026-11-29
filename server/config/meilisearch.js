const { Meilisearch } = require('meilisearch');

const MEILI_HOST = process.env.MEILISEARCH_HOST || 'http://127.0.0.1:7700';
const MEILI_KEY = process.env.MEILISEARCH_KEY || 'nexo_smart_search_master_key_2026';
const INDEX_NAME = process.env.MEILISEARCH_INDEX || 'nexo_products';

const meiliClient = new Meilisearch({
  host: MEILI_HOST,
  apiKey: MEILI_KEY,
});

/**
 * Configure Meilisearch Index with Flipkart-grade search, ranking & typo tolerance
 */
async function initMeilisearchIndex() {
  try {
    // Check if Meilisearch is reachable
    const health = await meiliClient.health();
    if (health.status !== 'available') {
      console.warn('⚠️ Meilisearch status:', health.status);
      return null;
    }

    // Get or create index
    let index;
    try {
      index = await meiliClient.getIndex(INDEX_NAME);
    } catch {
      const task = await meiliClient.createIndex(INDEX_NAME, { primaryKey: 'id' });
      await meiliClient.tasks.waitForTask(task.taskUid);
      index = await meiliClient.getIndex(INDEX_NAME);
    }

    // 1. Searchable Attributes (Priority order matters for relevance ranking)
    await index.updateSearchableAttributes([
      'title',
      'brand',
      'categoryName',
      'subcategory',
      'tags',
      'modelName',
      'color',
      'description',
      'specificationsText',
    ]);

    // 2. Filterable Attributes
    await index.updateFilterableAttributes([
      'categoryName',
      'categorySlug',
      'subcategory',
      'brand',
      'price',
      'originalPrice',
      'studentPrice',
      'rating',
      'stock',
      'inStock',
      'isStudentDeal',
      'color',
    ]);

    // 3. Sortable Attributes
    await index.updateSortableAttributes([
      'price',
      'rating',
      'numReviews',
      'createdAt',
      'discountPercent',
    ]);

    // 4. Ranking Rules (Flipkart / Amazon-like relevance)
    await index.updateRankingRules([
      'words',       // Number of query words present
      'typo',        // Fewer typos ranked higher
      'proximity',   // Closer words ranked higher
      'attribute',   // Attributes matched according to searchableAttributes order
      'sort',        // Custom user sort (price, rating, etc.)
      'exactness',   // Exact matches ranked highest
    ]);

    // 5. Typo Tolerance (Allows 1 typo for 4+ chars, 2 typos for 8+ chars)
    await index.updateTypoTolerance({
      enabled: true,
      minWordSizeForTypos: {
        oneTypo: 4,
        twoTypos: 8,
      },
      disableOnWords: [],
      disableOnAttributes: [],
    });

    // 6. Flipkart Indian E-Commerce Synonyms
    await index.updateSynonyms({
      iphone: ['apple phone', 'apple', 'ios', 'smartphone'],
      apple: ['iphone', 'macbook', 'airpods'],
      samsung: ['galaxy', 'samsung phone'],
      galaxy: ['samsung'],
      redmi: ['mi', 'xiaomi'],
      mi: ['redmi', 'xiaomi'],
      oneplus: ['nord'],
      mobile: ['phone', 'smartphone', 'cellphone', 'android', '5g'],
      phone: ['mobile', 'smartphone', 'cellphone', 'android'],
      smartphone: ['mobile', 'phone', '5g'],
      laptop: ['notebook', 'computer', 'macbook', 'pc', 'laptops'],
      macbook: ['mac', 'apple laptop', 'air m1', 'air m2'],
      shoes: ['sneakers', 'footwear', 'running shoes', 'sports shoes', 'joota', 'shoe'],
      sneakers: ['shoes', 'footwear', 'sneaker', 'casual shoes'],
      shoe: ['shoes', 'sneakers', 'footwear'],
      headphone: ['headphones', 'earphone', 'earphones', 'earbuds', 'tws', 'airpods', 'neckband', 'audio'],
      headphones: ['headphone', 'earphone', 'earphones', 'earbuds', 'tws', 'airpods', 'neckband', 'audio'],
      earbuds: ['earphone', 'headphones', 'tws', 'airpods'],
      earphone: ['headphone', 'earphones', 'earbuds', 'neckband'],
      tws: ['earbuds', 'wireless earbuds', 'airpods'],
      watch: ['smartwatch', 'smart watch', 'watches', 'wrist watch', 'ghadi'],
      smartwatch: ['watch', 'calling watch', 'fitness band'],
      cycle: ['bicycle', 'cycles', 'gear cycle', 'mtb', 'bike'],
      bicycle: ['cycle', 'cycles', 'gear cycle', 'mtb'],
      camera: ['cameras', 'dslr', 'dslr camera', 'vlog camera', 'action camera', 'lens', 'gopro'],
      dslr: ['camera', 'canon', 'nikon', 'sony'],
      speaker: ['speakers', 'bluetooth speaker', 'soundbar', 'home theatre', 'audio'],
      soundbar: ['speaker', 'home theatre'],
      keyboard: ['keyboards', 'mechanical keyboard', 'gaming keyboard', 'wireless keyboard'],
      mouse: ['wireless mouse', 'gaming mouse', 'optical mouse', 'mice'],
      trimmer: ['trimmers', 'shaver', 'grooming', 'beard trimmer', 'clipper'],
      perfume: ['perfumes', 'deodorant', 'deo', 'scent', 'cologne', 'fragrance', 'body spray'],
      deo: ['perfume', 'deodorant', 'body spray'],
      fan: ['fans', 'table fan', 'cooler', 'pankha'],
      iron: ['dry iron', 'steam iron', 'press'],
      kettle: ['electric kettle', 'hot water kettle', 'tea kettle'],
      jeans: ['denim', 'pants', 'trousers'],
      jacket: ['jackets', 'bomber jacket', 'hoodie', 'winter wear'],
      hoodie: ['sweatshirt', 'jacket', 'fleece'],
      bottle: ['flask', 'water bottle', 'thermos', 'insulated bottle'],
      notes: ['notebook', 'classmate', 'register', 'spiral', 'book'],
      calculator: ['scientific calculator', 'casio calculator'],
      bat: ['cricket bat', 'tennis bat', 'cricket'],
      football: ['soccer', 'ball'],
      badminton: ['racket', 'shuttlecock'],
    });

    console.log(`✅ Meilisearch Index [${INDEX_NAME}] initialized with Flipkart settings!`);
    return index;
  } catch (err) {
    console.warn('⚠️ Meilisearch init error (Will use MongoDB fallback):', err.message);
    return null;
  }
}

/**
 * Format MongoDB Product Document into Meilisearch Search Record
 */
function formatProductForIndex(p) {
  const id = p._id ? p._id.toString() : p.id;
  const originalPrice = Number(p.originalPrice || p.price || 999);
  const price = Number(p.price || 499);
  const studentPrice = Number(p.studentPrice || Math.round(price * 0.88));
  const discountPercent = originalPrice > price
    ? Math.round(((originalPrice - price) / originalPrice) * 100)
    : 15;

  let specificationsText = '';
  if (p.specifications && typeof p.specifications === 'object') {
    specificationsText = Object.entries(p.specifications)
      .map(([k, v]) => `${k}: ${v}`)
      .join(' ');
  }

  return {
    id,
    _id: id,
    title: p.title || '',
    description: p.description || '',
    brand: p.brand || '',
    categoryName: p.categoryName || (p.category && p.category.name) || 'General',
    categorySlug: p.categorySlug || (p.category && p.category.slug) || 'general',
    subcategory: p.subcategory || '',
    tags: Array.isArray(p.tags) ? p.tags : [],
    modelName: p.modelName || '',
    color: p.color || '',
    specificationsText,
    originalPrice,
    price,
    studentPrice,
    discountPercent,
    image: p.image || (Array.isArray(p.images) ? p.images[0] : '') || '',
    images: Array.isArray(p.images) && p.images.length > 0 ? p.images : [p.image].filter(Boolean),
    stock: typeof p.stock === 'number' ? p.stock : 10,
    inStock: typeof p.stock === 'number' ? p.stock > 0 : true,
    rating: typeof p.rating === 'number' ? p.rating : 4.5,
    numReviews: typeof p.numReviews === 'number' ? p.numReviews : 100,
    isStudentDeal: p.isStudentDeal !== false,
    createdAt: p.createdAt ? new Date(p.createdAt).getTime() : Date.now(),
  };
}

module.exports = {
  meiliClient,
  INDEX_NAME,
  initMeilisearchIndex,
  formatProductForIndex,
};

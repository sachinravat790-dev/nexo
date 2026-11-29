/**
 * Intelligent Price & Semantic Query Parser
 * Understands natural-language queries like:
 * - "Laptop under 50000" / "laptop under 50k" / "laptop below 20000"
 * - "Shoes less than 3000"
 * - "Phones above 15000" / "more than 15000"
 * - "Products between 1000 and 5000" / "from 1000 to 5000" / "shoes 1000-5000"
 */

function parsePriceNumber(rawStr) {
  if (!rawStr) return null;
  let str = rawStr.toLowerCase().replace(/,/g, '').replace(/[₹rs\.]/g, '').trim();

  // Support "50k", "1.5k"
  if (str.endsWith('k')) {
    const num = parseFloat(str.replace('k', ''));
    return isNaN(num) ? null : Math.round(num * 1000);
  }

  const num = parseFloat(str);
  return isNaN(num) ? null : Math.round(num);
}

function parseNaturalLanguageQuery(inputQuery) {
  if (!inputQuery || typeof inputQuery !== 'string') {
    return { cleanText: '', minPrice: null, maxPrice: null, isPriceQuery: false };
  }

  let text = inputQuery.trim();
  let minPrice = null;
  let maxPrice = null;
  let isPriceQuery = false;

  // 1. Between X and Y / from X to Y / X - Y
  // e.g., "products between 1000 and 5000", "shoes from 500 to 2000", "watches between 2k and 5k"
  const betweenRegex = /\b(?:between|from)\s+([₹rs\d,\.k]+)\s+(?:and|to|-)\s+([₹rs\d,\.k]+)\b/i;
  const betweenMatch = text.match(betweenRegex);
  if (betweenMatch) {
    const p1 = parsePriceNumber(betweenMatch[1]);
    const p2 = parsePriceNumber(betweenMatch[2]);
    if (p1 !== null && p2 !== null) {
      minPrice = Math.min(p1, p2);
      maxPrice = Math.max(p1, p2);
      isPriceQuery = true;
      text = text.replace(betweenMatch[0], ' ').trim();
    }
  }

  // 2. Under / Below / Less than / Upto / Within
  // e.g. "laptop under 50000", "shoes below 3000", "mobile less than 20k", "bag upto 1000"
  if (maxPrice === null) {
    const underRegex = /\b(?:under|below|less\s+than|upto|up\s+to|within)\s+([₹rs\d,\.k]+)\b/i;
    const underMatch = text.match(underRegex);
    if (underMatch) {
      const p = parsePriceNumber(underMatch[1]);
      if (p !== null) {
        maxPrice = p;
        isPriceQuery = true;
        text = text.replace(underMatch[0], ' ').trim();
      }
    }
  }

  // 3. Above / More than / Greater than / Over / Minimum
  // e.g. "phones above 15000", "shoes more than 2000"
  if (minPrice === null) {
    const aboveRegex = /\b(?:above|more\s+than|greater\s+than|over|min|minimum)\s+([₹rs\d,\.k]+)\b/i;
    const aboveMatch = text.match(aboveRegex);
    if (aboveMatch) {
      const p = parsePriceNumber(aboveMatch[1]);
      if (p !== null) {
        minPrice = p;
        isPriceQuery = true;
        text = text.replace(aboveMatch[0], ' ').trim();
      }
    }
  }

  // Clean extra whitespace
  const cleanText = text.replace(/\s+/g, ' ').trim();

  return {
    cleanText,
    minPrice,
    maxPrice,
    isPriceQuery,
  };
}

module.exports = {
  parseNaturalLanguageQuery,
  parsePriceNumber,
};

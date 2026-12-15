import type { CatalogSort, Locale } from '@/core'

/** The catalogue pages' words (category and search), in the voice of the rest of Naseem. */
export const catalogCopy: Record<
  Locale,
  {
    crumbs: string
    home: string
    count: (n: number) => string
    subNav: (name: string) => string
    all: string
    filterForm: string
    filters: string
    filterButton: (n: number) => string
    apply: string
    showResults: string
    close: string
    rating: string
    rating4: string
    anyRating: string
    sort: string
    sortButton: string
    sorts: Record<CatalogSort, string>
    active: string
    remove: (label: string) => string
    clearAll: string
    showing: (n: number, total: number) => string
    seen: (n: number | string, total: number | string) => string
    products: string
    more: string
    earlier: string
    moreFailed: string
    emptyCategory: string
    emptyStore: string
    browseAll: string
    noResultsFor: (q: string) => string
    noResults: string
    noResultsHint: string
    clearFilters: string
    browseCategories: string
    beyond: string
    firstPage: string
    failed: string
    retry: string
    dropped: string
    searchTitle: (q: string) => string
    allProducts: string
    searchLabel: string
    searchPlaceholder: string
    searchButton: string
  }
> = {
  ar: {
    crumbs: 'مسار الصفحة',
    home: 'الرئيسية',
    count: (n) => `${n} منتج`,
    subNav: (name) => `أقسام ${name}`,
    all: 'الكل',
    filterForm: 'فلترة المنتجات',
    filters: 'الفلاتر',
    filterButton: (n) => (n > 0 ? `فلترة · ${n}` : 'فلترة'),
    apply: 'تطبيق',
    showResults: 'عرض النتايج',
    close: 'قفل',
    rating: 'التقييم',
    rating4: '4 نجوم وأكتر',
    anyRating: 'أي تقييم',
    sort: 'الترتيب',
    sortButton: 'رتّب',
    sorts: { newest: 'الأحدث', price_asc: 'السعر: من الأقل', price_desc: 'السعر: من الأعلى', top_rated: 'الأعلى تقييمًا' },
    active: 'الفلاتر المختارة',
    remove: (label) => `شيل ${label}`,
    clearAll: 'مسح الكل',
    showing: (n, total) => `عرض ${n} من ${total}`,
    seen: (n, total) => `شاهدت ${n} من ${total}`,
    products: 'المنتجات',
    more: 'عرض المزيد',
    earlier: 'عرض المنتجات اللي قبل كده',
    moreFailed: 'ما قدرناش نجيب منتجات أكتر',
    emptyCategory: 'مفيش منتجات في القسم ده لسه',
    emptyStore: 'مفيش منتجات لسه',
    browseAll: 'تصفّح كل المنتجات',
    noResultsFor: (q) => `مفيش نتايج لـ «${q}»`,
    noResults: 'مفيش منتجات بالفلاتر دي',
    noResultsHint: 'جرّب كلمة تانية أو شيل شوية فلاتر. وممكن تتصفح الأقسام.',
    clearFilters: 'مسح الفلاتر',
    browseCategories: 'تصفّح الأقسام',
    beyond: 'الصفحة دي مفيهاش منتجات',
    firstPage: 'روح للصفحة الأولى',
    failed: 'ما قدرناش نحمّل المنتجات',
    retry: 'جرّب تاني',
    dropped: 'بعض الفلاتر مش متاحة دلوقتي',
    searchTitle: (q) => `نتايج البحث عن «${q}»`,
    allProducts: 'كل المنتجات',
    searchLabel: 'ابحث في المتجر',
    searchPlaceholder: 'ابحث عن منتج',
    searchButton: 'بحث',
  },
  en: {
    crumbs: 'Breadcrumb',
    home: 'Home',
    count: (n) => `${n} ${n === 1 ? 'product' : 'products'}`,
    subNav: (name) => `${name} categories`,
    all: 'All',
    filterForm: 'Filter products',
    filters: 'Filters',
    filterButton: (n) => (n > 0 ? `Filter · ${n}` : 'Filter'),
    apply: 'Apply',
    showResults: 'Show results',
    close: 'Close',
    rating: 'Rating',
    rating4: '4 stars & up',
    anyRating: 'Any rating',
    sort: 'Sort',
    sortButton: 'Sort',
    sorts: { newest: 'Newest', price_asc: 'Price: low to high', price_desc: 'Price: high to low', top_rated: 'Highest rated' },
    active: 'Chosen filters',
    remove: (label) => `Remove ${label}`,
    clearAll: 'Clear all',
    showing: (n, total) => `Showing ${n} of ${total}`,
    seen: (n, total) => `You've seen ${n} of ${total}`,
    products: 'Products',
    more: 'Show more',
    earlier: 'Show the earlier products',
    moreFailed: "We couldn't load more products",
    emptyCategory: 'No products in this category yet',
    emptyStore: 'No products yet',
    browseAll: 'Browse all products',
    noResultsFor: (q) => `No results for “${q}”`,
    noResults: 'No products match these filters',
    noResultsHint: 'Try another word or remove some filters. You can also browse the categories.',
    clearFilters: 'Clear filters',
    browseCategories: 'Browse categories',
    beyond: 'This page has no products',
    firstPage: 'Go to the first page',
    failed: "We couldn't load the products",
    retry: 'Try again',
    dropped: "Some filters aren't available right now",
    searchTitle: (q) => `Search results for “${q}”`,
    allProducts: 'All products',
    searchLabel: 'Search the store',
    searchPlaceholder: 'Search products',
    searchButton: 'Search',
  },
}

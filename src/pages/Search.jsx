import { useEffect, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { useCategories, useProductSearch } from "../hooks/useCatalogQueries"
import { getErrorMessage } from "../api/client"

const PAGE_LIMIT = 12

const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
]

const INITIAL_FILTERS = {
  keyword: "",
  category: "",
  color: "",
  size: "",
  min_price: "",
  max_price: "",
}

function readFilters(params) {
  return {
    keyword: params.get("q") || "",
    category: params.get("category") || "",
    color: params.get("color") || "",
    size: params.get("size") || "",
    min_price: params.get("min_price") || "",
    max_price: params.get("max_price") || "",
  }
}

function sameFilters(a, b) {
  return Object.keys(INITIAL_FILTERS).every((key) => a[key] === b[key])
}

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams()
  const resultsRef = useRef(null)

  const filters = readFilters(searchParams)
  const sortBy = SORT_OPTIONS.some((o) => o.value === searchParams.get("sort"))
    ? searchParams.get("sort")
    : "newest"
  const availableOnly = searchParams.get("stock") !== "0"
  const page = Math.max(1, Number.parseInt(searchParams.get("page"), 10) || 1)

  const [form, setForm] = useState(() => ({ ...INITIAL_FILTERS, ...filters }))
  const [syncedFilters, setSyncedFilters] = useState(filters)
  const [filterError, setFilterError] = useState("")

  // Sync the form when the URL changes from outside (navbar search, back/forward).
  if (!sameFilters(filters, syncedFilters)) {
    setSyncedFilters(filters)
    setForm({ ...INITIAL_FILTERS, ...filters })
  }

  const categoriesQuery = useCategories()
  const categories = categoriesQuery.data ?? []

  const queryParams = {
    keyword: filters.keyword || undefined,
    category: filters.category || undefined,
    color: filters.color || undefined,
    size: filters.size || undefined,
    min_price: filters.min_price !== "" ? filters.min_price : undefined,
    max_price: filters.max_price !== "" ? filters.max_price : undefined,
    available_only: availableOnly,
    sort_by: sortBy,
    page,
    limit: PAGE_LIMIT,
  }

  const searchQuery = useProductSearch(queryParams)
  const products = searchQuery.data?.items ?? []
  const total = searchQuery.data?.total ?? 0
  const totalPages = searchQuery.data?.total_pages ?? 0
  const loading = searchQuery.isFetching
  const error = searchQuery.isError ? getErrorMessage(searchQuery.error) : ""

  useEffect(() => {
    if (!searchQuery.isSuccess || searchQuery.isPlaceholderData) return

    const lastPage = Math.max(totalPages, 1)
    if (page > lastPage) {
      const correctedParams = new URLSearchParams(searchParams)
      if (lastPage === 1) correctedParams.delete("page")
      else correctedParams.set("page", String(lastPage))
      setSearchParams(correctedParams, { replace: true })
    }
  }, [
    page,
    searchParams,
    searchQuery.isPlaceholderData,
    searchQuery.isSuccess,
    setSearchParams,
    totalPages,
  ])

  function buildParams(overrides = {}) {
    const next = { ...filters, ...overrides }
    const params = new URLSearchParams()
    if (next.keyword.trim()) params.set("q", next.keyword.trim())
    if (next.category) params.set("category", next.category)
    if (next.color.trim()) params.set("color", next.color.trim())
    if (next.size.trim()) params.set("size", next.size.trim())
    if (next.min_price !== "") params.set("min_price", next.min_price)
    if (next.max_price !== "") params.set("max_price", next.max_price)
    const nextSort = overrides.sort_by ?? sortBy
    if (nextSort !== "newest") params.set("sort", nextSort)
    const nextStock = overrides.available_only ?? availableOnly
    if (!nextStock) params.set("stock", "0")
    const nextPage = overrides.page ?? 1
    if (nextPage > 1) params.set("page", String(nextPage))
    return params
  }

  function handleFilterSubmit(e) {
    e.preventDefault()
    const minPrice = form.min_price === "" ? null : Number(form.min_price)
    const maxPrice = form.max_price === "" ? null : Number(form.max_price)
    if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
      setFilterError("Minimum price cannot exceed maximum price.")
      return
    }

    setFilterError("")
    setSearchParams(buildParams({ ...form, page: 1 }))
  }

  function handleSortChange(e) {
    setFilterError("")
    setSearchParams(buildParams({ sort_by: e.target.value }))
  }

  function handleStockToggle(e) {
    setFilterError("")
    setSearchParams(buildParams({ available_only: e.target.checked }))
  }

  function handleClear() {
    setForm({ ...INITIAL_FILTERS })
    setFilterError("")
    setSearchParams(new URLSearchParams())
  }

  function handlePageChange(newPage) {
    if (newPage < 1 || newPage > totalPages || newPage === page) return
    setSearchParams(buildParams({ page: newPage }))
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  function updateField(name, value) {
    setFilterError("")
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  function getPageNumbers() {
    const pages = []
    const maxVisible = 5
    let start = Math.max(1, page - Math.floor(maxVisible / 2))
    const end = Math.min(totalPages, start + maxVisible - 1)
    start = Math.max(1, end - maxVisible + 1)
    for (let i = start; i <= end; i++) pages.push(i)
    return pages
  }

  function getCategoryName(categorySlugs) {
    const categorySlug = categorySlugs?.[0]
    return categories.find((c) => c.slug === categorySlug)?.name || ""
  }

  const hasActiveFilters =
    filters.keyword ||
    filters.category ||
    filters.color ||
    filters.size ||
    filters.min_price !== "" ||
    filters.max_price !== ""

  return (
    <main className="page search-page">
      <div className="search-hero">
        <span className="search-badge">Find What You Need</span>
        <h1>Search Products</h1>
        <p>Filter by keyword, category, color, size, and price to find your perfect match.</p>
      </div>

      <form className="search-filters" onSubmit={handleFilterSubmit}>
        <div className="search-filters-grid">
          <div className="form-group search-field-keyword">
            <label htmlFor="search-keyword">Keyword</label>
            <input
              id="search-keyword"
              type="search"
              placeholder="e.g. running shoes"
              value={form.keyword}
              onChange={(e) => updateField("keyword", e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="search-category">Category</label>
            <select
              id="search-category"
              value={form.category}
              onChange={(e) => updateField("category", e.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="search-color">Color</label>
            <input
              id="search-color"
              type="text"
              placeholder="e.g. black"
              value={form.color}
              onChange={(e) => updateField("color", e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="search-size">Size</label>
            <input
              id="search-size"
              type="text"
              placeholder="e.g. 42"
              value={form.size}
              onChange={(e) => updateField("size", e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="search-min-price">Min Price</label>
            <input
              id="search-min-price"
              type="number"
              min="0"
              step="0.01"
              placeholder="0"
              value={form.min_price}
              onChange={(e) => updateField("min_price", e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="search-max-price">Max Price</label>
            <input
              id="search-max-price"
              type="number"
              min="0"
              step="0.01"
              placeholder="Any"
              value={form.max_price}
              onChange={(e) => updateField("max_price", e.target.value)}
            />
          </div>
        </div>

        {filterError && (
          <p className="search-filter-error" role="alert">
            {filterError}
          </p>
        )}

        <div className="search-filters-actions">
          <button type="submit" className="btn btn-primary">
            Search
          </button>
          {hasActiveFilters && (
            <button type="button" className="btn btn-outline" onClick={handleClear}>
              Clear Filters
            </button>
          )}

          <div className="search-filters-options">
            <label className="search-checkbox">
              <input type="checkbox" checked={availableOnly} onChange={handleStockToggle} />
              <span>In stock only</span>
            </label>

            <div className="search-sort">
              <label htmlFor="search-sort">Sort</label>
              <select id="search-sort" value={sortBy} onChange={handleSortChange}>
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </form>

      <div className="search-results" ref={resultsRef}>
        <div className="search-results-bar">
          <h2>
            {loading
              ? "Searching…"
              : total > 0
                ? `${total} product${total === 1 ? "" : "s"} found`
                : "No results"}
          </h2>
          {hasActiveFilters && !loading && (
            <span className="search-results-query">
              for &ldquo;{filters.keyword || filters.category || "your filters"}&rdquo;
            </span>
          )}
        </div>

        {error ? (
          <div className="products-empty">
            <div className="products-empty-icon">&#9888;</div>
            <h3>Search failed</h3>
            <p>{error}</p>
            <button className="btn btn-primary btn-sm" onClick={() => searchQuery.refetch()}>
              Try Again
            </button>
          </div>
        ) : loading ? (
          <div className="featured-products-grid">
            {Array.from({ length: PAGE_LIMIT }).map((_, i) => (
              <div
                key={i}
                className="shop-product-card skeleton-card"
                style={{ pointerEvents: "none" }}
              >
                <div className="shop-product-img-wrap skeleton-img"></div>
                <div className="shop-product-info">
                  <div className="skeleton-line w40"></div>
                  <div className="skeleton-line w80"></div>
                  <div className="skeleton-line w50"></div>
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="products-empty">
            <div className="products-empty-icon">&#128269;</div>
            <h3>No products found</h3>
            <p>Try adjusting your filters or search for something else.</p>
            <button className="btn btn-primary btn-sm" onClick={handleClear}>
              Clear Filters
            </button>
          </div>
        ) : (
          <>
            <div className="featured-products-grid">
              {products.map((product) => (
                <div key={product.id} className="shop-product-card">
                  <Link
                    to={`/${product.category_slugs?.[0] || ""}/${product.slug}`}
                    className="shop-product-img-wrap"
                  >
                    {product.image ? (
                      <img
                        src={product.image}
                        alt={product.name}
                        className="shop-product-img"
                      />
                    ) : (
                      <div className="shop-product-placeholder">
                        {product.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span className="shop-product-shine" aria-hidden="true" />
                    {product.stock === 0 && (
                      <span className="shop-product-badge badge-out">Out</span>
                    )}
                    <span className="shop-product-view">Quick view</span>
                  </Link>
                  <div className="shop-product-info">
                    <span className="shop-product-category">
                      {getCategoryName(product.category_slugs) || "Product"}
                    </span>
                    <Link
                      to={`/${product.category_slugs?.[0] || ""}/${product.slug}`}
                      className="shop-product-name"
                    >
                      {product.name}
                    </Link>
                    <div className="shop-product-bottom">
                      <span className="shop-product-price">
                        Rs {Number(product.price).toFixed(2)}
                      </span>
                      <Link
                        to={`/${product.category_slugs?.[0] || ""}/${product.slug}`}
                        className="shop-product-add"
                      >
                        + Add
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {totalPages > 1 && (
              <div className="pagination">
                <button
                  className="pagination-btn"
                  onClick={() => handlePageChange(page - 1)}
                  disabled={page === 1}
                >
                  &laquo; Prev
                </button>

                {getPageNumbers().map((p) => (
                  <button
                    key={p}
                    className={`pagination-btn ${p === page ? "pagination-btn-active" : ""}`}
                    onClick={() => handlePageChange(p)}
                  >
                    {p}
                  </button>
                ))}

                <button
                  className="pagination-btn"
                  onClick={() => handlePageChange(page + 1)}
                  disabled={page === totalPages}
                >
                  Next &raquo;
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  )
}

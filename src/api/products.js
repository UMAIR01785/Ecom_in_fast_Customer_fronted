import api from "./client"

export async function getProducts({ page = 1, limit = 12 } = {}) {
  const res = await api.get("/products/", { params: { page, limit } })
  return res.data
}

export async function getProductsByCategory(categorySlug) {
  const res = await api.get(`/products/${categorySlug}`)
  return res.data
}

export async function getProduct(categorySlug, productSlug) {
  const res = await api.get(`/products/${categorySlug}/${productSlug}`)
  return res.data
}

export async function searchProducts({
  keyword,
  category,
  color,
  size,
  min_price,
  max_price,
  available_only = true,
  sort_by = "newest",
  page = 1,
  limit = 12,
} = {}) {
  const params = { page, limit, sort_by, available_only }
  if (keyword) params.keyword = keyword
  if (category) params.category = category
  if (color) params.color = color
  if (size) params.size = size
  if (min_price !== undefined && min_price !== null && min_price !== "") {
    params.min_price = min_price
  }
  if (max_price !== undefined && max_price !== null && max_price !== "") {
    params.max_price = max_price
  }
  const res = await api.get("/products/search", { params })
  return res.data
}

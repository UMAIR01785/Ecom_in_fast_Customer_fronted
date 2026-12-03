import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import { useCart } from "../context/CartContext"

export default function Navbar() {
  const { isAuthenticated, logout } = useAuth()
  const { itemCount } = useCart()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : ""
    return () => { document.body.style.overflow = "" }
  }, [menuOpen])

  useEffect(() => {
    if (!menuOpen) return undefined
    function onKeyDown(e) {
      if (e.key === "Escape") setMenuOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [menuOpen])

  function handleLogout() {
    logout()
    setMenuOpen(false)
    navigate("/login")
  }

  function closeMenu() {
    setMenuOpen(false)
  }

  function handleSearch(e) {
    e.preventDefault()
    const q = searchQuery.trim()
    closeMenu()
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : "/search")
  }

  return (
    <>
    <nav className="navbar">
      <div className="navbar-container">
        <Link to="/" className="navbar-logo" onClick={closeMenu}>
          ShopSphere
        </Link>

        <button
          className={`navbar-hamburger${menuOpen ? " open" : ""}`}
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
          aria-controls="primary-menu"
        >
          <span style={menuOpen ? { transform: "rotate(45deg) translate(5px, 5px)" } : {}} />
          <span style={{ opacity: menuOpen ? 0 : 1 }} />
          <span style={menuOpen ? { transform: "rotate(-45deg) translate(5px, -5px)" } : {}} />
        </button>

        <div id="primary-menu" className={`navbar-links${menuOpen ? " open" : ""}`}>
          <form className="navbar-search" onSubmit={handleSearch} role="search">
            <svg
              className="navbar-search-icon"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              className="navbar-search-input"
              placeholder="Search products..."
              aria-label="Search products"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </form>
          <Link to="/" className="navbar-link" onClick={closeMenu}>
            Home
          </Link>
          <Link to="/shop" className="navbar-link" onClick={closeMenu}>
            Shop
          </Link>
          {isAuthenticated ? (
            <>
              <Link to="/orders" className="navbar-link" onClick={closeMenu}>
                Orders
              </Link>
              <Link to="/refunds" className="navbar-link" onClick={closeMenu}>
                Refunds
              </Link>
              <Link to="/profile" className="navbar-link" onClick={closeMenu}>
                Profile
              </Link>
              <Link to="/cart" className="navbar-link navbar-cart" onClick={closeMenu}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
                  <line x1="3" y1="6" x2="21" y2="6"/>
                  <path d="M16 10a4 4 0 01-8 0"/>
                </svg>
                <span className="navbar-cart-label">Cart</span>
                {itemCount > 0 && (
                  <span className="navbar-cart-badge">{itemCount}</span>
                )}
              </Link>
              <button onClick={handleLogout} className="btn btn-outline btn-sm">
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/cart" className="navbar-link navbar-cart" onClick={closeMenu}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
                  <line x1="3" y1="6" x2="21" y2="6"/>
                  <path d="M16 10a4 4 0 01-8 0"/>
                </svg>
                <span className="navbar-cart-label">Cart</span>
                {itemCount > 0 && (
                  <span className="navbar-cart-badge">{itemCount}</span>
                )}
              </Link>
              <Link to="/login" className="navbar-link" onClick={closeMenu}>
                Log in
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm" onClick={closeMenu}>
                Sign Up
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
    <button
      type="button"
      className={`navbar-overlay${menuOpen ? " open" : ""}`}
      aria-label="Close menu"
      tabIndex={menuOpen ? 0 : -1}
      onClick={closeMenu}
    />
    </>
  )
}

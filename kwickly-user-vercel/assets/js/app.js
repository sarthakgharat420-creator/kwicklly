(function () {
  "use strict";

  let products = [...(window.KWICKLY_PRODUCTS || [])];
  const categories = window.KWICKLY_CATEGORIES || [];
  const backend = window.KwicklyBackend || { enabled: false };
  const usingBackend = backend.enabled === true;
  const page = document.body.dataset.page || "home";
  const params = new URLSearchParams(location.search);
  let selectedCategory = params.get("category") || "All";
  let searchTerm = String(params.get("q") || "").trim();
  let selectedSort = "featured";
  if (!categories.some(category => category.name === selectedCategory)) selectedCategory = "All";

  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch (_) { return fallback; }
  };
  const write = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  };
  const cart = read("kwickly-static-cart", {});
  const wishlist = read("kwickly-static-wishlist", []);
  let account = usingBackend ? null : read("kwickly-static-account", null);
  let user = usingBackend ? null : read("kwickly-static-user", null);
  let signedIn = usingBackend ? false : read("kwickly-static-session", false) === true;
  let authUser = null;
  let ordersCache = usingBackend ? [] : read("kwickly-static-orders", []);
  const isSignedIn = () => signedIn && user && user.email;
  const profileValue = (key, fallback = "") => user && user[key] ? user[key] : fallback;
  const money = value => `₹${Number(value).toFixed(0)}`;
  const escapeHTML = value => String(value).replace(/[&<>'"]/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;","\"":"&quot;"}[char]));
  const itemCount = () => Object.values(cart).reduce((sum, count) => sum + Number(count || 0), 0);
  const cartProducts = () => products.filter(product => cart[product.id]);
  const subtotal = () => cartProducts().reduce((sum, product) => sum + product.price * cart[product.id], 0);
  const deliveryFee = () => subtotal() === 0 || subtotal() >= 199 ? 0 : 25;
  const handling = () => subtotal() ? 5 : 0;
  const total = () => subtotal() + deliveryFee() + handling();
  const paymentLabels = {
    cod: "Cash on Delivery",
    upi: "UPI",
    card: "Credit / Debit Card",
    netbanking: "Net Banking"
  };

  const replaceObject = (target, source) => {
    Object.keys(target).forEach(key => delete target[key]);
    Object.assign(target, source || {});
  };

  const replaceArray = (target, source) => {
    target.splice(0, target.length, ...(source || []));
  };

  function reportBackendError(error, fallback = "Could not sync this change. Please try again.") {
    console.error(error);
    showToast(error && error.message ? error.message : fallback);
  }

  function syncCartItem(productId) {
    if (!usingBackend || !authUser) return;
    backend.setCartItem(authUser.id, productId, Number(cart[productId] || 0)).catch(error => reportBackendError(error));
  }

  function syncWishlistItem(productId, saved) {
    if (!usingBackend || !authUser) return;
    backend.setWishlistItem(authUser.id, productId, saved).catch(error => reportBackendError(error));
  }

  async function hydrateUser(sessionUser, mergeGuest = true) {
    authUser = sessionUser;
    signedIn = true;
    user = {
      id: sessionUser.id,
      name: sessionUser.user_metadata?.full_name || "Kwickly User",
      email: sessionUser.email || "",
      phone: "",
      city: "Badlapur",
      address: "",
      pincode: ""
    };
    account = { ...user };

    try {
      user = await backend.getProfile(sessionUser);
      account = { ...user };
      if (mergeGuest) await backend.mergeGuestState(sessionUser.id, cart, wishlist);
      const [remoteCart, remoteWishlist, remoteOrders] = await Promise.all([
        backend.getCart(sessionUser.id),
        backend.getWishlist(sessionUser.id),
        backend.getOrders(sessionUser.id)
      ]);
      replaceObject(cart, remoteCart);
      replaceArray(wishlist, remoteWishlist);
      ordersCache = remoteOrders;
      write("kwickly-static-cart", cart);
      write("kwickly-static-wishlist", wishlist);
    } catch (error) {
      console.error(error);
    }
  }

  const logo = () => `<a class="logo" href="index.html" aria-label="Kwickly home"><span class="logo-mark">ϟ</span><span>KWICKLY<span class="logo-dot">.</span></span></a>`;

  function header() {
    const active = name => page === name ? "active" : "";
    const accountHref = isSignedIn() ? "profile.html" : "login.html";
    const accountLabel = isSignedIn() ? "Account" : "Login";
    return `<header class="static-header">
      <div class="top-strip"><span>⚡ 10-minute delivery across selected neighborhoods</span><span>Fresh essentials • Smart savings every day</span></div>
      <div class="site-header">
        ${logo()}
        <form class="search-box" id="global-search"><span>⌕</span><input name="q" value="${escapeHTML(searchTerm)}" placeholder="Search for atta, dal, milk and more" aria-label="Search products"><button type="submit" aria-label="Search">→</button></form>
        <nav class="main-nav" id="main-nav">
          <a class="${active("home")}" href="index.html">Home</a>
          <a class="${active("products") || active("product-details")}" href="products.html">Products</a>
          <a class="${active("orders") || active("order-tracking")}" href="orders.html">Orders</a>
          <a class="${active("about")}" href="about.html">About</a>
          <a class="${active("contact")}" href="contact.html">Contact</a>
        </nav>
        <nav class="header-actions" aria-label="Account and cart">
          <a href="${accountHref}" aria-label="${accountLabel}"><span>♙</span><small>${accountLabel}</small></a>
          <a href="wishlist.html" aria-label="Wishlist"><span>♡</span><small>Wishlist</small>${wishlist.length ? `<b>${wishlist.length}</b>` : ""}</a>
          <a class="cart-header" href="cart.html" aria-label="Cart"><span>▰</span><small>Cart</small>${itemCount() ? `<b>${itemCount()}</b>` : ""}</a>
        </nav>
        <button class="mobile-toggle" id="mobile-toggle" type="button" aria-label="Open navigation menu" aria-controls="main-nav" aria-expanded="false">☰</button>
      </div>
    </header>`;
  }

  function footer() {
    return `<footer class="static-footer">
      <div class="promise-row">
        <div><span>ϟ</span><p><b>10-MINUTE DELIVERY</b><small>Everyday essentials, delivered fast</small></p></div>
        <div><span>♢</span><p><b>QUALITY PRODUCTS</b><small>Fresh catalogue experience</small></p></div>
        <div><span>↶</span><p><b>SIMPLE RETURNS</b><small>Customer-first interface</small></p></div>
        <div><span>♧</span><p><b>QUICK SUPPORT</b><small>Help when you need it</small></p></div>
      </div>
      <div class="footer-main">
        <div class="footer-brand">${logo()}<p>Fresh groceries, breakfast favourites, snacks and household essentials—organized for a faster everyday shopping experience.</p><small>Fast delivery • Fresh selection • Easy shopping</small></div>
        <div><h4>TOP AISLES</h4><a href="products.html?category=Fruits%20%26%20Vegetables">Vegetables & Fruits</a><a href="products.html?category=Dairy%20%26%20Breakfast">Dairy & Breakfast</a><a href="products.html?category=Snacks%20%26%20Munchies">Snacks & Munchies</a><a href="products.html?category=Cold%20Drinks%20%26%20Juices">Cold Drinks & Juices</a></div>
        <div><h4>EXPLORE</h4><a href="index.html">Home</a><a href="products.html">All products</a><a href="wishlist.html">Wishlist</a><a href="orders.html">My orders</a></div>
        <div><h4>HELP & POLICIES</h4><a href="contact.html">Contact</a><a href="terms.html">Terms & Conditions</a><a href="privacy.html">Privacy Policy</a><a href="about.html">About Kwickly</a></div>
      </div>
      <div class="footer-bottom"><span>© 2026 Kwickly. All rights reserved.</span><span>Made for everyday convenience</span></div>
    </footer>`;
  }

  function discount(product) {
    return Math.max(0, Math.round((1 - product.price / product.mrp) * 100));
  }

  function productCard(product, view = "default") {
    const qty = cart[product.id] || 0;
    const loved = wishlist.includes(product.id);
    return `<article class="product-card">
      <div class="product-media">
        ${discount(product) ? `<span class="discount">${discount(product)}% OFF</span>` : ""}
        <button class="heart ${loved ? "loved" : ""}" data-wish="${product.id}" aria-label="Toggle wishlist">${loved ? "♥" : "♡"}</button>
        <a href="product-details.html?id=${product.id}"><img src="${product.image}" alt="${escapeHTML(product.name)}" loading="lazy"></a>
        <span class="eta">ϟ ${product.eta}M</span>
      </div>
      <div class="product-body">
        <div class="brand-row"><span>${escapeHTML(product.brand)}</span><span class="veg-mark">●</span></div>
        <a href="product-details.html?id=${product.id}"><h3>${escapeHTML(product.name)}</h3></a>
        <p class="local-name">${escapeHTML(product.local)}</p>
        <p class="unit">${escapeHTML(product.unit)}</p>
        <p class="rating"><span>★</span> ${product.rating} <small>(${product.reviews})</small></p>
        <div class="price-row"><p><strong>${money(product.price)}</strong>${product.mrp > product.price ? `<del>${money(product.mrp)}</del>` : ""}</p>
          ${qty ? `<div class="qty-control"><button data-remove="${product.id}">−</button><span>${qty}</span><button data-add="${product.id}">＋</button></div>` : `<button class="add-btn" data-add="${product.id}">＋ ADD</button>`}
        </div>
        ${view === "wishlist" ? `<button class="move-cart-btn" type="button" data-move-cart="${product.id}">Move to cart →</button>` : `<div class="bundle-line"><span>⌘ Frequently bought with</span><b>+3</b></div>`}
      </div>
    </article>`;
  }

  const cards = (list, view = "default") => list.map(product => productCard(product, view)).join("");
  const pageHero = (eyebrow, title, text) => `<section class="page-hero"><span>${eyebrow}</span><h1>${title}</h1><p>${text}</p></section>`;
  const breadcrumb = label => `<p class="breadcrumb"><a href="index.html">Home</a> / ${label}</p>`;

  function homePage() {
    return `<div class="page-shell">
      <section class="hero">
        <div class="hero-copy"><span class="eyebrow">KWICKLY EXPRESS • OPEN NOW</span><h1>Daily essentials,<br><em>at your door in 10.</em></h1><p>Fresh groceries, breakfast favourites and everyday needs—picked nearby and delivered without the long wait.</p><div class="hero-actions"><a class="primary-btn" href="products.html">Shop essentials <span>→</span></a><div><b>4.9 ★</b><small>Loved by quick-commerce shoppers</small></div></div></div>
        <div class="hero-visual"><div class="delivery-orbit orbit-one">10<br><small>MIN</small></div><div class="grocery-bag"><span>🥬</span><span>🍎</span><span>🥖</span><span>🥛</span><b>KWICKLY</b></div><div class="delivery-orbit orbit-two">FREE<br><small>over ₹199</small></div></div>
      </section>
      <section class="quick-categories">${categories.slice(1).map((category,index) => `<a href="products.html?category=${encodeURIComponent(category.name)}"><span class="cat-icon cat-${index}">${category.icon}</span><b>${category.name}</b><small>Up to ${15 + index * 4}% off</small></a>`).join("")}</section>
      <section class="shelf-section"><div class="section-heading"><div><h2>Buy Again</h2><p>Everyday favourites, ready to add in one tap</p></div><a class="section-badge" href="products.html">VIEW ALL →</a></div><div class="product-grid shelf-grid">${cards(products.slice(0,6))}</div></section>
      <section class="shelf-section"><div class="section-heading"><div><h2>✧ Smart Recommendations For You</h2><p>Hand-picked from popular choices near your delivery area</p></div><span class="section-badge">CURATED</span></div><div class="product-grid shelf-grid">${cards(products.slice(6,12))}</div></section>
      <section class="shelf-section"><div class="section-heading"><div><h2>◉ Trending in Your Neighborhood</h2><p>Hot-selling products from the last hour</p></div><span class="section-badge orange">● HIGH DEMAND</span></div><div class="product-grid shelf-grid">${cards(products.slice(12,18))}</div></section>
      <section class="meal-kits"><div class="meal-title"><span>♨</span><div><h2>15-Minute Recipe Meal Kits <b>CHEF BUNDLES</b></h2><p>Everything measured and ready for quick cooking.</p></div><strong>2 CURATED KITS</strong></div><div class="meal-grid"><article style="background-image:linear-gradient(90deg,rgba(0,0,0,.75),rgba(0,0,0,.08)),url(https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=1200&q=85)"><span>INDIAN DINNER</span><h3>Paneer Masala Night Kit</h3><p>Serves 2 • ready in 15 minutes</p><button data-add="16">Add ingredients</button></article><article style="background-image:linear-gradient(90deg,rgba(0,0,0,.75),rgba(0,0,0,.08)),url(https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?auto=format&fit=crop&w=1200&q=85)"><span>EVENING SNACKS</span><h3>Street-Style Noodle Kit</h3><p>Serves 2 • ready in 12 minutes</p><button data-add="15">Add ingredients</button></article></div></section>
    </div>`;
  }

  function filteredProducts() {
    const query = searchTerm.toLowerCase();
    let list = products.filter(product => (selectedCategory === "All" || product.category === selectedCategory) && (!query || `${product.name} ${product.brand} ${product.local} ${product.category} ${product.unit}`.toLowerCase().includes(query)));
    if (selectedSort === "price-low") list.sort((a,b) => a.price - b.price);
    if (selectedSort === "price-high") list.sort((a,b) => b.price - a.price);
    if (selectedSort === "rating") list.sort((a,b) => b.rating - a.rating);
    return list;
  }

  function productsPage() {
    const list = filteredProducts();
    const hasFilters = selectedCategory !== "All" || Boolean(searchTerm) || selectedSort !== "featured";
    const filterChips = [selectedCategory !== "All" ? selectedCategory : "", searchTerm ? `Search: ${searchTerm}` : "", selectedSort !== "featured" ? `Sort: ${selectedSort.replace(/-/g," ")}` : ""].filter(Boolean);
    return `<div class="static-main">${breadcrumb("Products")}${pageHero("QUICK SHOP", searchTerm ? `Results for “${escapeHTML(searchTerm)}”` : "All daily essentials", "Browse fresh groceries, snacks, beverages, breakfast favourites and household needs.")}
      <div class="shop-layout"><aside class="filter-panel"><div class="filter-panel-title"><h3>Categories</h3>${hasFilters ? `<button type="button" data-clear-filters>Reset</button>` : ""}</div>${categories.map(category => `<button class="${selectedCategory === category.name ? "active" : ""}" data-category="${escapeHTML(category.name)}"><span>${category.icon} ${category.name}</span><small>${category.name === "All" ? products.length : products.filter(product => product.category === category.name).length}</small></button>`).join("")}</aside>
      <section><div class="shop-toolbar"><div><h2>${escapeHTML(selectedCategory)}</h2><p>${list.length} of ${products.length} products</p></div><div class="toolbar-controls"><form class="inline-product-search" id="product-search"><input name="q" value="${escapeHTML(searchTerm)}" placeholder="Search in products" aria-label="Search catalogue"><button type="submit" aria-label="Search catalogue">⌕</button></form><select id="product-sort" aria-label="Sort products"><option value="featured">Featured</option><option value="price-low" ${selectedSort === "price-low" ? "selected" : ""}>Price: Low to high</option><option value="price-high" ${selectedSort === "price-high" ? "selected" : ""}>Price: High to low</option><option value="rating" ${selectedSort === "rating" ? "selected" : ""}>Top rated</option></select></div></div>${filterChips.length ? `<div class="active-filters"><span>Active filters</span>${filterChips.map(chip => `<b>${escapeHTML(chip)}</b>`).join("")}<button type="button" data-clear-filters>Clear all</button></div>` : ""}${list.length ? `<div class="product-grid static-products-grid">${cards(list)}</div>` : `<div class="panel page-empty product-no-results"><div><span>⌕</span><h2>No products found</h2><p>Try another word, category or sorting option.</p><button type="button" data-clear-filters>Reset filters</button></div></div>`}</section></div>
    </div>`;
  }

  function detailPage() {
    const id = Number(params.get("id") || 1);
    const product = products.find(item => item.id === id) || products[0];
    return `<div class="static-main">${breadcrumb("Product details")}<section class="detail-layout"><div class="detail-image"><img src="${product.image}" alt="${escapeHTML(product.name)}"><span class="eta">ϟ ${product.eta} MIN DELIVERY</span></div><div class="detail-copy"><span class="brand">${escapeHTML(product.brand)}</span><h1>${escapeHTML(product.name)}</h1><p class="local-name">${escapeHTML(product.local)}</p><p class="unit">${escapeHTML(product.unit)}</p><p class="rating"><span>★</span> ${product.rating} <small>(${product.reviews} ratings)</small></p><div class="detail-price"><strong>${money(product.price)}</strong>${product.mrp > product.price ? `<del>${money(product.mrp)}</del><span>${discount(product)}% OFF</span>` : ""}</div><p>Freshly selected, carefully packed and ready for quick delivery to your doorstep.</p><div class="detail-actions"><button data-add="${product.id}">＋ Add to cart</button><button data-wish="${product.id}">${wishlist.includes(product.id) ? "♥ Saved" : "♡ Add to wishlist"}</button></div><div class="info-pills"><span>ϟ Fast delivery</span><span>♢ Quality checked</span><span>↶ Easy returns</span></div></div></section><section class="shelf-section"><div class="section-heading"><div><h2>You may also like</h2><p>Popular products from similar aisles</p></div></div><div class="product-grid shelf-grid">${cards(products.filter(item => item.id !== product.id).slice(0,6))}</div></section></div>`;
  }

  function emptyBlock(icon,title,text,href,label) {
    return `<div class="panel page-empty"><div><span>${icon}</span><h2>${title}</h2><p>${text}</p><a href="${href}">${label}</a></div></div>`;
  }

  function cartItemsHTML() {
    return cartProducts().map(product => `<article class="page-cart-item"><img src="${product.image}" alt=""><div><h3>${escapeHTML(product.name)}</h3><p>${escapeHTML(product.unit)}</p><strong>${money(product.price * cart[product.id])}</strong></div><div class="qty-control"><button data-remove="${product.id}">−</button><span>${cart[product.id]}</span><button data-add="${product.id}">＋</button></div><button class="remove-item" data-delete="${product.id}">Remove</button></article>`).join("");
  }

  function summaryHTML(withButton) {
    return `<div class="bill-row"><span>Item total</span><b>${money(subtotal())}</b></div><div class="bill-row"><span>Delivery fee</span><b>${deliveryFee() ? money(deliveryFee()) : "<em>FREE</em>"}</b></div><div class="bill-row"><span>Handling</span><b>${money(handling())}</b></div><div class="bill-row total"><span>Total</span><b>${money(total())}</b></div>${withButton ? `<a class="checkout-link" href="checkout.html"><span>Proceed to checkout</span><b>→</b></a><p class="payment-note">Choose your preferred payment method at checkout.</p>` : ""}`;
  }

  function cartPage() {
    return `<div class="static-main">${breadcrumb("Cart")}${pageHero("YOUR BASKET","Cart","Review quantities and your estimated order total before checkout.")}${cartProducts().length ? `<div class="two-column"><section class="panel"><div class="panel-title-row"><div><h2>Your items</h2><p class="panel-sub">${itemCount()} units across ${cartProducts().length} products</p></div><button class="clear-cart" type="button" data-clear-cart>Clear cart</button></div>${cartItemsHTML()}<a class="continue-shopping" href="products.html">← Continue shopping</a></section><aside class="panel"><h3>Bill details</h3>${summaryHTML(true)}</aside></div>` : emptyBlock("🛒","Your cart is empty","Add daily essentials and they will appear here.","products.html","Start shopping")}</div>`;
  }

  function checkoutPage() {
    if (!cartProducts().length) return `<div class="static-main">${breadcrumb("Checkout")}${emptyBlock("🛒","Nothing to checkout","Add at least one product before opening checkout.","products.html","Browse products")}</div>`;
    if (usingBackend && !isSignedIn()) return `<div class="static-main">${breadcrumb("Checkout")}${pageHero("SECURE CHECKOUT","Login to continue","Your cart is ready. Login so your address and order can be saved securely.")}<section class="panel account-required"><span>♙</span><h2>Account required</h2><p>Login or create an account before placing your order.</p><div><a href="login.html">Login</a><a href="signup.html">Create account</a></div></section></div>`;
    return `<div class="static-main">${breadcrumb("Checkout")}${pageHero("SECURE CHECKOUT","Checkout","Confirm your delivery details and choose a preferred payment method.")}
      <form id="checkout-form" class="checkout-layout"><section class="panel"><div class="form-section"><h2>1. Delivery details</h2><p>Saved profile details are filled automatically when available.</p><div class="static-form-grid"><label>Full name<input required name="name" autocomplete="name" value="${escapeHTML(profileValue("name"))}" placeholder="Enter your name"></label><label>Phone number<input required name="phone" autocomplete="tel" inputmode="numeric" pattern="[0-9]{10}" maxlength="10" value="${escapeHTML(profileValue("phone"))}" placeholder="10-digit number"></label><label class="full">Delivery address<textarea required name="address" autocomplete="street-address" rows="3" placeholder="Flat / house, street and landmark">${escapeHTML(profileValue("address"))}</textarea></label><label>City<input required name="city" autocomplete="address-level2" value="${escapeHTML(profileValue("city", "Badlapur"))}"></label><label>Pincode<input required name="pincode" autocomplete="postal-code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" value="${escapeHTML(profileValue("pincode"))}" placeholder="6-digit pincode"></label></div></div>
      <div class="form-section"><h2>2. Payment option</h2><p class="payment-note">Your payment preference is saved with the order. No card, UPI or bank credentials are collected.</p><div class="static-payment-options">${[{id:"cod",icon:"₹",title:"Cash on Delivery",sub:"Pay when your order arrives"},{id:"upi",icon:"U",title:"UPI",sub:"Preferred payment method"},{id:"card",icon:"▰",title:"Credit / Debit Card",sub:"Preferred payment method"},{id:"netbanking",icon:"⌂",title:"Net Banking",sub:"Preferred payment method"}].map((option,index) => `<label class="static-payment ${index === 0 ? "selected" : ""}"><input type="radio" name="payment" value="${option.id}" ${index === 0 ? "checked" : ""}><span>${option.icon}</span><p><b>${option.title}</b><small>${option.sub}</small></p><i></i></label>`).join("")}</div></div></section>
      <aside class="panel"><h3>Order summary</h3><p class="panel-sub">${itemCount()} items</p>${summaryHTML(false)}<button class="primary-btn" type="submit" style="width:100%;margin-top:14px">Place order →</button><p class="payment-note">Review your address and payment preference before placing the order.</p></aside></form></div>`;
  }

  function wishlistPage() {
    const list = products.filter(product => wishlist.includes(product.id));
    return `<div class="static-main">${breadcrumb("Wishlist")}${pageHero("SAVED FOR LATER","Your wishlist","Keep track of products you want to add on your next grocery run.")}${list.length ? `<section class="shelf-section"><div class="wishlist-head"><div><h2>${list.length} saved ${list.length === 1 ? "product" : "products"}</h2><p>Move any saved item directly to your cart.</p></div><button type="button" data-clear-wishlist>Clear wishlist</button></div><div class="product-grid static-products-grid">${cards(list,"wishlist")}</div></section>` : emptyBlock("♡","Wishlist is empty","Tap the heart on any product to save it here.","products.html","Explore products")}</div>`;
  }

  function authPage(mode) {
    const signup = mode === "signup";
    return `<section class="auth-shell"><div class="auth-art">${logo()}<div><h1>${signup ? "Start shopping in minutes." : "Your essentials, one login away."}</h1><p>Fast, clean and convenient grocery shopping tailored to your everyday needs.</p></div></div><div class="auth-form-wrap"><a href="index.html">← Back to Kwickly</a><h2>${signup ? "Create account" : "Welcome back"}</h2><p>${signup ? "Create your Kwickly account and start shopping." : "Login with your registered email and password."}</p><p class="auth-hint"><b>Secure account:</b> authentication and account sessions are managed by Supabase.</p><div class="auth-message" id="auth-message" role="alert" aria-live="polite"></div><form class="single-form" id="auth-form" data-mode="${mode}">${signup ? `<label>Full name<input required name="name" autocomplete="name" minlength="2" placeholder="Your full name"></label>` : ""}<label>Email address<input required type="email" name="email" autocomplete="email" value="${escapeHTML(account && account.email ? account.email : "")}" placeholder="you@example.com"></label><label>Password<input required type="password" name="password" autocomplete="${signup ? "new-password" : "current-password"}" minlength="6" placeholder="Minimum 6 characters"></label>${signup ? `<label>Confirm password<input required type="password" name="confirmPassword" autocomplete="new-password" minlength="6" placeholder="Enter the same password again"></label>` : ""}<button type="submit">${signup ? "Create account" : "Login"} →</button></form><p class="auth-switch">${signup ? `Already have an account? <a href="login.html">Login</a>` : `New to Kwickly? <a href="signup.html">Create account</a>`}</p></div></section>`;
  }

  function profilePage() {
    if (!isSignedIn()) {
      return `<div class="static-main">${breadcrumb("Profile")}${pageHero("MY KWICKLY","Profile","Login to edit your details, saved address and account preferences.")}<section class="panel account-required"><span>♙</span><h2>Login required</h2><p>Create an account or login to open your profile.</p><div><a href="login.html">Login</a><a href="signup.html">Create account</a></div></section></div>`;
    }
    const ordersCount = savedOrders().length;
    return `<div class="static-main">${breadcrumb("Profile")}${pageHero("MY KWICKLY","Profile","Edit account details, manage your saved address and open shopping shortcuts.")}<div class="profile-grid"><aside class="panel profile-card"><div class="avatar">${escapeHTML(profileValue("name", "K").charAt(0).toUpperCase())}</div><h2>${escapeHTML(profileValue("name", "Kwickly User"))}</h2><p>${escapeHTML(profileValue("email"))}</p><span class="verified">✓ Account active</span><div class="profile-links"><a href="orders.html">▣ My orders</a><a href="wishlist.html">♡ Wishlist</a><a href="cart.html">▰ Cart</a><a href="contact.html">? Support</a><button type="button" data-logout>↪ Logout</button></div></aside><section><div class="stats-grid"><div class="stat-card"><strong>${ordersCount}</strong><span>Orders</span></div><div class="stat-card"><strong>${wishlist.length}</strong><span>Wishlist items</span></div><div class="stat-card"><strong>${itemCount()}</strong><span>Cart items</span></div></div><div class="panel profile-form-card"><div class="panel-title-row"><div><h2>Personal information</h2><p class="panel-sub">Manage your account and default delivery address</p></div><span class="saved-address-badge">⌖ Saved address</span></div><form class="static-form-grid" id="profile-form"><label>Full name<input required name="name" autocomplete="name" minlength="2" value="${escapeHTML(profileValue("name"))}"></label><label>Email<input required type="email" name="email" autocomplete="email" value="${escapeHTML(profileValue("email"))}"></label><label>Phone<input name="phone" autocomplete="tel" inputmode="numeric" pattern="[0-9]{10}" maxlength="10" value="${escapeHTML(profileValue("phone"))}" placeholder="10-digit number"></label><label>City<input name="city" autocomplete="address-level2" value="${escapeHTML(profileValue("city", "Badlapur"))}" placeholder="City"></label><label class="full">Default address<textarea name="address" autocomplete="street-address" rows="3" placeholder="Flat / house, street and landmark">${escapeHTML(profileValue("address"))}</textarea></label><label>Pincode<input name="pincode" autocomplete="postal-code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" value="${escapeHTML(profileValue("pincode"))}" placeholder="6-digit pincode"></label><div class="profile-actions"><button type="submit">Save changes</button><small>Your account and saved address are synced securely.</small></div></form></div></section></div></div>`;
  }

  function savedOrders() {
    return Array.isArray(ordersCache) ? ordersCache : [];
  }

  function currentOrder() {
    const requestedId = params.get("id");
    const orders = savedOrders();
    return orders.find(order => order.id === requestedId) || orders[0] || null;
  }

  function ordersPage() {
    const orders = savedOrders();
    return `<div class="static-main">${breadcrumb("Orders")}${pageHero("ORDER HISTORY","My orders","Review your recent orders and follow delivery progress.")}${orders.length ? `<section class="shelf-section">${orders.map(order => `<article class="order-card"><div class="order-head"><div><h3>Order #${escapeHTML(order.id)}</h3><p>${escapeHTML(order.date)} • ${escapeHTML(order.payment)}</p></div><span class="order-status">${escapeHTML(order.status)}</span></div><div class="order-body"><div class="order-images">${order.items.map(id => { const product = products.find(item => item.id === id) || products[0]; return product ? `<img src="${product.image}" alt="${escapeHTML(product.name)}">` : ""; }).join("")}</div><div><strong>${money(order.total)}</strong><div class="order-actions"><a href="order-tracking.html?id=${encodeURIComponent(order.id)}">Track order</a><button type="button" data-reorder="${order.items.join(",")}">Reorder</button></div></div></div></article>`).join("")}</section>` : emptyBlock("▣","No orders yet","Your placed orders will appear here.","products.html","Start shopping")}</div>`;
  }

  function trackingPage() {
    const order = currentOrder();
    if (!order) return `<div class="static-main">${breadcrumb("Order tracking")}${emptyBlock("⌖","Order not found","Place an order to view its delivery progress.","products.html","Start shopping")}</div>`;
    return `<div class="static-main">${breadcrumb("Order tracking")}${pageHero("DELIVERY UPDATES","Track order","Follow your order from confirmation to doorstep.")}<section class="panel tracking-card"><div class="tracking-summary"><div><h2>Order #${escapeHTML(order.id)}</h2><p>Estimated delivery in 8 minutes</p></div><b>8 MIN</b></div><div class="timeline"><div class="track-step done"><span>✓</span><h3>Order confirmed</h3><p>Your order has been received.</p></div><div class="track-step done"><span>✓</span><h3>Items packed</h3><p>Your essentials have been picked and packed.</p></div><div class="track-step active"><span>ϟ</span><h3>Out for delivery</h3><p>Your delivery partner is on the way.</p></div><div class="track-step"><span>4</span><h3>Delivered</h3><p>Your order will be marked delivered here.</p></div></div></section></div>`;
  }

  function aboutPage() {
    return `<div class="static-main">${breadcrumb("About")}${pageHero("OUR STORY","Built for everyday speed.","Kwickly brings fresh groceries and daily essentials together in one fast, simple shopping experience.")}<div class="content-grid"><article class="content-card full"><h2>What is Kwickly?</h2><p>Kwickly is your neighborhood quick-commerce store for fruits, vegetables, dairy, snacks, beverages and household essentials. Discover products quickly, save favourites and manage every order from one place.</p></article><article class="content-card accent-card"><h2>Shopping made simpler</h2><p>Clear categories, useful product details, quick search and a focused checkout help you finish everyday grocery shopping without unnecessary steps.</p></article><article class="content-card"><h2>Why choose Kwickly?</h2><ul><li>Fresh essentials across everyday categories</li><li>Fast product search and smart filters</li><li>Saved wishlist and delivery address</li><li>Simple cart, checkout and order tracking</li></ul></article><article class="content-card"><h2>Flexible checkout</h2><p>Choose Cash on Delivery, UPI, Card or Net Banking as your preferred payment method during checkout.</p></article><article class="content-card"><h2>Designed for every screen</h2><p>Kwickly works across desktop, tablet and mobile so your grocery list is always easy to manage.</p></article></div></div>`;
  }

  function contactPage() {
    return `<div class="static-main">${breadcrumb("Contact")}${pageHero("GET IN TOUCH","How can we help?","Questions about products, orders or your account? Reach the Kwickly support team.")}<div class="contact-layout"><section class="contact-cards"><article class="panel contact-mini"><span>✉</span><div><h3>Email</h3><p>hello@kwickly.in</p></div></article><article class="panel contact-mini"><span>⌖</span><div><h3>Service area</h3><p>Badlapur, Maharashtra</p></div></article><article class="panel contact-mini"><span>◷</span><div><h3>Support hours</h3><p>Every day, 7:00 AM – 11:00 PM</p></div></article></section><section class="panel"><h2>Send a message</h2><p class="panel-sub">Share your question and we will help you find the right answer.</p><form class="single-form" id="contact-form"><label>Full name<input required name="name" value="${escapeHTML(profileValue("name"))}" placeholder="Your name"></label><label>Email<input required type="email" name="email" value="${escapeHTML(profileValue("email"))}" placeholder="you@example.com"></label><label>Subject<input required name="subject" placeholder="How can we help?"></label><label>Message<textarea required name="message" rows="5" placeholder="Write your message"></textarea></label><button type="submit">Send message →</button></form></section></div></div>`;
  }

  function legalPage(kind) {
    const privacy = kind === "privacy";
    return `<div class="static-main legal-page">${breadcrumb(privacy ? "Privacy policy" : "Terms & conditions")}${pageHero("KWICKLY POLICY",privacy ? "Privacy policy" : "Terms & conditions",privacy ? "How Kwickly handles your account and shopping information." : "Important information about using the current Kwickly website.")}<article class="panel">${privacy ? `<h2>1. Overview</h2><p>Kwickly respects your privacy and keeps the shopping experience simple and transparent.</p><h2>2. Account information</h2><p>Your account, profile, saved address, cart, wishlist and order history are stored in Supabase and protected with account-based access rules.</p><h2>3. Account security</h2><p>Passwords and login sessions are managed by Supabase Auth. Kwickly does not display or collect your password outside the secure authentication form.</p><h2>4. Payment preference</h2><p>Kwickly records only the payment method selected during checkout. Card numbers, CVV, UPI PINs and bank passwords are never requested or stored.</p><h2>5. Product images</h2><p>Catalogue images load from public image sources and require an internet connection.</p><h2>6. Contact</h2><p>Messages submitted through the contact page are stored for support follow-up.</p>` : `<h2>1. Website use</h2><p>Kwickly provides product browsing, cart, wishlist, account, checkout and order-management features for grocery shopping.</p><h2>2. Orders</h2><p>Orders are saved to the signed-in customer account. Delivery status must be updated through the store's fulfilment process.</p><h2>3. Payments</h2><p>Cash on Delivery, UPI, Card and Net Banking are available as payment preferences. No external payment gateway or bank transaction is connected.</p><h2>4. Product information</h2><p>Prices, ratings, discounts, delivery estimates and availability should be reviewed and updated before commercial use.</p><h2>5. Account access</h2><p>Customers must use their registered login credentials to access profile, cart, wishlist and order information.</p><h2>6. Responsible use</h2><p>Keep product information, policies, service areas and contact details accurate for your customers.</p>`}</article></div>`;
  }

  function renderMain() {
    switch (page) {
      case "home": return homePage();
      case "products": return productsPage();
      case "product-details": return detailPage();
      case "cart": return cartPage();
      case "checkout": return checkoutPage();
      case "wishlist": return wishlistPage();
      case "login": return authPage("login");
      case "signup": return authPage("signup");
      case "profile": return profilePage();
      case "orders": return ordersPage();
      case "order-tracking": return trackingPage();
      case "about": return aboutPage();
      case "contact": return contactPage();
      case "privacy": return legalPage("privacy");
      case "terms": return legalPage("terms");
      default: return emptyBlock("404","Page not found","The requested page does not exist.","index.html","Return home");
    }
  }

  function render() {
    const authOnly = page === "login" || page === "signup";
    document.getElementById("app").innerHTML = `${authOnly ? "" : header()}${renderMain()}${authOnly ? "" : footer()}<div id="toast-root"></div>`;
  }

  function showToast(message) {
    const root = document.getElementById("toast-root");
    if (!root) return;
    root.innerHTML = `<div class="toast static-toast" role="status"><span>ϟ</span>${escapeHTML(message)}<button data-toast-close>×</button></div>`;
    setTimeout(() => { if (root) root.innerHTML = ""; }, 2600);
  }

  function showAuthMessage(message) {
    const box = document.getElementById("auth-message");
    if (!box) return;
    box.textContent = message;
    box.className = "auth-message visible";
  }

  document.addEventListener("click", async event => {
    const mobileNav = document.getElementById("main-nav");
    const mobileToggle = document.getElementById("mobile-toggle");
    if (mobileNav?.classList?.contains?.("mobile-open") && !event.target.closest("#main-nav, #mobile-toggle")) {
      mobileNav.classList.remove("mobile-open");
      mobileToggle?.setAttribute("aria-expanded", "false");
      mobileToggle?.setAttribute("aria-label", "Open navigation menu");
    }
    const target = event.target.closest("[data-add],[data-remove],[data-delete],[data-wish],[data-category],[data-reorder],[data-move-cart],[data-clear-cart],[data-clear-wishlist],[data-clear-filters],[data-logout],[data-toast-close],#mobile-toggle");
    if (!target) return;
    if (target.id === "mobile-toggle") {
      const isOpen = mobileNav?.classList.toggle("mobile-open") || false;
      target.setAttribute("aria-expanded", String(isOpen));
      target.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");
      return;
    }
    if (target.dataset.toastClose !== undefined) { document.getElementById("toast-root").innerHTML = ""; return; }
    if (target.dataset.logout !== undefined) {
      if (usingBackend) {
        try { await backend.signOut(); }
        catch (error) { reportBackendError(error, "Could not log out. Please try again."); return; }
        signedIn = false;
        authUser = null;
        user = null;
        account = null;
        ordersCache = [];
        replaceObject(cart, {});
        replaceArray(wishlist, []);
        write("kwickly-static-user", null);
        write("kwickly-static-account", null);
        write("kwickly-static-cart", cart);
        write("kwickly-static-wishlist", wishlist);
      } else {
        signedIn = false;
        user = null;
        write("kwickly-static-user", null);
      }
      write("kwickly-static-session", false);
      location.href = "login.html";
      return;
    }
    if (target.dataset.clearFilters !== undefined) { selectedCategory = "All"; searchTerm = ""; selectedSort = "featured"; render(); return; }
    if (target.dataset.clearWishlist !== undefined) {
      wishlist.splice(0, wishlist.length);
      write("kwickly-static-wishlist", wishlist);
      render();
      showToast("Wishlist cleared");
      if (usingBackend && authUser) backend.clearWishlist(authUser.id).catch(error => reportBackendError(error));
      return;
    }
    if (target.dataset.moveCart) {
      const id = Number(target.dataset.moveCart);
      cart[id] = Math.min(10, (cart[id] || 0) + 1);
      const index = wishlist.indexOf(id);
      if (index >= 0) wishlist.splice(index, 1);
      write("kwickly-static-cart", cart);
      write("kwickly-static-wishlist", wishlist);
      render();
      showToast("Moved to cart");
      syncCartItem(id);
      syncWishlistItem(id, false);
      return;
    }
    if (target.dataset.category) { selectedCategory = target.dataset.category; render(); return; }
    if (target.dataset.clearCart !== undefined) {
      Object.keys(cart).forEach(key => delete cart[key]);
      write("kwickly-static-cart", cart);
      render();
      showToast("Cart cleared");
      if (usingBackend && authUser) backend.clearCart(authUser.id).catch(error => reportBackendError(error));
      return;
    }
    if (target.dataset.reorder) {
      const changed = new Set();
      target.dataset.reorder.split(",").map(Number).filter(Boolean).forEach(id => {
        cart[id] = Math.min(10, (cart[id] || 0) + 1);
        changed.add(id);
      });
      write("kwickly-static-cart", cart);
      render();
      showToast("Order items added to cart");
      changed.forEach(syncCartItem);
      return;
    }
    if (target.dataset.add) {
      const id = Number(target.dataset.add);
      if ((cart[id] || 0) >= 10) { showToast("Maximum quantity is 10"); return; }
      cart[id] = (cart[id] || 0) + 1;
      write("kwickly-static-cart", cart);
      render();
      showToast("Added to cart");
      syncCartItem(id);
      return;
    }
    if (target.dataset.remove) {
      const id = Number(target.dataset.remove);
      cart[id] = Math.max(0, (cart[id] || 0) - 1);
      if (!cart[id]) delete cart[id];
      write("kwickly-static-cart", cart);
      render();
      syncCartItem(id);
      return;
    }
    if (target.dataset.delete) {
      const id = Number(target.dataset.delete);
      delete cart[id];
      write("kwickly-static-cart", cart);
      render();
      syncCartItem(id);
      return;
    }
    if (target.dataset.wish) {
      const id = Number(target.dataset.wish);
      const index = wishlist.indexOf(id);
      const saved = index < 0;
      if (saved) wishlist.push(id); else wishlist.splice(index, 1);
      write("kwickly-static-wishlist", wishlist);
      render();
      showToast(saved ? "Saved to wishlist" : "Removed from wishlist");
      syncWishlistItem(id, saved);
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    const mobileNav = document.getElementById("main-nav");
    const mobileToggle = document.getElementById("mobile-toggle");
    if (!mobileNav?.classList?.contains?.("mobile-open")) return;
    mobileNav.classList.remove("mobile-open");
    mobileToggle?.setAttribute("aria-expanded", "false");
    mobileToggle?.setAttribute("aria-label", "Open navigation menu");
    mobileToggle?.focus();
  });

  document.addEventListener("change", event => {
    if (event.target.id === "product-sort") { selectedSort = event.target.value; render(); }
    if (event.target.name === "payment") { document.querySelectorAll(".static-payment").forEach(label => label.classList.remove("selected")); event.target.closest(".static-payment")?.classList.add("selected"); }
  });

  document.addEventListener("submit", async event => {
    if (event.target.id === "global-search") { event.preventDefault(); const value = new FormData(event.target).get("q"); location.href = `products.html?q=${encodeURIComponent(value || "")}`; }
    if (event.target.id === "product-search") { event.preventDefault(); searchTerm = String(new FormData(event.target).get("q") || "").trim(); render(); return; }
    if (event.target.id === "auth-form") {
      event.preventDefault();
      const data = new FormData(event.target);
      const mode = event.target.dataset.mode || "login";
      const email = String(data.get("email") || "").trim().toLowerCase();
      const password = String(data.get("password") || "");
      const submitButton = event.target.querySelector?.("button[type='submit']");
      const originalLabel = submitButton?.textContent;
      if (submitButton) { submitButton.disabled = true; submitButton.textContent = "Please wait…"; }

      if (usingBackend) {
        try {
          if (mode === "signup") {
            const confirmPassword = String(data.get("confirmPassword") || "");
            if (password !== confirmPassword) throw new Error("Passwords do not match. Please enter the same password twice.");
            const name = String(data.get("name") || "Kwickly User").trim();
            const result = await backend.signUp(email, password, name);
            if (!result.session) {
              event.target.reset();
              showAuthMessage("Account created. Open the confirmation email from Supabase, then return here to login.");
              return;
            }
            await hydrateUser(result.user, true);
            location.href = "profile.html";
            return;
          }

          const result = await backend.signIn(email, password);
          await hydrateUser(result.user, true);
          location.href = "profile.html";
        } catch (error) {
          showAuthMessage(error && error.message ? error.message : "Could not access your account. Please try again.");
        } finally {
          if (submitButton) { submitButton.disabled = false; submitButton.textContent = originalLabel; }
        }
        return;
      }

      if (mode === "signup") {
        const confirmPassword = String(data.get("confirmPassword") || "");
        if (password !== confirmPassword) {
          showAuthMessage("Passwords do not match. Please enter the same password twice.");
          if (submitButton) { submitButton.disabled = false; submitButton.textContent = originalLabel; }
          return;
        }
        const profile = {
          name:String(data.get("name") || "Kwickly User").trim(),
          email,
          phone:"",
          city:"Badlapur",
          address:"",
          pincode:"",
          createdAt:new Date().toISOString()
        };
        account = profile;
        user = {...profile};
        signedIn = true;
        write("kwickly-static-account", account);
        write("kwickly-static-user", user);
        write("kwickly-static-session", true);
        location.href = "profile.html";
        return;
      }
      if (!account) {
        showAuthMessage("No account found on this device. Create an account first.");
        if (submitButton) { submitButton.disabled = false; submitButton.textContent = originalLabel; }
        return;
      }
      if (email !== String(account.email || "").toLowerCase()) {
        showAuthMessage("This email does not match your saved account.");
        if (submitButton) { submitButton.disabled = false; submitButton.textContent = originalLabel; }
        return;
      }
      user = {...account};
      signedIn = true;
      write("kwickly-static-user", user);
      write("kwickly-static-session", true);
      location.href = "profile.html";
      return;
    }
    if (event.target.id === "profile-form") {
      event.preventDefault();
      const data = new FormData(event.target);
      const updated = {
        name:String(data.get("name") || "").trim(),
        email:String(data.get("email") || "").trim().toLowerCase(),
        phone:String(data.get("phone") || "").trim(),
        city:String(data.get("city") || "").trim(),
        address:String(data.get("address") || "").trim(),
        pincode:String(data.get("pincode") || "").trim()
      };
      if (usingBackend && authUser) {
        const submitButton = event.target.querySelector?.("button[type='submit']");
        if (submitButton) { submitButton.disabled = true; submitButton.textContent = "Saving…"; }
        try {
          user = await backend.updateProfile(authUser, updated);
          account = { ...user };
          authUser = { ...authUser, email: user.email };
          render();
          showToast("Profile and address saved");
        } catch (error) {
          reportBackendError(error, "Could not save your profile.");
          if (submitButton) { submitButton.disabled = false; submitButton.textContent = "Save changes"; }
        }
        return;
      }
      user = {...user, ...updated};
      account = {...account, ...updated};
      write("kwickly-static-user", user);
      write("kwickly-static-account", account);
      render();
      showToast("Profile and address saved");
      return;
    }
    if (event.target.id === "contact-form") {
      event.preventDefault();
      const data = new FormData(event.target);
      const message = {
        user_id: authUser?.id || null,
        name: String(data.get("name") || "").trim(),
        email: String(data.get("email") || "").trim().toLowerCase(),
        subject: String(data.get("subject") || "").trim(),
        message: String(data.get("message") || "").trim()
      };
      const submitButton = event.target.querySelector?.("button[type='submit']");
      if (submitButton) { submitButton.disabled = true; submitButton.textContent = "Sending…"; }
      try {
        if (usingBackend) await backend.submitContact(message);
        event.target.reset();
        showToast("Message sent successfully");
      } catch (error) {
        reportBackendError(error, "Could not send your message.");
      } finally {
        if (submitButton) { submitButton.disabled = false; submitButton.textContent = "Send message →"; }
      }
      return;
    }
    if (event.target.id === "checkout-form") {
      event.preventDefault();
      if (usingBackend && !authUser) { location.href = "login.html"; return; }
      const data = new FormData(event.target);
      const paymentId = String(data.get("payment") || "cod");
      const payment = paymentLabels[paymentId] || "Cash on Delivery";
      const delivery = {
        name:String(data.get("name") || "").trim(),
        phone:String(data.get("phone") || "").trim(),
        address:String(data.get("address") || "").trim(),
        city:String(data.get("city") || "").trim(),
        pincode:String(data.get("pincode") || "").trim()
      };
      const submitButton = event.target.querySelector?.("button[type='submit']");
      if (submitButton) { submitButton.disabled = true; submitButton.textContent = "Placing order…"; }

      try {
        let order;
        if (usingBackend) {
          order = await backend.createOrder(authUser.id, {
            subtotal: subtotal(),
            deliveryFee: deliveryFee(),
            handling: handling(),
            total: total(),
            payment,
            delivery,
            items: cartProducts().map(product => ({
              productId: product.id,
              name: product.name,
              quantity: Number(cart[product.id]),
              price: product.price
            }))
          });
          ordersCache = [order, ...ordersCache];
          await backend.clearCart(authUser.id);
          backend.updateProfile(authUser, { ...user, ...delivery, email: user.email }).catch(error => console.error(error));
        } else {
          order = {
            id:`KW${Math.floor(1000 + Math.random() * 8999)}`,
            date:new Date().toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}),
            total:total(),
            payment,
            items:cartProducts().flatMap(product => Array.from({ length: Number(cart[product.id]) }, () => product.id)),
            itemCount:itemCount(),
            status:"Order confirmed",
            delivery
          };
          ordersCache = [order, ...savedOrders()].slice(0, 25);
          write("kwickly-static-orders", ordersCache);
        }
        write("kwickly-static-last-order", order);
        Object.keys(cart).forEach(key => delete cart[key]);
        write("kwickly-static-cart", cart);
        document.querySelector(".static-main").innerHTML = `<div class="panel order-success"><span>✓</span><h1>Order placed!</h1><p>Order <b>#${escapeHTML(order.id)}</b> is now available in your order history. Your selected payment preference is <b>${escapeHTML(order.payment)}</b>.</p><div class="success-actions"><a href="order-tracking.html?id=${encodeURIComponent(order.id)}">Track order →</a><a href="orders.html">View all orders</a></div></div>`;
      } catch (error) {
        reportBackendError(error, "Could not place your order. Please try again.");
        if (submitButton) { submitButton.disabled = false; submitButton.textContent = "Place order →"; }
      }
    }
  });

  async function bootstrap() {
    if (!usingBackend) { render(); return; }
    document.getElementById("app").innerHTML = `<div class="app-loading"><span>ϟ</span><b>Loading Kwickly…</b></div>`;

    try {
      const remoteProducts = await backend.getProducts();
      if (remoteProducts.length) products = remoteProducts;
    } catch (error) {
      console.error(error);
    }

    try {
      const session = await backend.getSession();
      if (session?.user) await hydrateUser(session.user, false);
    } catch (error) {
      console.error(error);
    }

    render();
  }

  bootstrap();
})();

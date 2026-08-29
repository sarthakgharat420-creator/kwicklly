# KWICKLY — Multi-Page Grocery Website

KWICKLY is a responsive quick-commerce grocery storefront built with plain HTML, CSS, JavaScript and Supabase.

## Pages

- `index.html` — Home
- `products.html` — Product catalogue, search, filters and sorting
- `product-details.html` — Product details
- `cart.html` — Cart and bill summary
- `checkout.html` — Address form and payment preferences
- `wishlist.html` — Saved products
- `login.html` / `signup.html` — Account access
- `profile.html` — Customer profile
- `orders.html` — Order history
- `order-tracking.html` — Visual order tracking
- `about.html` — About Kwickly
- `contact.html` — Contact form
- `privacy.html` — Privacy policy
- `terms.html` — Terms and conditions
- `404.html` — Not-found page

## Backend setup

Run `supabase/schema.sql` once in the Supabase SQL Editor before testing accounts, synced carts or orders. Complete instructions are available in `SUPABASE_SETUP.md`.

## Run

No npm, Vite or installation is required.

1. Extract the ZIP.
2. Open the folder using VS Code Live Server.
3. Open `index.html` through the Live Server address.

## Website behaviour

- Supabase Auth handles signup, login, persistent sessions and logout.
- Profiles and saved delivery addresses are stored per signed-in customer.
- Products load from the Supabase `products` table, with bundled catalogue data as a connection fallback.
- Signed-in carts and wishlists sync to Supabase; guest shopping state remains available until login.
- Checkout validates delivery fields, records the selected payment preference and saves the order with its items.
- Orders, order items and contact messages are stored in Supabase.
- Row Level Security protects customer-specific tables.
- Product catalogue images load from public image URLs, so an internet connection is required for images.
- Cash on Delivery, UPI, Card and Net Banking are selectable checkout options only.
- No payment gateway opens and no payment details are collected.
- Connect a fulfilment workflow and review policies before commercial use.

## Main files

- `assets/css/style.css` — Complete responsive styling
- `assets/js/data.js` — Product and category data
- `assets/js/supabase-config.js` — Browser-safe Supabase project configuration
- `assets/js/backend.js` — Auth and database operations
- `assets/js/app.js` — Shared components, page rendering and interactions
- `supabase/schema.sql` — Tables, RLS policies and initial product catalogue

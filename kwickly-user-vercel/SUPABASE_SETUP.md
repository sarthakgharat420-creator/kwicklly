# Kwickly Supabase Setup

The website is already connected to the configured Supabase project. Complete these steps once before testing accounts and orders.

## 1. Create the database tables

1. Open your Supabase project.
2. Open **SQL Editor**.
3. Select **New query**.
4. Open `supabase/schema.sql` from this project.
5. Copy the complete SQL file, paste it into the query, and click **Run**.
6. Confirm that the result shows success.

This creates secure tables for:

- Profiles
- Products
- Cart items
- Wishlist items
- Orders and order items
- Contact messages

It also enables Row Level Security so signed-in customers can access only their own profile, cart, wishlist, orders and messages.

## 2. Configure authentication

Open **Authentication → URL Configuration** in Supabase.

- During local testing, add `http://127.0.0.1:5500` and/or your Live Server URL to Redirect URLs.
- After deployment, add the final Netlify or Vercel website URL.
- Set the final deployed homepage as the Site URL.

Email confirmation can remain enabled. New users will receive a confirmation email before their first login. For faster local testing, you may temporarily disable **Confirm email** under Authentication provider settings.

## 3. Run the website

Use VS Code Live Server or another local web server. Opening the pages through a local server is recommended for Supabase authentication redirects.

After the SQL setup:

1. Create a new account.
2. Confirm the email if confirmation is enabled.
3. Login.
4. Add products to cart and wishlist.
5. Update the profile and delivery address.
6. Place an order.
7. Check `orders`, `order_items`, `cart_items`, `wishlist_items` and `contact_messages` in Supabase Table Editor.

## Payment behaviour

Cash on Delivery, UPI, Card and Net Banking remain selectable preferences only. No payment gateway, card form, UPI PIN collection or financial transaction is connected.

## Security note

The configured publishable key is designed for browser use and is protected by Row Level Security. Never put a Supabase `service_role` key or database password inside HTML or JavaScript files.

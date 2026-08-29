(function () {
  "use strict";

  const client = window.KWICKLY_SUPABASE_CLIENT;

  const assertClient = () => {
    if (!client) throw new Error("Supabase could not be loaded. Check your internet connection.");
    return client;
  };

  const unwrap = result => {
    if (result.error) throw result.error;
    return result.data;
  };

  const mapProduct = row => ({
    id: Number(row.id),
    name: row.name,
    local: row.local_name || "",
    brand: row.brand,
    unit: row.unit,
    category: row.category,
    price: Number(row.price),
    mrp: Number(row.mrp),
    rating: Number(row.rating),
    reviews: Number(row.reviews),
    eta: Number(row.eta),
    stock: Number(row.stock),
    image: row.image_url
  });

  const mapProfile = (row, authUser) => ({
    id: authUser.id,
    name: row?.name || authUser.user_metadata?.full_name || "Kwickly User",
    email: authUser.email || "",
    phone: row?.phone || "",
    city: row?.city || "Badlapur",
    address: row?.address || "",
    pincode: row?.pincode || ""
  });

  const mapOrder = row => ({
    backendId: row.id,
    id: row.order_number,
    date: new Date(row.created_at).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    }),
    total: Number(row.total),
    payment: row.payment_method,
    status: row.status,
    itemCount: (row.order_items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0),
    items: (row.order_items || []).flatMap(item => Array.from({ length: Number(item.quantity || 0) }, () => Number(item.product_id))),
    delivery: {
      name: row.delivery_name,
      phone: row.delivery_phone,
      address: row.delivery_address,
      city: row.delivery_city,
      pincode: row.delivery_pincode
    }
  });

  async function getSession() {
    const data = unwrap(await assertClient().auth.getSession());
    return data.session;
  }

  async function signUp(email, password, name) {
    const data = unwrap(await assertClient().auth.signUp({
      email,
      password,
      options: { data: { full_name: name } }
    }));
    return data;
  }

  async function signIn(email, password) {
    return unwrap(await assertClient().auth.signInWithPassword({ email, password }));
  }

  async function signOut() {
    unwrap(await assertClient().auth.signOut());
  }

  async function getProfile(authUser) {
    const row = unwrap(await assertClient()
      .from("profiles")
      .select("id,name,phone,city,address,pincode")
      .eq("id", authUser.id)
      .maybeSingle());
    return mapProfile(row, authUser);
  }

  async function updateProfile(authUser, values) {
    if (values.email && values.email.toLowerCase() !== String(authUser.email || "").toLowerCase()) {
      unwrap(await assertClient().auth.updateUser({ email: values.email }));
    }
    const row = unwrap(await assertClient()
      .from("profiles")
      .upsert({
        id: authUser.id,
        name: values.name,
        phone: values.phone,
        city: values.city,
        address: values.address,
        pincode: values.pincode,
        updated_at: new Date().toISOString()
      }, { onConflict: "id" })
      .select("id,name,phone,city,address,pincode")
      .single());
    return mapProfile(row, { ...authUser, email: values.email || authUser.email });
  }

  async function getProducts() {
    const rows = unwrap(await assertClient()
      .from("products")
      .select("id,name,local_name,brand,unit,category,price,mrp,rating,reviews,eta,stock,image_url")
      .eq("is_active", true)
      .gt("stock", 0)
      .order("id"));
    return (rows || []).map(mapProduct);
  }

  async function getCart(userId) {
    const rows = unwrap(await assertClient()
      .from("cart_items")
      .select("product_id,quantity")
      .eq("user_id", userId));
    return Object.fromEntries((rows || []).map(row => [Number(row.product_id), Number(row.quantity)]));
  }

  async function setCartItem(userId, productId, quantity) {
    if (quantity <= 0) {
      unwrap(await assertClient().from("cart_items").delete().eq("user_id", userId).eq("product_id", productId));
      return;
    }
    unwrap(await assertClient().from("cart_items").upsert({
      user_id: userId,
      product_id: productId,
      quantity: Math.min(10, quantity),
      updated_at: new Date().toISOString()
    }, { onConflict: "user_id,product_id" }));
  }

  async function clearCart(userId) {
    unwrap(await assertClient().from("cart_items").delete().eq("user_id", userId));
  }

  async function getWishlist(userId) {
    const rows = unwrap(await assertClient()
      .from("wishlist_items")
      .select("product_id")
      .eq("user_id", userId));
    return (rows || []).map(row => Number(row.product_id));
  }

  async function setWishlistItem(userId, productId, saved) {
    if (!saved) {
      unwrap(await assertClient().from("wishlist_items").delete().eq("user_id", userId).eq("product_id", productId));
      return;
    }
    unwrap(await assertClient().from("wishlist_items").upsert({
      user_id: userId,
      product_id: productId
    }, { onConflict: "user_id,product_id", ignoreDuplicates: true }));
  }

  async function clearWishlist(userId) {
    unwrap(await assertClient().from("wishlist_items").delete().eq("user_id", userId));
  }

  async function mergeGuestState(userId, cart, wishlist) {
    const cartEntries = Object.entries(cart).filter(([, quantity]) => Number(quantity) > 0);
    if (cartEntries.length) {
      unwrap(await assertClient().from("cart_items").upsert(cartEntries.map(([productId, quantity]) => ({
        user_id: userId,
        product_id: Number(productId),
        quantity: Math.min(10, Number(quantity)),
        updated_at: new Date().toISOString()
      })), { onConflict: "user_id,product_id" }));
    }
    if (wishlist.length) {
      unwrap(await assertClient().from("wishlist_items").upsert(wishlist.map(productId => ({
        user_id: userId,
        product_id: Number(productId)
      })), { onConflict: "user_id,product_id", ignoreDuplicates: true }));
    }
  }

  async function getOrders(userId) {
    const rows = unwrap(await assertClient()
      .from("orders")
      .select("id,order_number,created_at,total,payment_method,status,delivery_name,delivery_phone,delivery_address,delivery_city,delivery_pincode,order_items(product_id,product_name,quantity,unit_price)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }));
    return (rows || []).map(mapOrder);
  }

  async function createOrder(userId, payload) {
    const orderRow = unwrap(await assertClient()
      .from("orders")
      .insert({
        user_id: userId,
        subtotal: payload.subtotal,
        delivery_fee: payload.deliveryFee,
        handling_fee: payload.handling,
        total: payload.total,
        payment_method: payload.payment,
        status: "Order confirmed",
        delivery_name: payload.delivery.name,
        delivery_phone: payload.delivery.phone,
        delivery_address: payload.delivery.address,
        delivery_city: payload.delivery.city,
        delivery_pincode: payload.delivery.pincode
      })
      .select("id,order_number,created_at,total,payment_method,status,delivery_name,delivery_phone,delivery_address,delivery_city,delivery_pincode")
      .single());

    unwrap(await assertClient().from("order_items").insert(payload.items.map(item => ({
      order_id: orderRow.id,
      product_id: item.productId,
      product_name: item.name,
      quantity: item.quantity,
      unit_price: item.price
    }))));

    return mapOrder({ ...orderRow, order_items: payload.items.map(item => ({
      product_id: item.productId,
      product_name: item.name,
      quantity: item.quantity,
      unit_price: item.price
    })) });
  }

  async function submitContact(message) {
    unwrap(await assertClient().from("contact_messages").insert(message));
  }

  window.KwicklyBackend = {
    enabled: Boolean(client),
    client,
    getSession,
    signUp,
    signIn,
    signOut,
    getProfile,
    updateProfile,
    getProducts,
    getCart,
    setCartItem,
    clearCart,
    getWishlist,
    setWishlistItem,
    clearWishlist,
    mergeGuestState,
    getOrders,
    createOrder,
    submitContact
  };
})();

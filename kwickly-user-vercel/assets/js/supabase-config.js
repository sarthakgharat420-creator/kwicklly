(function () {
  "use strict";

  const config = {
    url: "https://upphlwvawzflrgbsidiu.supabase.co",
    publishableKey: "sb_publishable_mNwHt1EIyc5u_QjIYAZa5Q_c-X8czyN"
  };

  window.KWICKLY_SUPABASE_CONFIG = config;

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    window.KWICKLY_SUPABASE_CLIENT = null;
    return;
  }

  window.KWICKLY_SUPABASE_CLIENT = window.supabase.createClient(
    config.url,
    config.publishableKey,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    }
  );
})();

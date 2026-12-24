"""How the automatic jobs show Supabase their key (the SUPABASE_SERVICE_KEY secret)."""


def key_headers(key):
    """A secret key (sb_secret_...) goes in one header. The service_role key it replaces goes in two."""
    key = key.strip()
    return {"apikey": key} if key.startswith("sb_") else {"apikey": key, "Authorization": "Bearer " + key}

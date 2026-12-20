# Reader form (typed brief form used by both readers)

Read ONE client request and fill this JSON object. Use ONLY what the request says. For every non-null field give `quote`: the exact words copied from the request (verbatim, shortest span that supports the value). If the request does not settle a field, use null. Do not guess, do not use common sense defaults.

```json
{
  "id": "<request id>",
  "project_type": {"value": "website | web_app | mobile_app | design | other", "quote": "..."} | null,
  "page_count": {"value": <integer>, "quote": "..."} | null,
  "pages": {"value": ["home", "about", ...], "quote": "..."} | null,
  "features": {"value": ["contact_form" | "online_ordering" | "payments" | "booking" | "login_accounts" | "blog" | "cms_editing" | "ecommerce_catalog" | "search" | "gallery" | "multilingual" | "admin_dashboard" | "maps" | "chat" | "api_integration" | "other:<short>"], "quote": "..."} | null,
  "content_owner": {"value": "client | builder | shared", "quote": "..."} | null,
  "deadline": {"value": "<as stated, e.g. '2 weeks', '15 March', 'ASAP'>", "kind": "date | duration | relative | vague", "quote": "..."} | null,
  "budget": {"value": "<as stated, e.g. '$500', '₹25k', 'around 300'>", "kind": "fixed | max | range | approx", "quote": "..."} | null,
  "design_direction": {"value": ["<words used, e.g. modern, clean>"], "quote": "..."} | null,
  "platform": {"value": "<e.g. wordpress, shopify, react, flutter, any>", "quote": "..."} | null,
  "done_criteria": {"value": "<what counts as finished>", "quote": "..."} | null,
  "revisions": {"value": "<as stated>", "quote": "..."} | null,
  "hosting_domain": {"value": "client_has | builder_provides | other", "quote": "..."} | null,
  "other_requirements": [{"value": "<any other stated deliverable, constraint, date or responsibility>", "quote": "..."}]
}
```

Output: one JSON object per request, all in one JSON array, nothing else.

# Manager integration gate

This preview makes no API requests. Verify the current official Manager extension manifest, installation mechanism, host-origin validation and message schema before implementing the bridge. Never send credentials to the hosting site. Read inventory item keys, BOM yields, units, location and applicable stock valuation from Manager. Normalize BOM consumption to one finished unit. Allocate actual batch material issues according to BOM weights; distinguish standard proportional allocation from measured actual product-specific consumption. Require explicit eligible output mappings for fallback weight or unit-count allocation. Prevent missing recipes from silently allocating cost.

Native production orders are intended as the accounting records, one per output with apportioned input quantities. Test actual Manager valuation and quantity precision; preview cost may differ from Manager's posting cost. Confirm reconciliation, permissions, batch reference uniqueness, concurrency, partial failure recovery, and edit/delete behavior before writes. Do not assume batch API is atomic. The standard New Production Order control may remain visible unless Manager supports hiding it; staff workflow should use APO.

GitHub Pages: enable deployment from main / root in repository Settings > Pages after reviewing the preview. No private data in source or hosting logs.

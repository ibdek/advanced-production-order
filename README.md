# Advanced Production Order (APO)

Multi-output manufacturing extension for Manager.io / Manager.cloud.

## Development preview

Static HTML and JavaScript, intended for GitHub Pages. No credentials or business data belong in this public repository. Live Manager posting is disabled until the extension bridge, inventory valuation and transaction reconciliation are verified.

## Costing

Allocate each actual material quantity and cost independently, using BOM quantity per finished unit multiplied by output quantity. Explicit weight and unit-count bases are supported for eligible shared materials; missing allocation data must block calculation rather than silently invent a recipe. All quantities for a material must use the same inventory unit. Material costs are provided as batch totals in integer minor currency units; the engine reconciles rounding using largest remainders. Manager's actual inventory valuation must be verified before posting.

## Run

Serve the repository using a static HTTP server. Run `node --test` for costing tests (Node 20+).

## Integration roadmap

1. Preview form and independent allocation engine.
2. Verify current Manager extension bridge and production-order context; retrieve inventory and BOM data.
3. Validate native transaction plan in a test business, including stock, valuation, duplicate prevention and partial-failure recovery.
4. Enable posting only after reconciliation tests pass. Native orders remain the accounting records; APO is the user-facing workflow.

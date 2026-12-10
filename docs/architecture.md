# Architecture

Next.js web -> REST API -> NestJS (modular monolith) -> PostgreSQL

Modules: auth, catalog, inventory, cart, orders, payments, fulfillment, refunds, notifications, audit, admin.

## Order model
Order -> VendorOrder (one per shop) -> OrderItem (price snapshot), ShipmentEvent (history)

Fulfillment: CONFIRMED -> PACKED -> SHIPPED -> DELIVERED (CANCELLED allowed before SHIPPED).

## Stock rules
| Event | stock | reserved |
|---|---|---|
| Checkout | - | +q |
| Cancel | - | -q |
| Delivered | -q | -q |
| Return approved with restock | +q | - |

Lock order: parent order first, then variants sorted by id.

# Business Modules

Scoops is divided into cohesive business modules. Each module owns its domain
rules, use cases, persistence adapters, application endpoints, and user
experience. Shared infrastructure supports those modules without absorbing their
business responsibilities.

Modules exchange identifiers, explicit contracts, and business events. A module
must not import another module's internal entities, repositories, database models,
or implementation details.

## Identity

Identity owns the platform's establishments, users, profiles, statuses,
authentication, access, and identity-related auditing.

The model uses `User` as the entity that grants access to an establishment. In
the MVP, a user belongs to one establishment, and the user identifier is the same
identifier provided by the authentication provider.

Product requirements are documented in
[`prds/identity.md`](prds/identity.md).

## Billing

Billing owns the commercial relationship between an establishment and Scoops:
the offer, trial period, subscription, recurring charges, tax documents,
delinquency, cancellation, reactivation, and commercial product availability.

Billing maintains the subscription lifecycle and determines the establishment's
commercial access level. Payment-provider and tax-document-provider integrations
belong to this boundary, but those providers do not define its business rules.

Billing sells, enables, and meters invoicing through the `Scoops Fiscal` plan,
and its own tax documents are the NFS-e Scoops issues to the establishment.
The establishment's tax documents for its sales belong to Tax. Payments made
by an establishment's customers, cash, change, and sales reconciliation are
outside Billing and are not currently provided by any module; PDV only records
each order's payment method. Billing must not assume those responsibilities.

Product requirements are documented in
[`prds/billing.md`](prds/billing.md).

## MRP

MRP owns products, categories, brands, inventory, recipes, production, and
accompaniments. It is authoritative for stock and production behavior consumed by
the sales operation.

Product requirements are documented in [`prds/mrp.md`](prds/mrp.md).

## PDV

PDV, the point-of-sale module, owns sales, sales channels, carts, orders, combos,
inventory consumption, and sales-operation history.

It consumes product and availability boundaries exposed by MRP without taking
ownership of MRP's catalog, recipe, production, or stock rules.

Product requirements are documented in [`prds/pdv.md`](prds/pdv.md).

## Tax

Tax owns the establishment's own tax documents for its sales: the issuer setup,
tax profiles, product tax data and item codes, NFC-e issuance, cancellation,
invoicing entitlement, and the monthly XML files for the accountant. Its
interface label is `Fiscal`.

It consumes registered and canceled orders from PDV, sellable items from MRP,
and plan and access state from Billing, and reports issued documents to Billing
for metering. PDV and MRP show Tax facts and host Tax parts of their pages
without owning fiscal rules. The invoicing provider sits behind a Tax-owned
boundary. Scoops' own NFS-e to the establishment stays in Billing.

Product requirements are documented in [`prds/tax.md`](prds/tax.md).

## Analytics

Analytics owns establishment-scoped operational indicators, period comparisons,
sales and margin aggregation, product and channel performance rankings, and the
Manager Dashboard experience.

It consumes immutable commercial facts from PDV and current authoritative cost,
stock, and production facts from MRP. Analytics must not rewrite those facts,
reproduce their business rules, or present operational estimates as accounting,
cash-flow, or customer-payment results.

Product requirements are documented in
[`prds/analytics.md`](prds/analytics.md).

## Communication

Communication owns notifications and communications originating from other
modules while keeping message composition and delivery separate from the
business events that trigger them.

Other modules publish facts from their own domain. Communication reacts to those
events and coordinates channels such as transactional email and in-product
notifications. It must not reproduce the originating module's business rules.

Product requirements are documented in
[`prds/communication.md`](prds/communication.md).

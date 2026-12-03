# PDV Product Requirements Document

## 1. Executive Summary

The Scoops PDV module enables operators of ice cream and açaí shops to assemble and
register orders containing products sold as Portions or Resales. It provides four independent
navigation entries: `New sale`, `Orders`, `Sales channels` and `Discounts`. The sidebar may place
them under non-interactive section labels, which are not parent groups.

Operators find eligible products, configure size, brand, accompaniments and quantity, review
the cart, record the order's payment method and register a definitive sale. The payment
method is a recorded fact only; PDV does not process, confirm or reconcile payments. Managers
configure optional sales-channel percentage adjustments and fixed-price Combos. The system calculates prices and discounts, atomically
records the order and stock consumption, and preserves commercial snapshots for later history.

Managers can also cancel any registered order through an explicit, one-way action. Cancellation
preserves the original commercial history and, for each sold line, either returns its consumption
to stock or records it as a loss, as the Manager chooses. In one atomic transaction it restores
returned consumption whose current product and, when applicable, brand stock target still exists,
records skipped restoration facts for deleted targets, records loss and cancellation facts and
keeps the order available in history with a `Canceled` status.

Establishments on the Billing `Scoops Fiscal` plan also issue an NFC-e for their sales. The
[Tax module](tax.md) owns that issuance; PDV records whether each order is a counter sale or a
remote order, collects the buyer's CPF and address when Tax requires them, blocks products
whose tax data is incomplete, hands registered and canceled orders to Tax, prints the DANFE and
shows each order's invoice status and the actions Tax offers. Issuance starts right after
registration and never undoes a sale. Establishments on `Scoops Completo` keep the PDV without
invoicing.

## 2. Problem and Opportunity

Ice cream shops need to combine sizes, quantities, accompaniments and packaging while keeping
pricing, discounts, inventory consumption and sales history consistent. Without a centralized
flow, service is exposed to incorrect calculations, divergent inventory, inconsistent discounts
and incomplete history.

The opportunity is to let a trained operator assemble and record an ordinary order in up to 60
seconds without manual price calculation, partial stock write-off or duplicate sales. Scoops can
differentiate through ice-cream-shop-specific Portion consumption, Resale by product and brand,
atomic stock validation, automatic application of the greatest-savings Combo combination,
optional channel pricing and snapshots that survive later registration changes or deletion.

According to their official pages, Brazilian food-service and point-of-sale competitors commonly
combine POS, inventory, cash, finance, delivery and tax issuance. Scoops does not seek to
replicate that breadth in the MVP; it adds only tax issuance for the establishment's own sales,
owned by the Tax module and sold separately through the Billing `Scoops Fiscal` plan:

| Solution | Audience | Value proposition and features | Public price | Relevant limitation or inference |
| --- | --- | --- | --- | --- |
| [Consumer](https://consumer.com.br/recursos) | Restaurants, bars, snack bars, coffee shops, ice cream shops and other food businesses | A single platform with POS, stock, technical data sheets, cashier, delivery, tax, digital menu and integrations | The official plan page lists options starting at [R$ 59.90/month](https://loja.consumer.com.br/) | No limitation was publicly identified. |
| [Saipos](https://saipos.com/sistema/sorveteria) | Ice cream shops and other food establishments | Centralized management, operations, inventory, delivery, scale integration and sales analysis | The official page lists plans starting at R$ 219.90/month. | No limitation was publicly identified. |
| [Kyte](https://www.kyte.com.br/vender/site-de-pedidos) | Small retail and service businesses | POS, catalog, stock, receipts, credit and cash flow on mobile and computer | PRO at R$49.90/month, GROW at R$69.90/month and PRIME at R$99.90/month | Source-based inference: the official coverage is generalist and does not identify specialization in consumption by size and accompaniment. |
| [MarketUP](https://suporte.marketup.com/hc/pt-br/articles/360000798983-Aplicativos-MarketUP) | Small businesses, including bars and restaurants | Product registration, sales, cashier, offline mode, ERP and NFC-e | Free according to the official page. | Source-based inference: the official coverage is generalist and does not identify specialized Portion assembly. |
| [iFood](https://developer.ifood.com.br/pt-BR/docs/guides/modules/catalog/definitions) | Establishments selling through a marketplace and digital menu | Catalogs, products, add-ons, availability and prices by context | Not publicly identified in this source. | It does not replace Scoops' internal operational control; integration is outside the MVP. |
| Spreadsheet, calculator and manual recording | Small operations without an integrated system | Flexible manual calculation and recording | Variable | Exposes the operation to pricing errors, divergent inventory, duplication and incomplete history. |

The official Consumer page states that its platform combines more than one hundred features and
serves ice cream shops. The official Saipos page for ice cream shops highlights scale integration,
stock and analysis by channel. Official iFood documentation permits different prices for the same
item in `Delivery` and `Digital Menu` contexts and describes
[Combos as structured items](https://developer.ifood.com.br/pt-BR/docs/guides/modules/catalog/guides/combo).
Scoops instead keeps products as ordinary order lines and applies a Combo as an automatic order
discount. Although source-based inference suggests product-specific channel pricing is the more
flexible model used by mature solutions, the confirmed MVP decision is one global percentage per
channel without product exceptions.

Establishments that must document their counter sales want the NFC-e issued from the
registered order instead of typing each sale again elsewhere. The [Tax PRD](tax.md) owns that
problem; PDV only supplies the sale and shows its invoice situation. The Billing PRD owns the
commercial positioning of `Scoops Fiscal`.

## 3. Target Audience

### Primary audience

Operators of independent, small or medium-sized ice cream and açaí shops,
who need to assemble and record orders during service.

### Secondary audiences

- Managers responsible for configuring sales channels and discounts.
- Managers and operators who need to check orders registered by the team.

### Non-audience

- Chains and franchises that depend on advanced multi-store management.
- Restaurants that need tables, controls, kitchen or bill division.
- Operations that require cash management, payment processing or operation offline on first
  launch.

### Context of use

- Service on computer or tablet in landscape mode.
- Simultaneous use by more than one operator in the same ice cream shop.
- Orders received in person or externally and entered manually.
- Operation connected to the server, with real-time stock validation.

### Pains and needs

- Quickly find an available product.
- Assemble portions with size, accompaniments and quantity.
- Register Resale products and the correct brand, when applicable.
- Automatically apply the best combination of eligible Combos.
- Apply different prices per commercial context without duplicating products.
- Avoid negative stock and partial write-offs.
- Consult who registered a sale, when, for what amount and how it was paid.
- See whether each sale received its tax document, without the counter stopping when a
  document fails.

### Jobs to Be Done

- When serving a customer, I want to find and configure products
  quickly to register the order without interrupting service.
- When a sale belongs to a channel with a different price, I want to select
  this channel, so that all values are automatically recalculated.
- When there are two operators selling simultaneously, I want the stock
  be revalidated in the registry, to avoid negative balance or sales
  inconsistent.
- When I need to check a previous sale, I want to open its details,
  to view the data applied at the time of the order.
- When the customer tells me how they will pay, I want to record the payment method on the
  order, so that the team can later find the orders paid by each method.
- When a channel ceases to exist, I want to be able to delete it without losing context
  of previous orders.
- When I configure an offer with different products, I want to define a
  fixed price for the Combo, to promote it without changing the product registration.
- When an order meets more than one offer, I want the system to choose
  automatically the greatest savings, so as not to depend on operator calculations.
- When I take an order by phone or delivery in a `Scoops Fiscal` establishment, I want to record
  the buyer's CPF and address in the cart, so that the order receives a valid NFC-e.
- When a buyer asks for their CPF on the note, I want to type it in the cart, so that the note
  carries it without creating a customer record.
- When I open an order, I want to see its invoice status and what to do about it, so that I know
  whether the sale is documented.

## 4. Objectives and Success Metrics

### Objectives

- Centralize selection of configured products, cart review, channel pricing, Combo application
  and order registration in a fast service flow specialized for ice cream shops.
- Prevent negative stock, partial stock write-offs and duplicate sales during concurrent or
  retried registration.
- Preserve readable commercial and operational history after products, brands, sizes,
  accompaniments, channels or discounts change or are deleted.
- In `Scoops Fiscal` establishments, hand every registered order to Tax without slowing or
  blocking registration.

### Success metrics

- A trained Operator can assemble and register an ordinary order in up to 60 seconds.
- Search results and price or Combo recalculation are presented within 1 second under normal
  conditions.
- Order registration completes within 3 seconds under normal conditions.
- No registered order produces negative stock, a partial stock write-off or a duplicate order or
  stock write-off from a retry.
- Displayed and persisted prices, discounts, subtotals and totals use the same calculation and
  rounding rules.
- Order registration in `Scoops Fiscal` establishments meets the same 3-second goal, because
  invoice issuance runs in Tax after registration.

## 5. Requirements

### PRQ-01 — Sales Channel Management

**Outcome:** The Manager can create and manage optional channels that
apply a global percentage to the paid items of an order. Operators can view channel details
without changing them.

**Actors:** Manager, Operator

**Consumes:** establishment access and profile authorization from the Identity module.

**Provides:** active sales-channel configuration and immutable channel facts consumed by
PRQ-05, PRQ-06, PRQ-07, PRQ-09 and PRQ-10.

#### Capabilities

- **Fields:** each channel has a name, percentage and status.
- **Mandatory name:** the name cannot be empty or composed only of
  spaces.
- **Unique name:** there cannot be channels with the same name in the ice cream shop,
  ignoring uppercase, lowercase and spaces at the ends.
- **Percentage:** accepts values ​​between `−99.99%` and `+100%`, inclusive.
- **Addition:** positive percentage increases prices.
- **Discount:** negative percentage reduces prices.
- **Neutral:** zero percentage identifies the channel without changing prices.
- **Optional channel:** orders can be registered without a channel.
- **No default channel:** no channel is selected automatically.
- **Active status:** only active channels can be selected in new
  sales.
- **Inactivation:** prevents new selections, but does not change previous orders.
- **Deletion:** any channel can be deleted after confirmation, even when
  already used.
- **Snapshot:** editing, inactivating or deleting does not modify the copied data
  for previous orders.
- **Multi-tenancy:** channels are exclusive to the current ice cream shop.
- **Authorization:** management permissions depend on the Identity module.
- **Operator access:** Operators can view the establishment's channel list and details; channel
  creation, editing, activation, inactivation, and deletion remain Manager-only.

#### Experience

- **List:** must display name, percentage, type of adjustment, status and actions.
- **Read-only view:** Operators see channel facts and status but no management actions or edit
  controls.
- **New channel:** must request name, percentage and status.
- **Representation:** additions use a `+` sign, discounts use `−` and percentages
  neutrals use `0%`.
- **Inline validation:** duplicate names and percentages out of range must
  be informed in the field.
- **Empty state:** must explain which channels are optional and offer
  `Create first channel`.
- **Exclusion:** must present confirmation stating that previous orders
  will continue to be preserved.
- **Feedback:** creation, editing, inactivation and deletion must be successful,
  error and loading.
- **Action blocked:** an Operator without permission must not see management actions.
- **Responsiveness:** table and form cannot cut names, percentages or
  actions on smaller screens.
- **Accessibility:** fields must have associated labels and errors announced
  by assistive technology.

---

### PRQ-02 — New Sale Product Catalog

**Outcome:** The Operator can find active, sellable products on the `New Sale` screen and, by
searching by name, also find unavailable products identified with their reason and the product's
sale category.

**Actors:** Operator, Manager

**Consumes:** product, category, size, brand, accompaniment, base-price and availability facts
from the MRP module; product tax-data completeness from Tax PRQ-04; the invoicing-active fact
from Tax PRQ-08.

**Provides:** eligible product catalog and product availability consumed by PRQ-03, PRQ-04 and
PRQ-05.

#### Capabilities

- **Eligibility:** by default, the `New Sale` screen displays only active products with valid
  commercial configuration and available stock, differentiating category of sale.

- **Data source:** products, sizes, brands, accompaniments, base prices and
  consumed quantities are configured in the MRP module.
- **Without commercial editing:** the `New Sale` screen does not allow changing registration,
  price or stock.
- **Portion Category:** is sellable when it has at least one active size and
  valid.
- **Resale Category:** is sellable when it has a valid price and availability.
- **Manufacturable Category:** does not make a product salable without Portion or Resale.
- **Ingredient Category:** does not make a product salable.
- **Portion and Resale:** remain mutually exclusive.
- **Inactive product:** does not appear in new operations.
- **Product without price:** an active product without valid commercial configuration is hidden
  by default, appears only in a name search, disabled and identified as without price, and must
  be corrected in the Products module. A price of `0` is a valid price.
- **Product out of stock:** is hidden by default and appears only in a name search, disabled and
  identified as out of stock. A product without price and without stock is identified only as
  without price.
- **Search-only reveal:** only a non-empty name search, ignoring surrounding spaces, reveals
  unavailable products; the `Portions` and `Resales` filters alone do not. Counts and pagination
  reflect the products returned by the current list or search.
- **Partial portion:** remains selectable when at least one size can
  be sold.
- **Configuration unavailable:** size, brand or accompaniment is unfeasible
  disabled.
- **Stock not reserved:** viewing or adding a product to the cart is not
  reserve balance.
- **Repeated inclusion:** available products can be added again with independent configurations.
- **Missing tax profile:** while invoicing is active, a product without complete tax data under
  Tax PRQ-04 is unavailable for sale. Unlike other unavailable products, it stays visible in the
  grid, disabled, so a Manager can fix it; it cannot be added to the cart. A paid Accompaniment
  without complete tax data is disabled as an option, and its Portion stays sellable. Counts
  include these products.
- **Multi-tenancy:** only products from the current ice cream shop can be displayed.

#### Experience

- **Grid:** products must be presented on quick selection cards.
- **Missing tax profile:** the card shows `No tax profile` with an icon and is disabled. For
  Managers it offers `Choose tax profile`, which opens the Tax assign dialog for that product and
  enables the card on success; Operators see that a Manager must fix it.
- **Search:** must filter by name.
- **Filters:** must offer `All`, `Portions` and `Resales`.
- **Identification:** the card must display name, commercial category and
  availability.
- **Unavailable products:** when revealed by a search, the card is disabled and identified with
  `Out of stock`, or with `No price` and the price line `Price not set`.
- **Product added:** the card of a product present in the cart must display
  the `Added` badge, remains visually distinct and can still open a new
  configuration that creates an independent line while stock permits.
- **Partial unavailability:** unavailable options must inform the reason.
- **Initial empty state:** should guide product registration when not
  there are no eligible products.
- **Empty search status:** should display `No products found` and allow
  Clear search and filters.
- **Loading:** the grid must use skeletons or equivalent indicator.
- **Action blocked:** unavailable cards cannot open the item configuration;
  an existing line's configuration or quantity is adjusted directly in the cart.
- **Responsiveness:** the number of columns must adapt to the width
  available.
- **Accessibility:** cards must be keyboard operable and communicate
  available, unavailable (including its reason) or added states.

---

### PRQ-03 — Portion Item Configuration

**Outcome:** The Operator can select size, accompaniments and
quantity before adding a Portion to the cart.

**Actors:** Operator, Manager

**Consumes:** eligible product catalog from PRQ-02 and Portion size, accompaniment, price,
consumption and availability facts from the MRP module.

**Provides:** valid configured Portion items and their calculated consumption consumed by
PRQ-05 and PRQ-13.

#### Capabilities

- **Required size:** every Portion requires an active size.
- **Mandatory quantity:** must be an integer greater than zero.
- **Side dishes:** are optional and can be multiple.
- **Accompaniment price:** each selected accompaniment uses its Accompaniment product's sale
  price from MRP, shared across every linked Portion and size.
- **Portion price:** add the Portion size price and each selected Accompaniment product's sale
  price once per Portion. Quantity consumed from stock does not multiply the sale price.
- **Free monitoring:** keeps the price equal to zero on any channel.
- **Portion Consumption:** corresponds to
  `size_quantity × sold_quantity`.
- **Accompaniment consumption:** corresponds to
  `quantity_per_portion × quantity_sold`.
- **Single stock:** the write-off uses the product balance.
- **Stock by brand:** automatic write-off uses the current main brand.
- **Invalid main brand:** the configuration is unavailable.
- **Size change:** must update price, consumption and accompaniments
  available.
- **Ownership:** size and accompaniment rules belong to the MRP module.

#### Experience

- **Single flow:** size, accompaniments and quantity must stay the same
  configuration area.
- **Sizes:** must display name, quantity consumed and base price.
- **Side dishes:** must display name, type and base price or `Free`.
- **Quantity:** must have adequate controls for touch and direct input.
- **Summary:** must show final unit price, quantity and subtotal before
  inclusion.
- **Unavailability:** options without sufficient balance must be disabled
  with explanation.
- **Error:** attempt to include invalid configuration must preserve the choices
  already carried out.
- **Action blocked:** `Add to cart` is disabled without size or
  valid quantities.
- **Responsiveness:** the configuration cannot hide the main action.
- **Accessibility:** selectable options must communicate name, status and price.

---

### PRQ-04 — Resale Item Configuration

**Outcome:** The Operator can select the brand, when applicable,
and the quantity of units from a Resale product before adding it to the cart.

**Actors:** Operator, Manager

**Consumes:** eligible product catalog from PRQ-02 and Resale brand, price and availability
facts from the MRP module.

**Provides:** valid configured Resale items and their calculated consumption consumed by PRQ-05
and PRQ-13.

#### Capabilities

- **No size:** Resale does not use portion sizes.
- **No accompaniment:** Resale does not accept accompaniments.
- **Quantity:** must be an integer greater than zero.
- **Single stock:** when the product does not control stock by brand, the write-off
  corresponds to `1 unit × quantity_sold`.
- **Stock by brand:** the operator selects an available Resale brand.
- **Explicit brand:** the write-off occurs in the selected brand, regardless of the
  main brand.
- **Price:** uses the base price of the Resale product or brand configuration.
- **Unavailability:** inactive configurations or without sufficient balance will not
  can be selected.
- **Ownership:** product, brand, price and availability are configured in the MRP module.

#### Experience

- **Selection:** must display product, brand when applicable, base price and
  availability.
- **Quantity:** must have adequate controls for touch and direct input.
- **Summary:** must show final unit price, quantity and subtotal.
- **Out of stock:** unavailable brand or configuration must be disabled.
- **Error:** validations must preserve the informed quantity.
- **Action blocked:** `Add to cart` is disabled without branding
  mandatory or valid quantity.
- **Responsiveness:** options and summary cannot overlap on smaller screens.
- **Accessibility:** each option must communicate product, brand, price and condition.

---

### PRQ-05 — Cart Assembly and Editing

**Outcome:** The Operator can review, edit and remove items before registering the order.

**Actors:** Operator, Manager

**Consumes:** active channel configuration from PRQ-01, eligible product catalog from PRQ-02,
configured Portion items from PRQ-03 and configured Resale items from PRQ-04.

**Provides:** the current unpersisted cart, selected channel, selected payment method and
configured line items consumed by PRQ-06, PRQ-07, PRQ-08 and PRQ-14.

#### Capabilities

- **Temporary cart:** the cart is not a persisted order.
- **No drafts:** exiting or reloading the screen may discard the cart after
  warning.
- **Optional channel:** the cart can be assembled with or without a channel.
- **Initial price:** without channel selected, uses base prices.
- **Direct editing:** size, brand, accompaniments and quantity can be
  changed from the item.
- **Revalidation in editing:** any change recalculates price and consumption.
- **Independent lines:** each addition creates a separate configured line, including
  products already present. Editing, quantity changes and removal affect only that line.
- **Product immutable in editing:** editing a line can change size,
  brand, accompaniments and quantity, but you cannot replace the product with
  another.
- **Removal:** removing an item recalculates the total immediately.
- **Empty cart:** cannot be registered.
- **Payment methods:** the order's payment method is one of a fixed list shared by every ice
  cream shop: `Pix`, `Credit card`, `Debit card` and `Cash`. Methods cannot be created, edited
  or disabled.
- **Required payment method:** an order cannot be registered without exactly one payment method,
  which covers the full order total. Split payment is not supported.
- **No default method:** no payment method is selected automatically; a new or cleared cart
  starts without one.
- **Label only:** the payment method records how the customer paid. It does not change prices,
  channel adjustments or Combo savings, and it does not start any payment processing,
  confirmation, amount received or change calculation.
- **Method preserved:** the selected method remains through item edits, channel changes,
  recalculation, revalidation conflicts and failed registration attempts.
- **Unreserved stock:** items in the cart do not block balance.
- **Movement:** no write-off occurs before definitive registration.

#### Experience

- **Desktop structure:** catalog and cart must remain visible side by side
  side.
- **Item:** must display product, size, brand, accompaniments, quantity,
  unit price and subtotal as applicable.
- **Actions:** each item must offer edit and remove.
- **Quantity:** each line must allow increasing, reducing or informing
  directly the quantity of the product.
- **Correspondence with the catalog:** while a line exists, the card of the
  corresponding product must remain identified with `Added` and
  available for another selection while stock permits.
- **Total:** must remain highlighted.
- **Cart total composition:** display the sum of base unit prices times quantities as
  Subtotal, followed by the channel adjustment as a signed monetary amount and any
  Combo discounts. Total remains the sum of rounded channel-adjusted line subtotals
  minus Combo savings. Compute the channel amount from those rounded line prices.
- **Displayed item prices:** cart, confirmation, order details and print show base
  unit prices and base line subtotals. Show the channel adjustment only in the
  order total composition; preserve server calculations and saved financial facts.
- **Channel:** optional selection must remain visible during assembly.
- **Payment method:** a required selector next to the channel selector must remain visible
  during assembly, offering `Pix`, `Credit card`, `Debit card` and `Cash` with none selected.
- **Empty state:** should display `Add products to start sale`.
- **Output:** must warn that unregistered items will be lost.
- **Feedback:** edits, removals and recalculations should update the interface
  immediately.
- **Action blocked:** `Register order` is disabled when the cart
  is empty, has an invalid configuration or has no payment method selected; the missing payment
  method must be stated as a reason, not communicated by the disabled state alone.
- **Narrow screens:** the cart can take on a dedicated panel, preserving
  access to total and main action.
- **Accessibility:** quantity, editing and removal controls must have
  accessible names; the card's change to `Added` must be announced by
  assistive technology; the payment-method selector must have a label, expose its selected
  option and be keyboard operable.

---

### PRQ-06 — Pricing by Channel

**Outcome:** The Operator sees consistent prices, subtotals and totals calculated from the
optional sales channel selected for the order.

**Actors:** Operator, Manager

**Consumes:** active channel configuration from PRQ-01 and the current cart from PRQ-05.

**Provides:** channel-adjusted line prices, subtotals and totals consumed by PRQ-07, PRQ-08,
PRQ-09 and PRQ-14.

#### Capabilities

- **Without channel:** the final price is the same as the base price.
- **With channel:** applies the same percentage to all paid components.
- **Scope:** Portions, Resales and paid accompaniments receive the adjustment.
- **Free item:** base price equal to zero remains equal to zero.
- **Formula:** `adjusted_price = base_price × (1 + percentage ÷ 100)`.
- **Rounding:** each adjusted unit price is rounded to two places
  decimals before the subtotal.
- **Subtotal:** corresponds to `rounded_unit_price × quantity`.
- **Total:** corresponds to the sum of the rounded subtotals.
- **Change channel:** recalculates all items not yet registered.
- **Single Channel:** A maximum of one channel can be applied to the order.
- **No exception per product:** MVP does not accept specific percentage per
  product and channel.
- **Invalid price:** no combination allowed can make the price negative
  of a paid item.
- **Non-retroactive update:** channel changes do not change orders
  registered.

#### Experience

- **Selector:** must offer active channels and the `No channel` option.
- **Optionality:** the absence of a channel does not block the registration.
- **Immediate feedback:** selection or exchange recalculates the channel adjustment, Combo
  savings and total; cart lines keep displaying base prices and base subtotals, following PRQ-05.
- **Transparency:** must display the name and percentage of the selected channel.
- **No channel:** must identify that base prices are being used.
- **Loading:** the recalculation must have a visual state when it is not instantaneous.
- **Error:** recalculation failure must maintain the previous selection and preserve the
  cart.
- **Accessibility:** price adjustment cannot be communicated by color alone.

---

### PRQ-07 — Channel, Combo, Price and Stock Revalidation

**Outcome:** The Operator can register an order only after its channel, Combos, product prices,
configurations and consolidated stock consumption have been revalidated against current
authoritative facts.

**Actors:** Operator, Manager

**Consumes:** current channel configuration from PRQ-01, the cart from PRQ-05, calculated prices
from PRQ-06, active Combo definitions from PRQ-13, applied Combo facts from PRQ-14, current
product, brand, price and stock availability from the MRP module, and current product tax-data
completeness and the invoicing state from Tax PRQ-04 and PRQ-08.

**Provides:** a current, all-or-nothing registration decision and reviewed order values consumed
by PRQ-08.

#### Capabilities

- **Competition:** multiple operators can register orders simultaneously.
- **Updated channel:** registration uses the current channel configuration.
- **Channel changed:** if name or percentage changed, the cart is recalculated and
  requires new confirmation.
- **Updated accompaniment price:** before registration, revalidate each selected Accompaniment's
  current MRP price. If it changed while the item was in an unregistered cart, recalculate the
  affected prices and totals using the current value and require the Operator to review and confirm
  the updated cart. Registered order snapshots remain unchanged.
- **Inactive or deleted channel:** the selection is removed; the operator can proceed
  without channel or choose another one.
- **Current combos:** eligibility, composition, price, status and best
  combination must be recalculated with the current settings.
- **Combo changed:** if the discount or best combination changes, the cart is
  recalculated and requires new confirmation.
- **Invalid combo:** the discount is removed without removing the products from the
  cart.
- **Updated stock:** validation uses the most recent balances.
- **Consolidation:** consumptions that reach the same product or brand are added together
  before validation.
- **Negative stock:** is not allowed.
- **No exception:** there is no configuration to allow sales below zero.
- **Total blocking:** insufficiency in any component blocks the entire order.
- **No partial write-off:** no movement is maintained after failure.
- **Tax data:** while invoicing is active, an order with an invoiceable item whose tax data is no
  longer complete under Tax PRQ-04 is refused at registration, like an insufficient item.
- **Cart preserved:** channel, Combo or stock failures do not discard cart items.
- **Retry:** the operator must confirm again after the correction.

#### Experience

- **Channel changed:** must inform the previous and current percentage.
- **Accompaniment price changed:** must show the updated item price and total, preserve the cart,
  and request confirmation before registration.
- **Channel removed:** must explain that the order is using base prices until another channel is
  selected.
- **Combo changed:** must inform that the discounts have been recalculated and
  request a review of the values.
- **Insufficient item:** must be highlighted in the cart.
- **Item without tax profile:** must be highlighted in the cart with `No tax profile`, offering
  the Operator to remove it and the Manager to choose its profile.
- **Details:** must inform product or brand, quantity required,
  available and missing.
- **Example message:** `Insufficient stock of Granola Frooty: required
  300 g, 200 g available, 100 g missing`.
- **Fix:** operator should be able to edit or remove the affected item.
- **Action blocked:** the record remains blocked as long as there is
  known insufficiency.
- **Accessibility:** messages must be associated with affected items and
  announced by assistive technology.

---

### PRQ-08 — Order Confirmation and Registration

**Outcome:** The Operator explicitly confirms a definitive order that is created exactly once
with all stock consumption in one atomic transaction.

**Actors:** Operator, Manager

**Consumes:** the current cart from PRQ-05, channel-adjusted prices from PRQ-06, the current
registration decision from PRQ-07, applied Combo facts from PRQ-14, current component-level
operating-cost facts from MRP, the sale type from PRQ-17, the invoicing-active fact from Tax
PRQ-08 and the invoice view from PRQ-18.

**Provides:** completed, numbered order facts, atomic stock-consumption facts, and the
registration-time cost facts consumed by PRQ-09; the registered-order fact, with its total,
sale type, buyer identification and `Print receipt` choice, consumed by Tax PRQ-05 and PRQ-06.

#### Capabilities

- **Mandatory confirmation:** the order cannot be registered by an action
  implicit.
- **Summary:** must contain channel or `No channel`, payment method, number of items, Combos
  applied, economy and total.
- **Final registration:** confirmation creates a completed order.
- **Payment method recorded:** the order stores the selected payment method in the same atomic
  transaction as the order and its stock consumption. A request without a valid payment method
  is rejected by the server.
- **No payment processing:** there is no payment processing, confirmation, cashier, amount
  received or change; registration does not depend on any payment outcome.
- **Atomic transaction:** order creation and stock issues occur at the same time
  transaction.
- **Cost capture:** the final registration captures the current known MRP operating cost of every
  sold Portion base, Resale product or brand, and accompaniment component. A missing cost remains
  explicitly unknown and never becomes zero.
- **Cost consistency:** cost facts used by the order snapshot are captured as part of the same
  authoritative registration decision and cannot be replaced by a later product or recipe value.
- **Idempotence:** repeated clicks, resends or delayed responses cannot
  duplicate order or stock.
- **Numbering:** each ice cream shop has its own increasing sequence.
- **Visible identification:** the user sees `Order #<number>`.
- **Internal identifier:** may exist separately and should not be displayed
  as the main reference.
- **Immutability:** the order cannot be edited, reversed or deleted in MVP;
  cancellation follows PRQ-15 and does not alter preserved snapshots.
- **Sale type and identification:** while invoicing is active, the order records the sale type
  of PRQ-17 in the same atomic transaction, and registration is refused while a required buyer
  identification or address is missing or invalid. The identification and the `Print receipt`
  choice are handed to Tax with the registered-order fact.
- **Invoicing outside the transaction:** registration never waits for, depends on or is undone
  by invoice issuance, which Tax starts after the atomic transaction completes.
- **Success:** clears the cart, including the selected channel, payment method, sale type and
  buyer identification, only after confirmation from the server.
- **Failure:** does not create order or maintain any write-off.

#### Experience

- **Final dialog:** must allow `Return to cart` or `Register order`.
- **Invoice summary:** while invoicing is active, the summary also states the sale type, the
  masked buyer identification and whether an NFC-e will be issued, and offers `Print receipt`, on by default.
- **Invoice status after success:** the success view shows the invoice status as defined in
  PRQ-18.
- **Prevention of double sending:** during processing, the action must be
  blocked and indicate charging.
- **Success:** should display `Order #<number> registered successfully` and initiate a
  empty cart.
- **Transactional failure:** should display `Unable to register order.
  No stocks were changed. Please try again`.
- **Connection lost:** must preserve the cart on the screen and allow new
  attempt.
- **Irreversible action:** the dialog must inform that payment refunds and
  payment reversals are not available in the MVP; order cancellation is a
  separate Manager-only lifecycle action.
- **Accessibility:** focus must be moved to the dialog and returned to the element
  source when it is closed.

---

### PRQ-09 — Order Snapshot

**Outcome:** Authorized users can rely on immutable commercial and operational facts preserved
at the time an order is registered.

**Actors:** Operator, Manager

**Consumes:** channel facts from PRQ-01, calculated prices from PRQ-06, completed order and stock
consumption facts from PRQ-08, the sale type from PRQ-17, applied Combo facts from PRQ-14 and product configuration facts
from the MRP module.

**Provides:** immutable order snapshots consumed by PRQ-10, Tax PRQ-06 and Analytics, including
reconciled commercial, cancellation, cost, and cost-completeness facts.

#### Capabilities

- **General data:** identifier, sequence number, ice cream shop, date, time,
  operator, payment method, quantity of items and total.
- **Payment method snapshot:** the recorded payment method never changes after registration,
  including after cancellation.
- **Orders without payment method:** orders registered before payment methods were recorded
  are explicitly identified as not informed; no method is inferred or backfilled for them.
- **Channel snapshot:** original identifier, name and percentage, when
  selected.
- **No channel:** must be explicitly persisted as no channel.
- **Product snapshot:** original identifier, name and commercial category.
- **Brand snapshot:** original identifier and name, when applicable.
- **Size snapshot:** original identifier, name and quantity consumed,
  when applicable.
- **Snapshot of accompaniment:** original identifier, name, type, quantity
  consumed, base price and final price.
- **Combo Snapshot:** original identifier, name, fixed price, economy,
  participating configurations and quantities, pre-discount prices and
  links to order lines.
- **Prices:** each line preserves base price, final unit price, quantity and
  subtotal.
- **Operating-cost snapshot:** each sold configuration preserves the known cost of its Portion base,
  Resale product or brand, and accompaniment components at registration time, together with explicit
  known or unknown completeness for every required component.
- **Historical COGS:** component costs are multiplied by sold quantity and retained without later
  reconstruction from current MRP values. Missing cost is never stored or interpreted as zero.
- **Combo allocation:** Combo savings are allocated proportionally across participating sold
  configurations using their pre-Combo sales values. Cent rounding is deterministic, and any
  residual is assigned deterministically so allocated line values reconcile exactly with the order
  total.
- **Product attribution:** paid accompaniment revenue and operating cost are attributed to the
  parent Portion for Analytics while the accompaniment snapshot remains independently readable.
- **Consumptions:** the quantities of stock calculated for the
  sale.
- **Cancellation snapshot:** when canceled, the order preserves status,
  cancellation date and time, canceling Manager and optional cancellation
  reason without changing any original order snapshot.
- **Restoration facts:** exact product and brand consumptions restored by cancellation, plus any
  restoration skipped because its current product or brand stock target no longer exists, remain
  auditable alongside original sale consumptions.
- **Registration exclusions:** deletion of any registration cannot make the
  invalid order.
- **Non-retroactive update:** no registration changes modify snapshots.
- **Cancellation preservation:** cancellation changes lifecycle and stock
  balance only; it does not rewrite products, configurations, channel,
  Combos, prices, totals or original sale consumptions.
- **Multi-tenancy:** snapshots belong exclusively to the ice cream shop of the order.

#### Experience

- **Readability:** history should show copied names, not identifiers
  technical identifiers.
- **Missing channel:** should display `No channel`.
- **Missing payment method:** should display `Not informed`.
- **Values:** must display the actual values.
- **Registration deleted:** should not generate missing item messages in the history.
- **Error state:** failed to load details should allow retry without
  lose the listing filters.
- **Responsiveness:** extensive details must break lines without cutting content.
- **Accessibility:** groupings must have titles and reading order
  coherent.

---

### PRQ-10 — Order History

**Outcome:** Operators and Managers can consult all orders from the current ice cream shop and
open their immutable details.

**Actors:** Operator, Manager

**Consumes:** active and historical channel identity from PRQ-01, immutable order snapshots from
PRQ-09, the invoice view from PRQ-18, pending-obligation access from Tax PRQ-08 and
establishment access from the Identity module.

#### Capabilities

- **Sort:** most recent orders appear first.
- **Period filter:** accepts start and end date.
- **Channel filter:** accepts a specific channel or `No channel`.
- **Payment-method filter:** accepts `Pix`, `Credit card`, `Debit card`, `Cash` or
  `Not informed`.
- **Search:** accepts an order sequence number or snapshotted product name and remains scoped to
  the current ice cream shop.
- **Combined filters:** search, period, channel, payment method and status can be used
  simultaneously.
- **Scope of the Operator:** the Operator consults orders from the entire ice cream shop, not
  just their own.
- **Loading:** must use pagination or incremental loading.
- **Restart:** changing filters restarts the results navigation.
- **Details:** exclusively use registered snapshots.
- **Status:** each order displays `Registered` or `Canceled`, and users can
  filter by status.
- **No edit/reversal/deletion:** there are no edit, reverse or delete actions;
  a Manager can cancel a registered order according to PRQ-15.
- **Analytics boundary:** order history does not embed reports or duplicate the Dashboard;
  establishment indicators belong to Analytics, and exports remain outside the MVP.
- **Multi-tenancy:** orders from other ice cream shops can never be returned.

#### Experience

- **Filters:** search, period, channel, payment method and status must appear above the listing.
- **Line:** must display number, date, time, operator, channel, payment method, number of items
  and total, plus the invoice status of PRQ-18 for orders that have one.
- **Detail:** must present payment method, items, configurations, quantities, prices,
  subtotals, consumption and total, plus the invoice card defined in PRQ-18 when the order has
  an invoice.
- **No channel:** must be filterable and displayed as `No channel`.
- **Loading:** must use skeletons or equivalent indicator.
- **General empty status:** should inform you that there are no orders yet.
- **Filtered empty state:** should inform that no orders match the
  filters and offer `Clear filters`.
- **End of listing:** you should not request new lots when there are no more
  data.
- **Error:** must preserve filters and allow retrying.
- **Responsiveness:** listing can adapt columns, but number, date and total
  must remain visible.
- **Accessibility:** filters, actionable lines and details must be navigable
  by keyboard.

---

### PRQ-11 — Permissions, Navigation and Isolation

**Outcome:** Operators and Managers see only the PDV navigation and actions authorized for their
profiles, with all data isolated to the current establishment.

**Actors:** Operator, Manager

**Consumes:** establishment, authentication and profile authorization facts from the Identity
module.

**Provides:** profile-gated navigation, management actions and cancellation authorization
consumed by PRQ-01, PRQ-10, PRQ-13 and PRQ-15.

#### Capabilities

- **Independent navigation:** must contain `New sale`, `Orders`,
  `Sales channels` and `Discounts`, each directly accessible and without an expandable or
  clickable parent group. The sidebar may arrange entries from every module under non-interactive
  section labels: `General` (Dashboard), `Operation` (`New sale`, `Orders`) and `Commercial`
  (Products, `Sales channels`, `Discounts`). A label is not an entry, cannot be opened or
  expanded, and is not displayed when all of its entries are hidden for the profile. Operators may
  open all four areas; `Sales channels` and `Discounts` are read-only for them.
- **Fiscal area:** the `Fiscal` sidebar entry and every fiscal permission belong to Tax PRQ-01.
  Operators choose the sale type at checkout and can view invoice status.
- **Operator:** can assemble, register and consult orders.
- **Manager:** has Operator permissions and manages channels and discounts. Operators may view
  channel and discount records but cannot manage them.
- **Cancellation authorization:** only Managers can cancel registered orders;
  Operators can view cancellation status and details but cannot initiate it.
- **Product Configuration:** remains outside the Sales module.
- **Authorization:** profile rules depend on the Identity module.
- **Isolation:** products, channels, sequences, orders and histories are always
  filtered by the current ice cream shop.
- **Direct access:** a URL cannot bypass permissions.
- **Minimum audit:** each order must preserve the responsible Operator.

#### Experience

- **Menus:** items without permission should not be displayed.
- **Access denied:** must present clear guidance without revealing data.
- **Consistency:** page titles must match the page names
  navigation.
- **No product shortcuts:** `New sale` does not offer registration editing.
- **Session feedback:** loss of authentication should preserve cart on screen
  when technically possible and request new authentication.
- **Responsiveness:** navigation cannot block main content on screens
  minors.
- **Accessibility:** active navigation status must be communicated in addition to color.

---

### PRQ-12 — Performance, Responsiveness and Accessibility

**Outcome:** Operators and Managers can use all four PDV areas quickly and accessibly on priority
devices while receiving consistent server-backed results.

**Actors:** Operator, Manager

#### Capabilities

- **Priority devices:** computer and tablet in landscape mode.
- **Search:** should present results within 1 second under normal conditions.
- **Recalculation:** must update values ​​within 1 second under normal conditions.
- **Registration:** must complete within 3 seconds under normal conditions.
- **Operational Goal:** a trained operator must record a common order in
  up to 60 seconds.
- **Online operation:** connection to the server is mandatory.
- **No offline queue:** orders are not registered locally for synchronization
  later.
- **Security:** protected actions must also be validated on the server.
- **Consistency:** displayed and persisted values must use the same
  calculation and rounding.

#### Experience

- **Main layout:** catalog and cart are side by side when available
  space.
- **Narrow screens:** the cart can open in a separate panel.
- **Touch targets:** main controls must have a minimum contact area
  `44×44px`.
- **Contrast:** texts and controls must meet level AA.
- **Semantics:** success, alert, error and unavailability cannot depend on
  just in color.
- **Keyboard:** search, catalog, settings, cart, dialogs and filters must
  be keyboard operable.
- **Focus:** must remain visible and follow logical order.
- **Screen readers:** labels, states, errors and critical updates must be
  communicated.
- **Loading:** asynchronous actions must present feedback without offsets
  unnecessary abruptness.
- **Connection failure:** must inform that the sale was not registered and preserve
  the current cart for retry.

---

### PRQ-13 — Combo Discount Management

**Outcome:** The Manager can create and manage discounts of the type Combo, made up of different
products and sold for a fixed final price. Operators can view Combo definitions without changing
them.

**Actors:** Manager, Operator

**Consumes:** establishment access and profile authorization from the Identity module; product,
size, accompaniment, brand, price and availability facts from the MRP module; configured Portion
and Resale facts from PRQ-03 and PRQ-04.

**Provides:** active, validated Combo definitions consumed by PRQ-07 and PRQ-14.

#### Capabilities

- **Type in MVP:** `Combo` is the only type of discount available.
- **Fields:** each Combo has a name, type, components, fixed final price and
  status `Active` or `Inactive`.
- **Required name:** cannot be empty or contain only spaces.
- **Unique name:** Combos with the same name cannot exist in the ice cream shop,
  ignoring uppercase, lowercase and spaces at the ends.
- **Minimum composition:** requires at least two different products.
- **Quantity per component:** must be an integer greater than zero.
- **Exact portion:** the component must register product, size and set of
  side dishes included.
- **Unsized portion:** cannot be added to the Combo.
- **Exact resale:** the component must register the product and brand, when
  applicable; Resale does not have packaging.
- **Fixed price:** must be greater than zero and represents the final value of a
  application of the Combo, regardless of the sales channel.
- **Mandatory savings:** the Combo can only be activated when its fixed price
  is less than the current sum of the components at the base prices.
- **No validity:** the MVP has no start date, end date or schedule.
- **Active status:** only active Combos participate in new sales.
- **Automatic inactivation:** if a product, size, accompaniment, brand or
  required configuration becomes invalid, inactive or is deleted, the Combo must
  be automatically deactivated.
- **Reactivation:** requires correction of components and new validation of the economy.
- **Edition:** changes only affect unregistered carts and orders
  futures.
- **Exclusion:** any Combo can be deleted after confirmation, even when
  already used.
- **History:** editing, inactivating or deleting does not change registered orders.
- **Multi-tenancy:** discounts belong exclusively to the current ice cream shop.
- **Permission:** only Managers can create, edit, activate, inactivate or
  delete Combos.
- **Operator access:** Operators can view the establishment's Combo list and details, including
  status and composition; all Combo management actions remain Manager-only.

#### Experience

- **Navigation:** `Discounts` must be an independent entry of the module.
- **List:** must display name, type, price of the Combo, quantity of products,
  status and actions.
- **Read-only view:** Operators inspect Combo facts and status but see no create, edit, activate,
  inactivate, or delete actions.
- **Search:** the placeholder must be
  `Search by discount or product name…`.
- **Filters:** must only offer `Type` and `Status`.
- **Creation:** the screen must request name, components, final price and status.
- **Add product:** should open a dialog that differentiates Resale Portion
  and requires the exact applicable configuration.
- **Unavailable products in Add product:** the list shows only sellable products by default; a
  name search also reveals matching products without price or out of stock, disabled and
  identified with their reason. Combo composition, validation and activation rules are unchanged.
- **Economy:** the form must compare the current sum of the components with the
  Combo price and display the calculated savings.
- **Inline validation:** duplicate name, insufficient composition, component
  repeated or invalid and price without savings must be informed next to the field
  corresponding.
- **Empty state:** must explain the purpose of the discounts and offer
  `Create first discount`.
- **Filtered empty state:** should offer `Clear filters`.
- **Exclusion:** must present confirmation stating that the history will be
  preserved and opened carts will be revalidated.
- **Feedback:** creation, editing, activation, inactivation and deletion must present
  success, error and loading.
- **Action blocked:** Operators do not see management actions.
- **Responsiveness:** table, form and dialog cannot hide fields or
  main actions on smaller screens.
- **Accessibility:** fields, selectors, errors, statuses and confirmations must be
  keyboard operable and announced by assistive technology.

---

### PRQ-14 — Automatic Combo Application

**Outcome:** The Operator automatically receives the eligible combination of Combos that
produces the greatest total savings without reusing product units.

**Actors:** Operator, Manager

**Consumes:** the current cart from PRQ-05, channel-adjusted prices from PRQ-06 and active Combo
definitions from PRQ-13.

**Provides:** applied Combo discounts, savings and participating-unit facts consumed by PRQ-07,
PRQ-08 and PRQ-09.

#### Capabilities

- **Automatic detection:** add, edit or remove a line, change its
  quantity or changing the channel must recalculate the eligible Combos.
- **Exact match:** a unit only meets a component when
  product, size, accompaniments and brand fully correspond to the
  Combo configuration, as applicable.
- **Participating units:** the required quantities must exist in the cart.
- **Single application:** each Combo can be applied at most once per
  request.
- **Different Combos:** more than one Combo can be applied to the same order.
- **No reuse:** a product unit cannot participate in two
  Combos.
- **Greater savings:** if there is a dispute over units, the system must choose the
  set of Combos with the highest total savings.
- **Tiebreaker:** combinations with the same total savings must prioritize,
  deterministically, the Combos created first.
- **Positive savings:** a Combo is only applied when it reduces the order total.
- **Channel-reduced savings:** activation checks savings against base prices (PRQ-13), while
  application uses channel-adjusted prices. An active Combo is therefore not applied when a
  negative channel percentage removes its savings; the cart continues without that discount and
  without an error message.
- **Mandatory application:** the Operator cannot manually remove a Combo
  eligible.
- **Lines preserved:** the products remain in their original lines and
  they retain base price, channel-adjusted price, quantity and subtotal.
- **Discount on order:** Combo savings must be recorded as a discount
  at the order level, linked to participating units and lines, without changing
  the original unit price.
- **Formula:** `savings = sum of final prices of participating units − fixed price of the Combo`.
- **Independent fixed price:** the final price of the Combo is not adjusted by the
  channel; products and units not consumed by Combo remain subject to the
  selected channel.
- **Total:** corresponds to the sum of the subtotals of the lines minus the sum of the
  Combo discounts applied.
- **Revalidation:** immediately before registration, the system must revalidate
  channel, stock, components, status and price of all Combos.
- **Cart updated:** if the best combination changes, the system recalculates the
  total, preserves the items and requires a new review by the Operator.
- **Invalid Combo:** If you are no longer eligible, your discount will be removed and the
  Operator must review the order.
- **Atomic registration:** snapshots of Combos and links with lines must be
  recorded in the same transaction as the order and stock issues.
- **Combo Snapshot:** must preserve original identifier, name, price
  fixed, economy, components, configurations, quantities, prices prior to
  discount and links between components and order lines.
- **Immutability:** subsequent changes or deletions do not modify the order.
- **Performance:** Combo recalculation must finish within 1 second
  normal conditions, including with competing Combos.

#### Experience

- **Automatic summary:** the cart must display each Combo applied, a
  application, its participating products and the savings generated.
- **Transparent prices:** lines maintain the original values and the discount
  Combo appears separately before the total.
- **No manual control:** there must be no action to remove or select a
  Combo.
- **Update:** changes to the cart must update Combos and total without
  require page reloading.
- **Reusable conflict:** conflicts identified in revalidation must use
  a common order conflict dialog, with title, reason, affected items and
  review action.
- **Alert:** channel or Combo changes that only recalculate values use
  alert handling and the `Review values` action.
- **Blocking error:** product, configuration or stock unavailable uses
  error handling and the `Review items` action.
- **Technical failure:** connection or processing failure must ensure that the
  order was not partially registered and offer `Try again`.
- **Cart preserved:** all conflict dialogs keep the items and
  valid choices.
- **History:** order detail must display name, fixed price, economy and
  products participating in each Combo applied.
- **No Combo:** when no Combo is eligible, the cart continues normally
  no error message.
- **Accessibility:** application, automatic removal and total changes must
  be advertised without relying solely on color.

---

### PRQ-15 — Order Cancellation

**Outcome:** A Manager can cancel any registered order as a one-way lifecycle transition, choose
whether each sold order line returns its stock consumption or records it as a loss, and preserve
the original commercial and operational history.

**Actors:** Manager

**Consumes:** registered order and immutable stock-consumption facts from PRQ-08 and PRQ-09;
establishment access and Manager authorization from Identity; current stock facts from MRP;
the invoice view from PRQ-18 and pending-obligation access from Tax PRQ-08.

**Provides:** canceled order facts, per-line stock disposition facts, and restored stock facts
consumed by PRQ-10 and future operational history; the canceled-order fact consumed by Tax
PRQ-07.

#### Capabilities

- **Eligibility:** only orders with status `Registered` can be canceled.
- **Authorization:** only Managers can initiate cancellation; Operators can view canceled
  status and details but cannot cancel.
- **No time limit:** a Manager may cancel any registered order regardless of age.
- **Mandatory confirmation:** cancellation requires explicit confirmation.
- **Reason:** cancellation reason is optional; when supplied, it is preserved.
- **Stock disposition:** before confirming cancellation, the Manager chooses for each sold order
  line whether its stock consumption is returned to stock or recorded as a loss. Each line
  defaults to `Return to stock`, preserving the current behavior unless the Manager changes
  it to `Record as loss`.
- **Line scope:** a line's disposition applies to all stock consumption attributed to that sale
  line, including its product, brand and accompaniments when applicable.
- **Atomic outcomes:** cancellation changes order status and metadata, restores the eligible
  stock targets selected for return, and records the loss outcomes selected by the Manager in one
  atomic transaction.
- **Loss record:** a loss outcome keeps the associated quantity out of stock and records its
  snapshotted product or brand identity, quantity, order, responsible Manager and occurrence
  time as a cancellation fact.
- **Deleted stock target:** when a line is selected for return but its original product no longer
  exists, or its original brand no longer exists for brand-controlled consumption, that
  consumption is not restored; the skipped quantity and snapshotted target identity are recorded
  as cancellation facts and do not prevent the order from being canceled.
- **Failure:** if cancellation, a selected stock restoration, or a loss record cannot complete,
  the order remains `Registered`, no partial stock outcome or skipped-restoration record is kept,
  and retry is allowed.
- **One-way transition:** `Registered` -> `Canceled` only. Canceled orders cannot be edited,
  reactivated, canceled again or deleted.
- **History preservation:** cancellation does not change original products, configurations,
  quantities, channel, payment method, Combo facts, prices, totals or original consumption
  snapshots.
- **No refunds:** cancellation does not refund or reverse payments in the MVP because payment
  is not part of PDV.
- **Invoice cancellation:** cancelling an order that has an invoice in any status hands the
  canceled-order fact to Tax PRQ-07 after this requirement's atomic transaction completes. Tax cancels the document
  within the legal window; its outcome never changes the cancellation's atomic outcome, and its
  failure never reverts it.
- **Multi-tenancy:** cancellation is limited to orders in the current establishment.

#### Experience

- **Detail action:** registered order details show `Cancel order` only to Managers.
- **Confirmation:** dialog shows order number, date/time, item count, total, optional reason,
  and a `Return to stock` / `Record as loss` choice for every sold order line. It
  warns that the order remains in history with status `Canceled` while products, channel and
  values remain preserved. When the order has an NFC-e, it also states whether Tax will cancel
  it or, after the window, keep it authorized for the accountant to handle the return.
- **Success:** details show `Canceled`, cancellation timestamp, canceling Manager, optional
  reason and each line's returned or loss outcome. Skipped restorations remain auditable
  cancellation facts but are not displayed in order details.
- **Failure:** display a retryable error, keep the order `Registered`, and explain that no
  partial stock outcome occurred.
- **History:** order list displays status and supports `Registered` and `Canceled` filters;
  canceled details remain readable using preserved snapshots.
- **Accessibility:** confirmation focus, labels, reason field, status, errors and cancellation
  updates and per-line stock choices are keyboard and assistive-technology accessible.

---

### PRQ-16 — Order Printing

**Outcome:** A user can print the order's DANFE when its invoice exists, or otherwise a
non-fiscal copy of saved order details, for physical operations.

**Actors:** Manager, Operator

**Consumes:** immutable order snapshots from PRQ-09, order access from PRQ-10 and the invoice
view from PRQ-18.

**Provides:** a print-ready representation of saved order details or of the order's DANFE.

#### Capabilities

- **Availability:** a print action is available from the successful order-registration view
  and saved order-detail pages.
- **Snapshot:** printed order data comes from the saved order snapshot and does not change
  when current products, prices, Combos or channels are edited.
- **Local printing:** the action opens the browser or operating-system print dialog so the
  user can select a locally configured printer, including a thermal printer.
- **No external provider:** printing does not require an external storage or printing
  provider.
- **Non-fiscal:** the printed order copy is operational documentation and does not issue a
  fiscal receipt or tax document.
- **DANFE:** when the order's NFC-e is `Authorized` or `In contingency` under Tax PRQ-06, the same
  single print action prints the DANFE of that document instead of the non-fiscal copy; a
  contingency DANFE carries the contingency notice.
- **Automatic DANFE:** the DANFE prints automatically once the NFC-e is `Authorized` or
  `In contingency`, unless the Operator turned off `Print receipt` for that sale; a contingency DANFE
  always prints, as Tax PRQ-06 requires.
- **Canceled invoice:** after Tax PRQ-07 cancels the NFC-e, the print action returns to the
  non-fiscal copy.

#### Experience

- The successful order-registration view and order-detail pages offer `Print order`, labeled
  `Print DANFE` while the DANFE applies.
- The print representation includes the saved order identity, payment method or
  `Not informed`, items, quantities, prices and totals, along with the channel and lifecycle
  status when present.
- The browser or operating-system print dialog lets the user choose the locally configured
  printer and print settings.
- **Accessibility:** the print action has an accessible name, visible keyboard focus and
  supports keyboard activation.

---

### PRQ-17 — Sale Type and Buyer Identification

**Outcome:** While invoicing is active, every order records whether it was a counter sale or a
remote order and carries the buyer identification Tax requires, collected in the cart without
creating a customer record.

**Actors:** Operator, Manager

**Consumes:** the invoicing state from Tax PRQ-08; the identification rules, state limit and
delivery rule from Tax PRQ-05; the cart from PRQ-05.

**Provides:** the order's sale type, recorded with the registered order by PRQ-08 and consumed by
PRQ-09 and Tax PRQ-05; the buyer identification, handed by PRQ-08 to Tax PRQ-05 and PRQ-06.

#### Capabilities

- **Availability:** the sale type and the identification controls exist only while invoicing is
  active under Tax PRQ-08; other orders have neither.
- **Sale type:** `Counter sale`, the default for every new cart, or `Remote order`, for orders
  placed by phone, app or message. A remote order is `Delivery` or `Pickup`.
- **Operator's choice:** the Operator chooses the sale type; it is not inferred from the sales
  channel.
- **Buyer identification:** the cart offers an optional CPF or CNPJ field for buyers who ask for
  it; a CPF goes on the NFC-e, and a CNPJ makes the order `No invoice` as a company buyer, as
  defined in Tax PRQ-05. It is required for a remote order and for an order whose total is equal
  to or above the state limit, as defined in Tax PRQ-05. A remote order also requires the buyer's
  address.
- **Validation:** the CPF or CNPJ check digits and the address fields are validated before
  registration; an invalid or missing required value blocks registration with its reason.
- **Not part of the order:** the CPF or CNPJ and the address are handed to Tax with the
  registered-order fact and stored only with the invoice; they are not part of the order
  snapshot, order search or any customer record, and they are never suggested in another cart.
  The sale type is part of the order snapshot.
- **Reset:** a successful registration resets the next cart to `Counter sale` with empty
  identification.

#### Experience

- **Cart:** a labeled `Counter sale` / `Remote order` radio group sits beside the cart summary,
  with `Delivery` / `Pickup` under `Remote order`. A `CPF or CNPJ on invoice` field is always
  visible; it is marked required, with the reason, for a remote order or when the total reaches
  the state limit. A valid CNPJ in it shows that the order will have no NFC-e because a company
  buyer needs an NF-e.
- **Address:** a remote order asks for the address in a dialog with postal code, street, number,
  optional complement, district, city and state, with errors beside each field; the cart shows
  the saved address as a summary the Operator can edit.
- **No invoice ahead of time:** when Tax PRQ-05 marks the order `No invoice`, for a delivery in a
  state that does not accept NFC-e for delivery or an address outside the state, the cart states
  it before registration.
- **Confirmation:** the summary states the sale type, the masked buyer identification when
  present, and whether an NFC-e will be issued, and offers `Print receipt`, on by default, which the Operator
  turns off for buyers who decline the printed receipt.
- **Responsiveness:** the controls stay usable on desktop, tablet and mobile.
- **Accessibility:** each group and field has a label, required fields are announced with their
  reason, and errors are associated with their field.

---

### PRQ-18 — Invoice Status in Sales

**Outcome:** Operators and Managers see each order's invoice situation where they work with
orders, and Managers reach the Tax action that fixes it.

**Actors:** Operator, Manager

**Consumes:** eligibility from Tax PRQ-05; invoice status and document facts from Tax PRQ-06;
cancellation facts from Tax PRQ-07; the invoicing-active fact and pending-obligation access from
Tax PRQ-08.

**Provides:** the invoice views consumed by PRQ-08, PRQ-10, PRQ-15 and PRQ-16.

#### Capabilities

- **Read only:** PDV shows Tax facts and never decides, issues, retries or cancels a document
  itself; Manager actions on an invoice are Tax capabilities offered from the order.
- **Scope:** an order registered while invoicing was inactive shows no invoice information.
- **Authorization:** Managers see the Tax actions their profile allows; Operators see the status
  and that a Manager must act.
- **Multi-tenancy:** only invoices of the current establishment's orders are shown.

#### Experience

- **Order registered:** the success view shows the invoice status as it changes, without
  reloading, and never states that a document is authorized before it is.
- **Orders list:** each order with an invoice shows its status label: `Pending`,
  `In contingency`, `Authorized`, `Rejected`, `Canceled`, `Cancellation rejected` or
  `No invoice`.
- **Invoice card:** order details show the NFC-e number and status, `Print DANFE` to anyone who
  can view the order and, for Managers only, the XML download; per state:
  - `Rejected` on a registered order: the SEFAZ reason in plain language and, for Managers,
    `Issue again` while retries are allowed;
  - `Rejected` on a canceled order: the SEFAZ reason and that the invoice was discarded with the
    cancellation, with no action;
  - `Pending` and `In contingency`: that no action is needed;
  - `No invoice`: the reason, `The state does not allow NFC-e for delivery`,
    `Address outside the state` or `Company buyer needs an NF-e`, and that the sale must be
    documented another way;
  - `Authorized` after the cancellation window of a canceled order: the notice
    `Cancellation window closed — the return must be handled with the accountant`;
  - `Cancellation rejected`: the reason and, for Managers while the window is open, `Try again`.
- **Responsiveness:** the status labels and invoice card work on desktop, tablet and mobile.
- **Accessibility:** status changes are announced, and statuses are not conveyed by color alone.

---

## 6. Product Dependency Graph

An edge `A --> B` means B consumes a product capability or authoritative fact provided by A.
PRQ-12 is a cross-cutting quality requirement that applies to every PDV area, so it neither
provides nor consumes a capability and has no node.

```mermaid
flowchart LR
    Identity["Identity module"]
    MRP["MRP module"]
    Analytics["Analytics module"]
    Tax["Tax module"]
    R01["PRQ-01 Sales channels"]
    R02["PRQ-02 Sale catalog"]
    R03["PRQ-03 Portion configuration"]
    R04["PRQ-04 Resale configuration"]
    R05["PRQ-05 Cart"]
    R06["PRQ-06 Channel pricing"]
    R07["PRQ-07 Revalidation"]
    R08["PRQ-08 Registration"]
    R09["PRQ-09 Snapshot"]
    R10["PRQ-10 History"]
    R11["PRQ-11 Access and isolation"]
    R13["PRQ-13 Combo management"]
    R14["PRQ-14 Combo application"]
    R15["PRQ-15 Order cancellation"]
    R16["PRQ-16 Order printing"]
    R17["PRQ-17 Sale type"]
    R18["PRQ-18 Invoice status in sales"]

    Identity --> R01
    Identity --> R10
    Identity --> R11
    Identity --> R13
    Identity --> R15
    MRP --> R02
    MRP --> R03
    MRP --> R04
    MRP --> R07
    MRP --> R09
    MRP --> R13
    MRP --> R15
    R01 --> R05
    R01 --> R06
    R01 --> R07
    R01 --> R09
    R01 --> R10
    R02 --> R03
    R02 --> R04
    R02 --> R05
    R03 --> R05
    R03 --> R13
    R04 --> R05
    R04 --> R13
    R05 --> R06
    R05 --> R07
    R05 --> R08
    R05 --> R14
    R06 --> R07
    R06 --> R08
    R06 --> R09
    R06 --> R14
    R07 --> R08
    R08 --> R09
    R09 --> R10
    R09 --> Analytics
    R13 --> R07
    R13 --> R14
    R14 --> R07
    R14 --> R08
    R14 --> R09
    R08 --> R15
    R09 --> R15
    R11 --> R01
    R11 --> R10
    R11 --> R13
    R11 --> R15
    R15 --> R10
    R15 --> Analytics
    R09 --> R16
    R10 --> R16
    Tax --> R02
    Tax --> R08
    Tax --> R17
    Tax --> R18
    Tax --> R10
    Tax --> R15
    Tax --> R07
    R05 --> R17
    R17 --> R08
    R17 --> R09
    R17 --> Tax
    R08 --> Tax
    R09 --> Tax
    R15 --> Tax
    R18 --> R08
    R18 --> R10
    R18 --> R15
    R18 --> R16
```

## 7. User Journeys

### Journey A — Manager creates a sales channel

1. The Manager accesses `Sales channels`.
2. The system displays the ice cream shop channels.
3. The Manager selects `New channel`.
4. The Manager enters the name, percentage and status.
5. The system validates:
   - Success: creates the channel and updates the listing.
   - Fail: keeps the data and reports the invalid field.
6. The journey ends.

### Journey B — Manager edits, inactivates or deletes a channel

1. The Manager opens the actions of a channel.
2. To edit, change the data and confirm.
3. To inactivate, change the status and confirm.
4. To delete, review the warning and confirm the destructive action.
5. The system preserves snapshots of previous orders.
6. The system validates:
   - Success: Updates or removes the channel from future operations.
   - Failure: maintains the previous state and reports the error.
7. The journey ends.

### Journey C — Manager creates a Combo

1. The Manager accesses `Discounts`.
2. The system displays the search, the `Type` and `Status` filters and the discounts of the
   ice cream shop.
3. The Manager selects `Create discount` and chooses the `Combo` type.
4. The Manager enters a unique name and adds at least two products
   distinct.
5. For each Portion, inform the size, included accompaniments and quantity;
   for each Resale, inform brand when applicable and quantity.
6. The Manager enters the final fixed price and status.
7. The system calculates and displays the savings.
8. The system validates:
   - Success: creates the Combo and updates the listing.
   - Failure: preserves data and reports duplicate name, invalid composition,
     unavailable component or lack of savings.
9. The journey ends.

### Journey D — Manager edits, inactivates or deletes a Combo

1. The Manager opens the actions of a Combo.
2. To edit, change your data and confirm.
3. To deactivate or reactivate, change the status; reactivation revalidates all
   components and the economy.
4. To delete, review the notice about history and open carts and confirm.
5. The system preserves snapshots of registered orders.
6. Open carts are recalculated on the next interaction or checkout attempt
   registration.
7. The system validates:
   - Success: updates or removes the Combo from future operations.
   - Failure: maintains the previous state and reports the error.
8. The journey ends.

### Journey E — Operator starts a new sale

1. The Operator accesses `New sale`.
2. The system presents the grid, search, filters, optional channel selector,
   required payment-method selector with no method selected and the cart is empty.
3. The system uses base prices while no channels are selected.
4. The Operator searches or filters products.
5. By default only sellable products are listed; a name search also shows matching
   out-of-stock or unpriced products, disabled and identified with their reason.
6. Products already present in the cart remain visible with the seal
   `Added` and available for another configuration.
7. The journey continues to Portion or Resale configuration.

### Journey F — Operator adds a Portion

1. The Operator selects an available Portion.
2. The system presents sizes, accompaniments and quantity.
3. Operator configures the item.
4. The system calculates price, consumption and subtotal.
5. Operator selects `Add to Cart`.
6. The system validates:
   - Valid configuration: creates an independent line and marks the card as
     `Added`, including products already present in the cart.
   - Failure: preserves the choices and explains the necessary correction.
7. The journey returns to the assembly.

### Journey G — Operator adds a Resale product

1. The Operator selects an available Resale product.
2. The system displays the product, brand when applicable and quantity.
3. Operator configures the item.
4. The system calculates price, consumption and subtotal.
5. Operator selects `Add to Cart`.
6. The system validates:
   - Valid configuration: creates an independent line and marks the card as
     `Added`, including products already present in the cart.
   - Failure: preserves the data and explains the necessary correction.
7. The journey returns to the assembly.

### Journey H — Operator edits the cart

1. The Operator opens an item from the cart.
2. The system displays the current configuration.
3. The Operator changes size, brand, toppings or quantity.
4. The system recalculates price, consumption and subtotal.
5. The Operator confirms:
   - Success: updates only the edited line; other lines of the same product are unchanged.
   - Failure: preserves the edit and reports the problem.
6. The journey returns to the cart.

### Journey I — System applies Combos automatically

1. The Operator adds, edits or removes products or changes quantities.
2. The system identifies all active Combos with exact matches.
3. The system resolves disputes without reusing units and chooses the combination of
   greater total savings; in a tie, prioritizes the Combos created first.
4. Each Combo can appear once, but different Combos can coexist.
5. The system keeps products on separate lines and displays discounts in the
   order summary.
6. The Operator cannot manually remove eligible Combos.
7. If no Combo generates savings, the order remains without discount.
8. The journey returns to the assembly.

### Journey J — Operator selects or changes the channel

1. Operator opens the channel selector.
2. The system displays active channels and `No channel`.
3. The Operator chooses an option.
4. The system recalculates all paid components.
5. The system updates the channel adjustment, Combo savings and total, while lines keep
   displaying base prices.
6. In case of failure, keep the previous selection and preserve the cart.
7. The journey returns to the assembly.

### Journey K — Operator records an order

1. The Operator selects `Pix`, `Credit card`, `Debit card` or `Cash` as the payment method;
   while none is selected, `Register order` stays disabled and the reason is stated.
2. The Operator selects `Register order`.
3. The system revalidates channel, Combos, settings and stock.
4. The system displays number of items, channel or `No channel`, payment method, Combos
   applied, economy and total.
5. Operator confirms `Register order`.
6. The system executes in one transaction:
   - creation of the order;
   - generation of the sequential number;
   - recording of snapshots, including the payment method;
   - recording of discounts and Combo links;
   - write-off of all stocks.
7. The system displays `Order #<number> registered successfully`.
8. The Operator can select `Print order` to print a non-fiscal copy through the local
   browser or operating-system print dialog. In a `Scoops Fiscal` establishment with invoicing
   active, the Operator first chooses the sale type of PRQ-17, and the invoice continues as Tax
   Journeys E and F.
9. The system cleans the cart, including the channel and payment method.
10. The journey ends.

### Journey L — Channel changes during assembly

1. The Operator tries to register an order with the selected channel.
2. The system identifies that the channel has been changed.
3. The system recalculates the cart with the current percentage.
4. The system notifies you of the change.
5. Operator reviews and confirms again.
6. If the channel has been inactivated or deleted, the system removes the selection and allows
   continue without a channel or choose another one.
7. The journey returns to confirmation.

### Journey M — Stock is insufficient

1. The Operator attempts to register an order.
2. The system consolidates and revalidates all consumption.
3. A product or brand does not have sufficient balance.
4. The system blocks the entire order.
5. No order or stock write-off is persisted.
6. The cart is preserved and insufficient items are highlighted.
7. The Operator edits or removes the items and tries again.

### Journey N — Connection or processing failure

1. The Operator attempts to register an order.
2. The connection or transaction fails.
3. The system confirms that no partial write-offs were maintained.
4. The cart remains on the screen.
5. The system offers `Try again`.
6. The journey returns to confirmation.

### Journey O — Combo changes during assembly

1. The Operator attempts to register an order with Combo applied.
2. The system identifies changes, inactivation, exclusion or loss of eligibility
   of the Combo.
3. The system recalculates the best combination and the total.
4. The system opens the reusable order conflict dialog and informs the
   discounts changed or removed.
5. The products remain in the cart.
6. The Operator selects `Review values` or `Review items`, depending on the type of
   conflict.
7. After review, the Operator confirms again.

### Journey P — User queries orders

1. The user accesses `Orders`.
2. The system displays the ice cream shop's most recent orders.
3. The user searches by order number or snapshotted product name and filters by period,
   channel, including `No channel`, payment method, including `Not informed`, and status.
4. The system restarts and updates the listing.
5. The user opens an order.
6. The system presents complete snapshots of the sale, including Combos,
   economy and participating products.
7. The user can select `Print order` to print the saved non-fiscal order details through
   the local browser or operating-system print dialog.
8. Operators can view cancellation status and details; only Managers see the
   cancellation action for registered orders.
9. No editing, reversal or deletion actions are offered.
10. The journey ends.

### Journey Q — Manager cancels a registered order

1. The Manager opens the details of a `Registered` order.
2. The system displays the cancellation action and preserved order number,
   date, item count and total.
3. The Manager selects `Cancel order`.
4. The system opens a confirmation dialog with an optional reason and a
   `Return to stock` / `Record as loss` choice for each sold order
   line, defaulting each line to `Return to stock`. It explains that the
   order remains in history with status `Canceled`, while products, channel and
   values remain preserved.
5. The Manager may change the stock outcome for any line, then confirms the
   cancellation.
6. The system atomically restores eligible stock targets for lines selected
   for return, records loss outcomes for lines selected as losses, records any
   restoration skipped for a deleted target, and saves canceled status,
   timestamp, Manager and optional reason.
7. Success: details show `Canceled` and cancellation metadata.
8. Failure: order remains `Registered`, no partial stock restoration, loss record or
   skipped-restoration record is maintained, and the Manager can retry.
9. A canceled order cannot be edited, reactivated, canceled again or deleted.
10. When the order has an NFC-e, the journey continues as Tax Journey K or L.

### Journey R — Operator registers a remote order

1. With invoicing active, the Operator assembles a phone or delivery order.
2. In the cart, the Operator changes the sale type to `Remote order` and chooses `Delivery` or
   `Pickup`.
3. The cart marks `CPF or CNPJ on invoice` required and opens the address form.
4. The Operator fills them in, and the system validates:
   - Success: registration is allowed, and the summary shows the masked identification.
   - Failure: errors appear beside each field and registration stays blocked.
5. The Operator registers the order; the next cart starts as `Counter sale` with empty
   identification.
6. Tax issues an identified NFC-e, as in Tax Journey F, and the DANFE prints automatically.
7. The journey ends.

The other invoicing journeys, including the issuer setup, held and rejected invoices, SEFAZ
contingency, cancellation and the monthly XML files, are in the [Tax PRD](tax.md).

---

## 8. Out of Scope

- Payment processing, Pix QR codes, payment providers, card terminals or payment confirmation;
  the payment method is a recorded label only.
- Amount received, change, cash drawer, bleeding, supply and reconciliation.
- Split payment across more than one payment method in the same order.
- Payment methods other than `Pix`, `Credit card`, `Debit card` and `Cash`, and any
  Manager configuration of payment methods.
- Surcharges or discounts by payment method.
- Payment-method indicators in Analytics; the method is available in the order snapshot for a
  future Analytics decision.
- Payment refunds or payment reversals for canceled orders.
- Editing or deleting registered orders.
- Reactivation of canceled orders.
- Identification, registration or customer history.
- Loyalty, cashback, coupons or customer credit.
- Types of discounts other than Combo.
- `Pay X, get Y` mechanics.
- Combo consisting of just one product or less than two different products.
- More than one application of the same Combo in the order.
- Validity, start date, end date or discount scheduling.
- Manual selection, application or removal of Combo by the Operator.
- Free observations per item or order.
- Issuing, retrying or cancelling tax documents, the issuer setup, tax profiles and product tax
  data; the [Tax module](tax.md) owns them, and its out-of-scope list covers invoicing limits.
- A customer registry: the buyer identification collected for invoices is stored only with the
  invoice and never reused.
- Integration with iFood, Rappi, WhatsApp, machines or other systems.
- Automatic import of external orders.
- Offline operation and later synchronization; the offline contingency of Tax PRQ-06 covers
  only SEFAZ being unavailable, not Scoops.
- Specific price or percentage per `product + channel`.
- More than one channel or modifier in the same order.
- Separate manual channel changer.
- Reports and indicators outside the Analytics Dashboard, and every export format other than
  the XML downloads of the Tax module.
- Persistent order drafts.
- Stock reservation when adding to cart.
- Configuration of products, sizes, brands, accompaniments or stock within
  of the Sales module.
- Tables, controls, kitchen, bill division and delivery.
- Advanced multi-store management for chains and franchises.
- Physical inventory, batches and validity.
- Loss or waste recording outside order cancellation; PRQ-15 records losses only as a
  per-line cancellation outcome.

### Discarded during definition

- **Name `POS`:** replaced by `New sale`.
- **Navigation group `Sales`:** discarded; `New sale`, `Orders`, `Sales channels` and
  `Discounts` are independent entries. Non-interactive section labels are allowed and are not
  a navigation group.
- **Generic price modifier:** replaced by `Sales channel`.
- **Default channel:** discarded; no channels are selected automatically.
- **Mandatory channel:** discarded; channelless orders use base prices.
- **Price per product and channel:** postponed; MVP uses a global percentage.
- **Always display unavailable products:** replaced by hiding them by default and revealing
  them in a name search, disabled and identified with their reason.
- **Remove and re-add to edit:** replaced by direct edit.
- **Block deletion of used channel:** replaced by snapshot in the order.
- **Combo as catalog product:** discarded; the products remain in
  separate lines and the Combo is recorded as an order discount.
- **Combo with a single product:** discarded; Combo requires at least two
  distinct products and `Pay X, get Y` remains a separate mechanic.
- **Multiple applications of the same Combo:** discarded; each Combo can be
  applied no more than once per order.
- **Manual choice between competing Combos:** replaced by the application
  automatic combination with greater total savings.
- **Manual removal of eligible Combo:** discarded to ensure consistency of
  offer during the service.
- **Manufacturable as a sales category:** a Manufacturable only appears when it also
  is Portion or Resale.
- **Separate price table:** base prices remain in the MRP module.
- **Negative stock:** discarded; no sale can produce a negative balance.
- **Partial write-off:** discarded; any insufficiency blocks the entire sale.
- **Persistent draft:** discarded; the cart exists only during the
  current assembly.
- **No payment information:** replaced by a required payment method recorded on every new
  order, without payment processing.
- **Integrated payment or Pix QR code:** discarded; it would require providers, confirmation
  webhooks and pending, failed or refunded states outside Scoops' scope.
- **Pre-selected payment method:** discarded because Operators who forget to change it would
  record wrong methods.
- **Optional payment method:** discarded so that every new order has reliable payment data.
- **Only the three card and Pix methods:** replaced by also offering `Cash`, so that cash sales
  are not recorded under a wrong method.
- **Manager-configurable payment methods:** postponed; the MVP uses one fixed list.
- **Choosing the method only in the confirmation dialog:** discarded; the selector stays in the
  cart beside the channel, and the dialog only displays the choice.
- **Inferring a method for earlier orders:** discarded because it would rewrite history with
  data that was never recorded; those orders show `Not informed`.
- **Previous rule:** fiscal receipts and NFC-e, SAT, NF-e or other tax integrations were out of
  scope. Replaced by invoicing for establishments on `Scoops Fiscal`, owned by the Tax module.
- **Invoicing requirements inside PDV:** the earlier fiscal setup, issuance, cancellation and
  entitlement requirements moved to the Tax module, so PDV keeps only the sale type and the
  invoice views; their discarded alternatives are recorded in the Tax PRD.
- **Company buyer form with NF-e in the cart:** discarded with NF-e; a CNPJ typed in the
  identification field makes the order `No invoice` under Tax PRQ-05.
- **Previous rule — DANFE printed only on request:** replaced by automatic printing with
  `Print receipt` on by default, because the law requires the printed receipt unless the buyer declines it.
- **Offer both the DANFE and the non-fiscal copy:** discarded because the Operator could hand
  over the wrong document.

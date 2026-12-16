# Design

## Context

See proposal.md — Why. The report is a `sap.f.FlexibleColumnLayout` driven by `sap.f.routing.Router`: `RouteMaster` (`""`) fills the begin column, `RouteDetail` (`log/{logId}`) adds the mid column. Everything the detail shows is loaded by `_onRouteMatched` → `_load(logId)`, which rebinds the view element to `/IntegrationLogs(<id>)` and creates a list binding of its own for the log's `payloads`. Pressing a row calls `navTo("RouteDetail", { logId })`; the close button only called `setLayout("OneColumn")`.

A UI5 router matches a pattern when the hash *changes*. With the hash left on `log/<id>` by a layout-only close, `navTo` to the same log sets the same hash, nothing is matched and `_load` never runs again — the mid column is simply shown again with the data it was built from.

## Goals / Non-Goals

**Goals:**

- Keep the hash in step with what the layout shows, so every way back into a log — the same row, a direct link, the browser's back and forward — goes through the route and reloads.

**Non-Goals:**

- Live updates of an open detail. A log being written to while it is on screen still has to be reopened (or the app refreshed) to show its new records; nothing polls.
- Refreshing the log *list* on close. It has its own "Atualizar" action, which already re-resolves the payload filters.

## Decisions

**Closing navigates to `RouteMaster` instead of reloading the data by hand.**
The alternative was to leave the close as it is and reload from the press handler — compare the pressed log id with the one on screen and call `_load` directly when they match. That hides a second data-loading path behind the one the route already owns, and leaves the URL naming a log that is no longer open: the browser's back button, a copied address and a reload would all disagree with the screen. Navigating back costs one line, puts the hash back to `""`, and the next press changes the hash again, which is what makes the route match.

**The navigation pushes a history entry rather than replacing one.**
Opening a log pushes one, so closing pushing another keeps back and forward symmetric: back after a close returns to the log that was open. Replacing would silently drop that entry and make the back button jump over the log the viewer just looked at.

**The layout is declared on the routes, not set by the handler that navigates.**
Opening a log used to be two steps — `setLayout("TwoColumnsMidExpanded")` in the press handler, then `navTo` — which meant that the one way into a log that goes through no handler, a link opened straight on `log/<id>`, reached a mid column the layout never expanded: the app came up showing only the list, against what `report/log-list` already requires of a direct link. `sap.f.routing.Router` takes a `layout` per route and applies it whenever the route's targets are placed (`sap.f.routing.Target.beforePlacingViewIntoContainer`, which the core target calls on every display, not only the first), so declaring `OneColumn` on `RouteMaster` and `TwoColumnsMidExpanded` on `RouteDetail` covers the press, the direct link, the close and the browser's back and forward with one source of truth. Both manual `setLayout` calls go away with it; the close button is left navigating, which is the whole of what it does.

**The data is fresh because each open builds new bindings.**
`_load` calls `bindElement` and creates a fresh `bindList` for the payload records; an OData V4 binding owns its cache, so both request from the server on every route match. Nothing has to be invalidated or refreshed explicitly — the bug was only ever that `_load` was not being called.

## Risks / Trade-offs

- **Back after a close returns to the log** → intended, and it goes through `RouteDetail` again, so it reloads like any other open.
- **The list behind the detail is not refreshed on close** → out of scope above; a log appended to while the detail was open is a record change, not a list change, and the list's own "Atualizar" covers the rest.

## Migration Plan

Not applicable: one controller method of the report app, with no data model, service, text or deployment change, and nothing to roll back beyond the commit.

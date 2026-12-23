---
version: 1
slug: "src-components-homescreen-tsx"
primary_target: "src/components/HomeScreen.tsx"
related_targets: ["src/components/portal.css","src/components/CampaignScene.tsx","src/components/TesseraLogo.tsx","src/main.tsx"]
---

# Campaign dashboard

Scope: Signed-in campaign dashboard. Visitor mode: Operate.

Audience and task: Primarily the GM organizing campaigns, with players switching between campaigns where they participate. Find, filter, create, join, import, manage, or enter a campaign.

Information and states: Use actual campaign names, theme art, role, member count, recap, session timing, invite code, and live status already exposed by the app. Preserve loading, error, empty, filtered-empty, modal, and action feedback states.

Constraints: Keep all current callbacks, permissions, filters, and management flows. Do not add a pricing panel, invented profile/settings routes, sample campaigns, or unsupported summaries. Navigation shares the project's Tessera treatment.

## Direction contract

THESIS: The dashboard is a set of campaign worlds at different distances, not an admin grid wearing fantasy decoration.

OWN-WORLD: Preserve Tessera's existing graphite and charcoal ground, parchment-white text, antique-gold accents, and typography. Campaign art provides depth without tinting the interface green; controls remain crisp and task-first. The left navigation rail and every other Tessera masthead share the same colors, typography, borders, focus, and button states.

STORY: The GM sees where they are, what campaigns need attention, and the next useful action. Actual role and session data are readable at a glance; filtering and search narrow the collection; campaign selection opens its detail view.

FIRST VIEWPORT: A consistent left rail anchors the dashboard; the main canvas begins with the personalized heading and existing create/join/import actions, then role filters and search, followed by a row of wide campaign covers using each campaign's actual theme art and metadata. No rail item invents a route.

FORM: Operate adaptation of the user-selected multiplane layout model `cinema-cinematography-editing-multiplane-cel-dawn`, retaining Tessera's palette and type; seed reference `seed:a2d48a132b0ee8b4`.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

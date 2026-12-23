---
version: 1
slug: "src-components-campaigndetailscreen-tsx"
primary_target: "src/components/CampaignDetailScreen.tsx"
related_targets: ["src/components/campaign-pages.css","src/components/TesseraLogo.tsx","src/main.tsx"]
---

# Campaign details

Scope: Campaign detail screen, with the existing path to campaign documents/history. Visitor mode: Operate.

Audience and task: A campaign member confirming the correct table, understanding its current state, then entering the board, copying the invite, or opening its archive.

Information and states: Keep the real campaign title, theme, role, privacy, member count, invite code, recap, last-session data, live status, participant list, and archive actions. Preserve loading and unavailable-data feedback.

Constraints: Keep existing routes, callbacks, campaign-specific permissions, and source copy. Use only campaign data and repository artwork; never invent synopsis, date, players, or plans. Its masthead follows the same project-wide Tessera treatment.

## Direction contract

THESIS: Campaign details are the threshold between a painted campaign world and the working table, not a decorative cover.

OWN-WORLD: Preserve Tessera's existing graphite and charcoal surfaces, parchment-white text, antique-gold accents, and typography. Use campaign watercolor art and shallow depth layers without a green interface tint. The shared masthead keeps the same treatment as landing and dashboard; information and controls stay distinct from scenery.

STORY: Confirm the campaign and the member's role, surface live/idle state and real session context, then make board entry or documents/history the clear next action. The campaign's actual recap and participants provide context below.

FIRST VIEWPORT: Shared masthead above one broad campaign panorama; title, theme, privacy, role, and participant count sit over its darkened lower-left edge. Keep “Iniciar Board” primary and “Documentos / História” secondary. Follow with the existing recap/session and member sections, then archive action.

FORM: Operate adaptation of the user-selected multiplane layout model `cinema-cinematography-editing-multiplane-cel-dawn`, retaining Tessera's palette and type; seed reference `seed:a2d48a132b0ee8b4`.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

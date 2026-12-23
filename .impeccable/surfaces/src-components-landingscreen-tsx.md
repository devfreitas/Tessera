---
version: 1
slug: "src-components-landingscreen-tsx"
primary_target: "src/components/LandingScreen.tsx"
related_targets: ["src/components/landing.css","src/components/landing-refinement.css","src/components/LandingMotion.tsx","src/components/BoardPreview.tsx","src/components/DemoShow.tsx","src/main.tsx"]
---

# Landing page

Scope: Full landing page, from the hero through the final CTA and footer. Visitor mode: Persuade.

Audience and task: A GM deciding whether Tessera can help organize and run their campaign. Make the real product and its first action clear quickly.

Proof and content: Use existing campaign art, the real board preview/demo, actual features, current copy, and existing routes/actions. Preserve authenticated and unauthenticated CTAs.

Constraints: Keep the name and shared navigation treatment. Treat `Proposta.png` as layout reference, not permission to add its sample campaigns, users, plans, or claims. Preserve the existing theme picker, demonstration, FAQ, and footer behavior.

## Direction contract

THESIS: A campaign world unfolds in painted depth; refuse the static fantasy poster and the generic hero-over-card-grid.

OWN-WORLD: Keep Tessera's incumbent graphite and charcoal surfaces, parchment-white text, antique-gold accents, and existing typography. Use repository watercolor art and layered depth for the composition, but do not tint the interface green or replace its visual identity. Navigation uses the same Tessera masthead colors, type, borders, and states as every project surface.

STORY: A first-time GM recognizes the online RPG table, sees it working, and creates an account; an authenticated visitor opens their campaigns. The lower page proves real features, shows the playable demo, and answers questions. Claims and examples stay grounded in the product.

FIRST VIEWPORT: Keep the selected sketch's panoramic painted scene, top masthead, left-aligned promise, and visible primary action. Add a restrained inset of the real board preview at the lower right as product proof, not a second column. The scene and inset move at different rates on scroll; reduced-motion users get the still composition.

FORM: User-selected multiplane composition `cinema-cinematography-editing-multiplane-cel-dawn`, adapted to Tessera's existing colors and type; seed reference `seed:a2d48a132b0ee8b4`.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

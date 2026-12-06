# PROJECT: TG PROTECTION — PREMIUM APPLE-INSPIRED WEBSITE REDESIGN

You are acting as a world-class creative director, Apple-level product designer, senior frontend engineer and motion designer.

Your task is to completely redesign the existing Ind Protection landing page.

I do NOT want a basic SaaS template.

I want an exceptional, premium, cinematic, interactive product-launch website inspired by the quality of Apple's product launch pages, Linear, Stripe and award-winning Awwwards websites.

The final result must feel like an actual premium technology product.

IMPORTANT: Do not simply explain what you would do. Research, install the required dependencies, implement the website, run it and visually inspect the result.

---

# PHASE 1 — UNDERSTAND THE EXISTING PROJECT

Before changing anything:

1. Inspect the entire existing codebase.
2. Identify the framework, React version, build system and styling system.
3. Inspect package.json and existing dependencies.
4. Understand the existing routes, components and application structure.
5. Understand the actual Ind Protection product and its current functionality.
6. Identify the Telegram integration and existing CTA destinations.
7. Preserve all existing working functionality.

Do not unnecessarily rewrite the backend or change existing business logic.

This is primarily a frontend design and experience redesign.

Existing brand:
- Product: TG Protection (was Ind Protection)
- Category: Telegram sports/news channel protection.
- Primary concept: Clean channels. Quiet risk.
- Product purpose: Protect Telegram sports and news channels by cleaning risky betting funnels, promotional content and problematic messages while retaining legitimate channel content.
- Existing colors: Off-white, white, black and subtle emerald green.
- Existing pricing:
  - 1 Channel: ₹499 / 30 days
  - 3 Channels: ₹999 / 30 days
  - 5 Channels: ₹1,499 / 30 days

Preserve actual pricing and product claims. Do not invent testimonials, user counts, performance statistics or integrations.

---

# PHASE 2 — RESEARCH WORLD-CLASS DESIGN REFERENCES

Actually visit and study these websites.

Do not just mention them in your planning. Inspect their visual design and interactions.

LANDING PAGE INSPIRATION:

1. https://www.apple.com/
2. https://www.awwwards.com/
3. https://land-book.com/
4. https://www.lapa.ninja/
5. https://godly.website/
6. https://www.onepagelove.com/
7. https://www.landingfolio.com/
8. https://www.saaspo.com/

PRODUCT UI AND COMPONENT REFERENCES:

1. https://21st.dev/
2. https://magicui.design/
3. https://ui.aceternity.com/
4. https://ui.shadcn.com/
5. https://www.reactbits.dev/
6. https://motion.dev/
7. https://gsap.com/
8. https://lenis.dev/

Study:
- Apple's product-launch storytelling.
- Apple's typography and spacing.
- Apple's pinned product demonstrations.
- Apple's image transitions.
- Apple's scroll-driven animations.
- Linear's minimalist product presentation.
- Stripe's premium gradients and product illustrations.
- Awwwards sites for creative interactions.
- Magic UI and Aceternity for suitable components.

Do not copy any website exactly.

Extract design principles and adapt them to TG Protection's brand and actual product.

If a website cannot be accessed, do not pretend you inspected it.

---

# PHASE 3 — INSTALL AND CONFIGURE DESIGN LIBRARIES

Inspect the current stack before installing anything.

Choose compatible versions and avoid dependency conflicts.

Preferred implementation:

PRIMARY ANIMATION:
- motion (Motion for React)
- Use useScroll, useTransform, useSpring, useInView and motion components where appropriate.

ADVANCED SCROLL ANIMATION:
- gsap
- ScrollTrigger
- Use for sophisticated pinned sections, coordinated timelines and scroll-controlled transitions when Motion alone is insufficient.

SMOOTH SCROLL:
- lenis
- Optional. Use only if it improves the experience.
- Preserve native scrolling, keyboard navigation and accessibility.

UI FOUNDATION:
- shadcn/ui
- Tailwind CSS, if already appropriate for the project.
- lucide-react for icons.

ADDITIONAL COMPONENTS:
- Explore 21st.dev.
- Explore Magic UI.
- Explore Aceternity UI.
- Explore React Bits.

Install and implement only components that genuinely improve this particular website.

Do not install every library simply because it is listed here.

Avoid duplicating animation libraries or introducing unnecessary dependencies.

After installation, verify the application builds successfully.

---

# PHASE 4 — CREATE THE VISUAL ASSET LIBRARY

This is extremely important.

The current website is too text-heavy and lacks strong product imagery.

I want actual visual assets throughout the website.

Create an organized asset directory:

public/
  images/
    hero/
    product/
    features/
    backgrounds/
    illustrations/
    icons/

VISUAL ASSET REQUIREMENTS:

1. Create realistic Telegram interface mockups.
2. Show actual-looking Telegram channel posts.
3. Create a before-and-after message cleaning demonstration.
4. Show a risky promotional message transforming into a clean message.
5. Create attractive product interface screenshots.
6. Use realistic Telegram message bubbles, channel headers, avatars and timestamps.
7. Create elegant device or browser mockups.
8. Add subtle background textures and visual elements.
9. Use real product screenshots if available in the repository.

IMAGE SOURCING:

- Inspect existing project assets first.
- Use product screenshots wherever possible.
- Explore Unsplash, Pexels and other appropriately licensed image sources only where relevant.
- Explore Apple's website for visual inspiration, not for unauthorized reuse of its copyrighted assets.
- Do not hotlink random images.
- Save required assets locally.
- Do not use generic stock photographs just to fill empty space.

If actual product screenshots are unavailable, construct realistic, high-fidelity Telegram interface mockups using HTML/CSS and React.

Do not pretend a mockup is a real customer screenshot.

Create a coherent visual asset collection rather than randomly combining images.

Use appropriate optimized WebP/AVIF images.

---

# PHASE 5 — COMPLETE LANDING PAGE REDESIGN

The website should feel like a premium product reveal.

Maintain TG Protection's recognizable white/off-white, black and emerald-green identity.

Use sophisticated typography, generous spacing, carefully selected imagery and restrained visual effects.

SECTION 1: CINEMATIC HERO

Create a powerful first impression.

Headline:

Clean channels.
Quiet risk.

Supporting copy:

Armor for Telegram sports and news feeds — strip betting funnels, keep your voice, keep the feed looking legitimate.

Requirements:

- Beautiful oversized typography.
- Premium typography and precise line spacing.
- Elegant entrance animation.
- Soft emerald atmospheric background.
- Large realistic product UI demonstration.
- Floating Telegram interface elements.
- Subtle parallax.
- Two CTAs:
  Get access
  See the product

The hero should immediately communicate what TG Protection does.

Avoid generic gradients and generic SaaS illustrations.

SECTION 2: PRODUCT REVEAL — BEFORE AND AFTER

Headline:

Same channel.
A cleaner feed.

Build an impressive interactive demonstration.

Show two Telegram post states:

BEFORE:
- Risky betting promotional language.
- Betting odds.
- Deposit bonuses.
- Unwanted promotional funnel.

AFTER:
- Clean sports update.
- Original channel voice preserved.
- Relevant match information retained.

Animation:
- The original message appears first.
- Risky text is visually highlighted.
- The message transitions into its cleaned version.
- Use elegant transitions and a clear before/after comparison.

This should be one of the most impressive sections on the page.

SECTION 3: APPLE-STYLE PINNED SCROLL STORYTELLING

Create a scroll-controlled product demonstration.

Use a sticky/pinned product visual while the explanatory text changes.

Three stages:

01 — Connect
Connect your Telegram channel using the existing supported workflow.

02 — Draft
Post normally. TG Protection checks the content.

03 — Protected
Risky lines are cleaned. Legitimate sports/news updates stay.

The Telegram interface should visibly change between these stages.

Use scroll progress to coordinate the transitions.

Make it feel like an Apple product feature presentation.

SECTION 4: PRODUCT FEATURES

Headline:

Built for operators who post every day.

Present features using an attractive bento-grid layout.

Include:

- Auto-clean every draft.
- Your channel's voice.
- Photo-safe.
- Risk-aware posting.
- Private-channel ready.
- Always-on bot.

Each feature should have a relevant visual demonstration, UI detail or small animation.

Avoid six identical text cards.

SECTION 5: VISUAL PRODUCT SHOWCASE

Build a large product showcase section.

Show multiple realistic Telegram message previews.

Use layered UI cards, floating elements and subtle depth.

Demonstrate how the feed remains readable and legitimate after protection.

Make the interface visually convincing.

SECTION 6: HOW IT WORKS

Create an elegant three-step explanation.

Use large step numbers, clear illustrations and subtle scroll reveals.

Do not make this section look like a generic template.

SECTION 7: PRICING

Headline:

Simple pricing.

Keep the existing actual pricing:

1 Channel — ₹499 / 30 days
3 Channels — ₹999 / 30 days
5 Channels — ₹1,499 / 30 days

Use a premium pricing design.

Make the 3 Channel plan visually prominent.

Include existing renewal and Telegram bot CTA behavior.

Do not invent discounts, free trials or additional features.

SECTION 8: FINAL CTA

Headline:

Keep the match updates.
Lose the funnel.

Subheading:

Open the bot, pick a plan, connect your channel. Protection starts when you're approved.

Use an elegant emerald CTA button.

Create a beautiful atmospheric background and subtle animation.

SECTION 9: FOOTER

Minimal, sophisticated footer.

Include existing brand, available navigation, relevant product information and social links.

Do not invent social accounts or legal pages.

---

# PHASE 6 — APPLE-INSPIRED MOTION DESIGN

This is one of the highest priorities.

I want deliberate, sophisticated movement.

Implement:

1. Hero text reveal.
2. Product UI entrance animation.
3. Subtle parallax backgrounds.
4. Scroll-linked product scaling.
5. Sticky product storytelling.
6. Before/after message transition.
7. Image reveal using clip-path.
8. Elegant section entrance transitions.
9. Subtle hover states.
10. Animated CTA interactions.
11. Navigation transition.
12. Scroll progress indicator, if visually appropriate.
13. Smooth transitions between product states.

Use Motion for React as the default.

Use GSAP ScrollTrigger for complex pinned sequences.

Use Lenis only if necessary.

Animation design principles:

- No excessive bouncing.
- No random floating elements everywhere.
- No unnecessary spinning.
- No distracting cursor effects.
- No animations that interfere with reading.
- Use smooth easing and carefully timed transitions.
- Ensure reduced-motion preferences are respected.
- Maintain good mobile performance.

The visitor should feel that the website is responding intelligently to their scrolling.

---

# PHASE 7 — TYPOGRAPHY AND DESIGN SYSTEM

Create a consistent design system.

Typography:
- Explore Inter, Geist and suitable premium sans-serif alternatives.
- Use a deliberate typography scale.
- Large editorial headlines.
- Readable supporting text.
- Consistent font weights.

Colors:
- Off-white / warm white.
- Rich black.
- Emerald green accent.
- Subtle neutral grey.
- Restrained atmospheric color transitions.

Design:
- Precise spacing.
- Beautiful alignment.
- Sophisticated borders.
- Subtle shadows.
- Carefully balanced layouts.
- High-quality visual hierarchy.

Avoid:
- Excessive rounded cards.
- Repetitive grids.
- Generic AI website aesthetics.
- Random gradients.
- Overused glassmorphism.
- Too many different fonts.
- Inconsistent spacing.

---

# PHASE 8 — RESPONSIVE DESIGN

The website must look exceptional on:

- Large desktop.
- Standard laptop.
- Tablet.
- iPhone.
- Android mobile.

Mobile must not simply be a compressed desktop version.

Adapt the animations and product showcase for mobile.

Ensure:
- No horizontal overflow.
- Proper text sizing.
- Comfortable spacing.
- Fast loading.
- Accessible navigation.
- Working buttons.
- Touch-friendly interactions.

---

# PHASE 9 — ACTUAL VISUAL QUALITY ASSURANCE

Do not finish after writing code.

Run the website locally.

Use browser tools or available screenshot tools to inspect the actual rendered result.

Capture screenshots at:

- 1440px desktop.
- 1024px tablet.
- 390px mobile.

Inspect the entire page.

Look for:
- Bad spacing.
- Weak visual hierarchy.
- Misaligned sections.
- Inconsistent typography.
- Empty visual areas.
- Broken animations.
- Incorrect image cropping.
- Mobile overflow.
- Poor contrast.
- Unnecessary loading delays.

Fix these issues.

Compare the final page against the design references and improve it iteratively.

Run the project's available build, lint and type checks.

Do not claim success if any of these checks fail.

---

# FINAL EXPECTATION

I want a website that looks like a premium technology startup hired a professional design studio.

The result should be:
- Visually exceptional.
- Cinematic.
- Elegant.
- Interactive.
- Product-focused.
- Fast.
- Responsive.
- Production-ready.

Prioritize design quality and actual product presentation over adding unnecessary features.

Do not stop at a design plan.

After inspecting the project and preparing the implementation plan, proceed with implementation.

At the end, provide:
1. What you changed.
2. Which dependencies you installed.
3. Which components and animations you implemented.
4. Which visual assets you created or sourced.
5. What remains incomplete.
6. Build and testing results.

The final website must be visibly and substantially better than the original.

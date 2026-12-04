# Catfish Finder - Design Guidelines

## Design Approach

**Selected Framework:** Hybrid Design System Approach
- Primary influence: Linear's clean data presentation + Stripe's trust-focused design
- Secondary: Material Design principles for data-heavy components
- Rationale: Security tools require clarity and trust while maintaining modern appeal

## Core Design Elements

### Typography
- **Primary Font:** Inter (via Google Fonts) - clean, highly legible for data
- **Headings:** Font weights 700-800, sizes from text-4xl (hero) down to text-xl (sections)
- **Body Text:** Font weight 400-500, text-base to text-lg for readability
- **Data/Metrics:** Font weight 600, tabular numbers for alignment
- **Accents:** Font weight 500 for labels and secondary information

### Layout System
**Spacing Primitives:** Tailwind units of 4, 6, 8, 12, 16, 20
- Component padding: p-6 to p-8
- Section spacing: py-16 to py-24
- Card gaps: gap-6 to gap-8
- Container max-width: max-w-7xl for main content

### Component Library

**Navigation:**
- Sticky header with logo, main nav links, "Sign In" and "Get Started" CTA
- Clean horizontal layout with ample spacing (gap-8)

**Hero Section (Landing):**
- Large background image showing security/verification concept (abstract digital security, profile scanning visualization)
- Headline emphasizing protection and verification
- Subheadline explaining the service value
- Primary CTA: "Start Verification" with blurred background
- Trust indicators: "10,000+ profiles verified" or similar

**Dashboard Components:**
- Profile cards with verification scores (0-100 scale)
- Risk indicators using visual badges (High/Medium/Low)
- Data point grids showing: account age, photo verification, activity patterns, connection analysis
- Status pills with rounded-full styling
- Timeline visualization for account activity

**Data Visualization:**
- Progress bars for verification scores
- Icon badges for verified/unverified data points
- Comparison tables (2-column side-by-side profiles)
- Alert cards for high-risk indicators

**Forms:**
- Clean input fields with clear labels
- Platform selection (dropdown or button group)
- Profile URL input with validation feedback
- File upload for screenshots (drag-and-drop zone)

## Page Structures

**Landing Page (6-8 sections):**
1. Hero with background image and primary CTA
2. How It Works (3-column grid with icons)
3. Verification Data Points (4-column feature grid showing what's analyzed)
4. Trust & Safety section (2-column: text + visual)
5. Platform Coverage (logos of supported platforms)
6. Pricing/Plans (3-column comparison)
7. Testimonials (2-column cards with user photos)
8. Final CTA section with secondary actions

**Dashboard:**
- Left sidebar navigation (or top tabs)
- Main content area with scan results grid
- Individual profile detail view with comprehensive data breakdown
- Export/share functionality

## Images

**Hero Image:** Full-width background image showing abstract digital security concept - think glowing network connections, shield imagery, or digital verification interface. Should convey trust, technology, and protection. Image should be slightly darkened for text contrast.

**Supporting Images:**
- How It Works section: Icon illustrations (use icon library)
- Trust section: Screenshot or mockup of verification in action
- Testimonials: User photos (circular avatars)

**Image Placement:**
- Hero: Full-width background with overlay
- Feature sections: Inline with text, balanced 50/50 splits
- Dashboard: Profile screenshots as needed

## Multi-Column Strategy

**Use 3-4 columns for:**
- Verification data points grid
- Platform coverage logos
- Pricing comparison tables

**Use 2 columns for:**
- Feature explanations (text + image)
- Testimonials
- Dashboard summary cards

**Single column for:**
- Hero content (centered)
- Long-form explanations
- Mobile (all sections stack)

## Trust & Security Design Elements

- Verification badges with checkmarks
- Lock icons for security features
- Shield imagery for protection messaging
- Clear status indicators (green for verified, red for suspicious, yellow for unclear)
- Professional color-neutral approach (no bright colors that reduce credibility)

## Interactive Elements

- Hover states on cards: subtle elevation increase (shadow-lg)
- Button states: handled by component library
- Smooth transitions on data reveals (transition-all duration-200)
- Minimal animations - focus on functionality

## Accessibility

- High contrast text on all backgrounds
- Clear focus states on interactive elements
- Consistent form input styling across all pages
- ARIA labels for data visualizations
- Keyboard navigation support for dashboard
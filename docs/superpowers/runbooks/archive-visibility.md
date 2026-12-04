# Archive audiences

In Admin → Archive → Edit memento, **Audience** controls the entry and all photos in its gallery:

- **Everyone**: guests and every membership role, without login.
- **Outer + Inner Circle**: active Outer and Inner members.
- **Inner Circle only**: active Inner members.

The existing visible/hidden switch still takes precedence. Hidden entries are unavailable to every reader. Admins can continue editing them. Existing and newly created entries default to Outer + Inner; nothing becomes public automatically.

## Deployment

Apply `supabase/archive-visibility.sql` before deploying the application changes. The migration is additive and preserves current audiences. It has been applied to the local development database only.

Archive and gallery URLs retain their existing paths. Reader queries filter by audience before returning content. Canvas connections are limited to entries visible to the reader. Stored images are served through `/api/archive-media/[id]`, which checks the current membership, entry visibility and gallery relationship on each request and returns `Cache-Control: private, no-store`. Shop and password pages retain their member gate.

Externally hosted image URLs remain subject to their host's access controls; use uploads to the private mementos bucket for restricted images. Previously issued storage URLs remain valid until they expire. No access control can retract copies a viewer has already downloaded.

## Verification

- Unit tests cover guest, Surrounding, Outer, Inner, hidden and unknown audiences.
- Local integration verification covers archive lists, entry pages, galleries, original images, gallery images, cross-gallery references and changed audiences (82 checks).
- Local admin verification covers the default audience, saving all three choices, preserving omitted fields and hidden status, invalid input, anonymous rejection and form rendering.

Production migration and publication are pending review of the local preview.

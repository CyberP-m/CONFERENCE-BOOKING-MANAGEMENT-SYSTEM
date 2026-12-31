# CONFERENCE-BOOKING-MANAGEMENT-SYSTEM

- index.html: page structure
- css/styles.css: styling
- js/: config, database, helpers, excel, views, settings, booking-modal, main (load order matters)
- js/images.js and assets/images/: pictures
- sql/schema.sql: reference database schema (Supabase / PostgreSQL)

Run with a local server, e.g. `python -m http.server`, then open http://localhost:8000

## Extras (optional; do not deploy over an existing Supabase project without checking)
- sql/: reference schema and access rules, for a NEW project only
- supabase/functions/admin-users/: user invite and deactivate function
- reports/: Streamlit report
- types/: TypeScript types

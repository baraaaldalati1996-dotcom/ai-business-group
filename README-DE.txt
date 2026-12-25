AI BUSINESS GROUP – Supabase Auth

1) Supabase: SQL Editor -> New query -> Inhalt von supabase-schema.sql einfügen -> Run.
2) Vercel: Projekt Settings -> Environment Variables:
   VITE_SUPABASE_URL = Supabase Project URL
   VITE_SUPABASE_ANON_KEY = Supabase Publishable Key
   (Die vorhandenen NEXT_PUBLIC_* Variablen reichen für dieses Vite-Projekt nicht.)
3) Deployment muss als Vite-Projekt gebaut werden: Build Command `npm run build`, Output Directory `dist`.
4) Niemals service_role/secret keys im Browser oder Chat verwenden.
Dies aktiviert E-Mail/Passwort-Auth. Vor echtem Kundenbetrieb Datenschutz, Nutzungsbedingungen,
E-Mail-Templates, Redirect-URLs und rechtliche Anforderungen prüfen.

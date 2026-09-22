/* BU102 — Micropropagation: what this flow is made of.
   The shared engine in ../flow-engine.js reads this; stage text lives in stage-details.js.
   Roles/Zones/Nodes/Connections themselves live in Supabase (process_roles/zones/nodes/
   connections — see supabase/migrations/0002_process_flow.sql), not here any more. */
window.FLOW_CONFIG = {
  bu: 'BU102',
  hasProcessDb: true
};

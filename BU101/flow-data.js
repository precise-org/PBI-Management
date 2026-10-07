/* BU101 — Roles/Zones/Nodes/Connections live in Supabase (process_* tables, bu = 'BU101'),
   same engine and UI as BU102; empty until the team builds the flow on the page. */
window.FLOW_CONFIG = {
  bu: 'BU101',
  hasProcessDb: true,
  // pulp/fibre mill + packaging: box detail uses factory fields, not the lab's bottles/varieties/media
  detailProfile: 'factory'
};

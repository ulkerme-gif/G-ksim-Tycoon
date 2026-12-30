const P = {
  flights: 'M3 17h18M5 13l13-5 2 1-4 4-9 2zM8 11 6 7',
  deals: 'M4 7h16v4a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 7v11',
  lab: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M8 15h8',
  staff: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-7 7-7s7 3 7 7M16 4a4 4 0 0 1 0 7M18 14c2 1 4 3 4 7',
  site: 'M3 21 9 3h6l6 18M12 6v3M12 12v3M12 18v3',
  money: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  goals: 'M5 21V4h13l-3 4 3 4H5',
  projects: 'M4 20V5h16v15M8 20V9h8v11M10 13h4M3 20h18',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6 6 18',
  flow: 'M4 12h13M13 7l5 5-5 5',
  gate: 'M4 21V5l8-2 8 2v16M9 21v-8h6v8',
  comfort: 'M5 12V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v5M3 12h4v4h10v-4h4v6H3zM6 18v2M18 18v2',
  retail: 'M4 8h16l-1 13H5zM8 8a4 4 0 0 1 8 0',
  land: 'M3 9l9-5 9 5-9 5zM3 14l9 5 9-5',
  view: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  rotate: 'M20 12a8 8 0 1 1-3-6M20 3v5h-5',
  ok: 'M5 13l4 4L19 7',
  pause: 'M8 5v14M16 5v14',
};
export const icon = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;
export const star = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.2 6.8.8-5 4.6 1.3 6.7-6-3.3-6 3.3 1.3-6.7-5-4.6 6.8-.8z"/></svg>';

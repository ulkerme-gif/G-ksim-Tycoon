/** Özgün, kodla kurulan yer tutucu modeller. Her yuva için bir üretici; nihai modeller gelince manifest ile değişir. */
import * as THREE from 'three';
import { Kit, KIT_MAT, GLASS_MAT } from './kit.js';
import { C } from './palette.js';
import { AIRCRAFT } from '../data/aircraft.js';

const group = (...m) => {
  const g = new THREE.Group();
  g.add(...m.filter(Boolean));
  return g;
};
const lamp = (color, name) => {
  const k = new Kit().ball(0.22, 0, 0, 0, color);
  const m = k.mesh(new THREE.MeshBasicMaterial({ color, vertexColors: false }), name);
  m.castShadow = false;
  return m;
};
/** Ayakta duran görevli (tesis içine gömülü). */
function clerk(k, x, z, color = C.teal, y = 0) {
  k.cyl(0.3, 0.36, 0.95, x, y + 0.15, z, color, 8).cyl(0.36, 0.2, 0.35, x, y + 1.1, z, color, 8).ball(0.27, x, y + 1.68, z, '#d9a47c', 1.05, 8).box(0.5, 0.2, 0.5, x, y + 1.8, z, C.ink, 0.08);
}
function sign(k, x, y, z, w, color, h = 0.7) {
  k.box(0.12, y, 0.12, x - w / 2 + 0.3, 0, z, C.metal, 0.02).box(0.12, y, 0.12, x + w / 2 - 0.3, 0, z, C.metal, 0.02).box(w, h, 0.22, x, y - 0.05, z, color, 0.08);
}
function screen(k, x, y, z, w, h) {
  k.box(w, h, 0.12, x, y, z, C.screen, 0.04).box(w * 0.82, h * 0.16, 0.02, x, y + h * 0.62, z + 0.07, C.screenOn, 0.005).box(w * 0.55, h * 0.1, 0.02, x - w * 0.12, y + h * 0.36, z + 0.07, C.white, 0.005);
}

export const PLACEHOLDERS = {
  'facility.checkin'() {
    const k = new Kit();
    k.box(8.6, 0.12, 5.4, 0, 0, 0, C.floor2, 0.03);
    k.box(6.2, 1.15, 1, 0.9, 0.1, 1.6, C.teal, 0.12).box(6.5, 0.12, 1.25, 0.9, 1.25, 1.62, C.white, 0.05);
    k.box(1.7, 0.45, 4.6, -3.2, 0.1, 0.2, C.dark, 0.08).box(1.35, 0.08, 4.5, -3.2, 0.55, 0.2, C.ink, 0.03);
    k.box(0.9, 0.7, 0.6, -3.2, 0.6, -0.6, C.coral, 0.1).box(0.8, 0.55, 0.55, -3.2, 0.6, 0.9, C.mustard, 0.1);
    k.box(0.8, 0.5, 0.1, 1.2, 1.4, 1.5, C.ink, 0.03);
    clerk(k, 0.9, 0.3);
    sign(k, 0, 2.5, -2.2, 8, C.teal, 0.8);
    screen(k, 0.9, 1.2, -2.05, 3, 1.1);
    return group(k.mesh());
  },
  'facility.kiosk'() {
    const k = new Kit();
    k.box(1.7, 0.14, 1.7, 0, 0, 0, C.dark, 0.06).box(1, 1.25, 0.6, 0, 0.12, -0.1, C.teal, 0.14);
    k.at(0, 1.35, 0, 0, -0.35).box(1.15, 0.95, 0.16, 0, 0, 0, C.white, 0.06).box(0.95, 0.72, 0.04, 0, 0.12, 0.09, C.screenOn, 0.01).at();
    k.box(0.9, 0.22, 0.2, 0, 2.3, -0.3, C.coral, 0.06).box(0.12, 1.2, 0.12, 0, 1.2, -0.35, C.metal, 0.02);
    return group(k.mesh());
  },
  'facility.security'() {
    const k = new Kit(), g = new Kit();
    k.box(8.7, 0.1, 11.6, 0, 0, 0, '#d5dcd8', 0.03).box(1.9, 0.12, 11.6, 0, 0.02, 0, C.tealLight, 0.03);
    // bant ve tarayıcı
    k.box(1.7, 0.75, 10.4, -2.7, 0.1, 0, C.dark, 0.1).box(1.4, 0.08, 10.4, -2.7, 0.85, 0, C.ink, 0.03).box(2.3, 1.7, 2.8, -2.7, 0.7, 0.3, C.white, 0.25).box(2.34, 0.3, 2.84, -2.7, 1.9, 0.3, C.teal, 0.1);
    for (const [z, c] of [[3.4, C.mustard], [2.5, C.grey], [-2.6, C.coral], [-4, C.sage]]) k.box(0.95, 0.3, 0.65, -2.7, 0.92, z, c, 0.06);
    // geçiş kemeri
    k.box(0.35, 2.5, 1, -1.15, 0.1, 0.3, C.white, 0.1).box(0.35, 2.5, 1, 1.15, 0.1, 0.3, C.white, 0.1).box(2.65, 0.4, 1, 0, 2.45, 0.3, C.teal, 0.12);
    k.box(1.6, 1, 1, 3, 0.1, -1.8, C.teal, 0.12).box(1.1, 0.7, 0.12, 3, 1.15, -1.8, C.ink, 0.03);
    clerk(k, 3, -3, C.ink);
    clerk(k, -4.1, 0.6, C.ink);
    g.box(0.08, 1.4, 11, 4.2, 0.1, 0, C.glass, 0.01);
    const gm = g.mesh(GLASS_MAT);
    gm.castShadow = false;
    const l = lamp(C.screenOn, 'work_lamp');
    l.position.set(0, 3.05, 0.3);
    return group(k.mesh(), gm, l);
  },
  'facility.passport'() {
    const k = new Kit(), g = new Kit();
    k.box(8.6, 0.12, 5.4, 0, 0, 0, C.floor2, 0.03).box(4.6, 1.2, 1.1, -0.6, 0.1, 1.5, C.ink, 0.12).box(4.8, 0.1, 1.3, -0.6, 1.3, 1.5, C.mustard, 0.04).box(4.6, 2.3, 0.2, -0.6, 0.1, -1.6, C.ink, 0.06);
    clerk(k, -0.6, 0.1, '#3a4f86');
    k.box(0.5, 1.1, 1.6, 2.6, 0.1, 1.2, C.metal, 0.1).box(0.5, 1.1, 1.6, 4, 0.1, 1.2, C.metal, 0.1).box(1, 0.1, 0.1, 3.3, 0.85, 1.2, C.coral, 0.03);
    sign(k, 0, 2.6, -1.8, 8, '#3a4f86', 0.75);
    g.box(4.6, 0.9, 0.08, -0.6, 1.4, 1.95, C.glass, 0.01);
    const gm = g.mesh(GLASS_MAT);
    gm.castShadow = false;
    return group(k.mesh(), gm);
  },
  'facility.baggage'() {
    const k = new Kit(), m = new Kit();
    k.box(17.4, 0.12, 8.4, 0, 0, 0, '#cfd6d2', 0.03);
    // bant: iki düz, iki yarım daire
    for (const [w, d, h, c] of [[13, 5.6, 0.55, C.dark], [13, 5, 0.62, C.ink], [12, 2.4, 0.9, C.teal]]) {
      k.box(w - d + 2, h, d, 0, 0.1, 0, c, 0.1).cyl(d / 2, d / 2, h, -(w - d) / 2 - 1, 0.1, 0, c, 20).cyl(d / 2, d / 2, h, (w - d) / 2 + 1, 0.1, 0, c, 20);
    }
    k.box(0.16, 2.2, 0.16, 0, 0.9, 0, C.metal, 0.03).box(4, 0.9, 0.3, 0, 2.3, 0, C.ink, 0.08).box(3.2, 0.24, 0.34, 0, 2.62, 0, C.screenOn, 0.02);
    // bavullar orbit_ düğümüyle bant çevresinde döner
    const bags = new THREE.Group();
    bags.name = 'orbit_bags';
    bags.userData.orbit = { a: 4.9, r: 1.95 };
    const cs = [C.coral, C.mustard, C.plum, C.tealLight, C.sage, '#5c6fa8', C.wood, C.coral];
    cs.forEach((c, i) => {
      const b = new Kit().box(1, 0.65, 0.62, 0, 0, 0, c, 0.1).box(0.4, 0.1, 0.1, 0, 0.64, 0, C.ink, 0.02).mesh();
      b.userData.u = i / cs.length;
      b.position.y = 0.74;
      bags.add(b);
    });
    void m;
    return group(k.mesh(), bags);
  },
  'facility.gateS': () => gate(1, C.coral),
  'facility.gateM': () => gate(2, C.coral),
  'facility.gateL': () => gate(3, C.coral),
  'facility.seats'() {
    const k = new Kit();
    k.box(8.4, 0.08, 5.6, 0, 0, 0, C.sage, 0.03);
    for (const s of [-1, 1]) {
      k.box(7.6, 0.14, 0.3, 0, 0.36, s * 1.05, C.metal, 0.04);
      for (const x of [-2.58, 0, 2.58]) {
        k.box(1.9, 0.2, 1.05, x, 0.48, s * 1.15, C.sageDark, 0.09).box(1.9, 0.95, 0.22, x, 0.6, s * 0.52, C.sageDark, 0.09);
        k.box(0.14, 0.45, 0.8, x - 1.2, 0.5, s * 1.1, C.metal, 0.03);
      }
      k.box(0.2, 0.36, 0.7, -3, 0, s * 1.05, C.dark, 0.04).box(0.2, 0.36, 0.7, 3, 0, s * 1.05, C.dark, 0.04);
    }
    return group(k.mesh());
  },
  'facility.toilet'() {
    const k = new Kit();
    const w = '#e9f0ee';
    k.box(8.7, 0.1, 8.7, 0, 0, 0, '#b9d2d2', 0.03);
    k.box(8.7, 2.1, 0.3, 0, 0.1, -4.2, w, 0.06).box(0.3, 2.1, 8.5, -4.2, 0.1, 0, w, 0.06).box(0.3, 2.1, 8.5, 4.2, 0.1, 0, w, 0.06).box(2.8, 2.1, 0.3, -2.9, 0.1, 4.2, w, 0.06).box(2.8, 2.1, 0.3, 2.9, 0.1, 4.2, w, 0.06).box(0.2, 1.7, 7, 0, 0.1, -0.8, C.tealLight, 0.05);
    for (const x of [-3.4, 3.4]) for (const z of [-2.8, -0.3, 2.2]) k.box(0.9, 0.7, 0.9, x, 0.1, z, C.white, 0.2).box(0.3, 1.1, 0.9, x + Math.sign(x) * 0.5, 0.1, z, C.white, 0.1);
    k.box(2.6, 1, 0.24, 0, 2.2, 4.25, C.teal, 0.1).cyl(0.16, 0.16, 0.3, -0.55, 2.62, 4.35, C.white, 8).box(0.3, 0.3, 0.1, -0.55, 2.3, 4.4, C.white, 0.05).cyl(0.16, 0.16, 0.3, 0.55, 2.62, 4.35, C.white, 8).box(0.42, 0.3, 0.1, 0.55, 2.3, 4.4, C.white, 0.05);
    return group(k.mesh());
  },
  'facility.cafe'() {
    const k = new Kit();
    k.box(8.6, 0.1, 8.4, 0, 0, 0, '#d8c3a2', 0.03);
    k.box(7.6, 1.15, 1.2, 0, 0.1, 2.9, C.wood, 0.12).box(7.9, 0.14, 1.5, 0, 1.25, 2.9, C.white, 0.05).box(8, 2.6, 0.5, 0, 0.1, -3.7, C.woodDark, 0.08);
    for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) k.cyl(0.17, 0.14, 0.4, -3 + x * 1.2, 0.8 + y * 0.72, -3.35, [C.coral, C.mustard, C.sage][(x + y) % 3], 7);
    k.box(1.4, 0.9, 0.9, -2.5, 1.38, 2.7, C.metal, 0.12).box(1.6, 0.55, 0.8, 0.4, 1.38, 2.8, C.glass, 0.08).ball(0.22, 0, 1.55, 3, C.wood, 0.7).ball(0.22, 0.7, 1.55, 3, C.mustard, 0.7);
    clerk(k, -1.6, 0.9, C.mustard);
    clerk(k, 1.9, 0.9, C.mustard);
    // tente
    for (let i = 0; i < 8; i++) k.at(-3.5 + i, 2.65, 2.6, 0, 0.32).box(0.98, 0.12, 2.6, 0, 0, 0, i % 2 ? C.cream : C.coral, 0.03);
    k.at().box(0.14, 2.6, 0.14, -4, 0.1, 3.7, C.woodDark, 0.02).box(0.14, 2.6, 0.14, 4, 0.1, 3.7, C.woodDark, 0.02);
    return group(k.mesh());
  },
  'facility.shop'() {
    const k = new Kit();
    k.box(11.6, 0.1, 8.6, 0, 0, 0, '#ecd9c4', 0.03).box(11.6, 2.5, 0.4, 0, 0.1, -4.1, C.plum, 0.08).box(0.4, 1.7, 8.3, -5.6, 0.1, 0, C.plum, 0.08).box(0.4, 1.7, 8.3, 5.6, 0.1, 0, C.plum, 0.08);
    shelf(k, 0, -3.5, 10.6, 3);
    shelf(k, -2.6, 0.2, 3.2, 2);
    shelf(k, 2.6, 0.2, 3.2, 2);
    k.box(2.6, 1.05, 1, 4, 0.1, 3.4, C.wood, 0.1).box(0.6, 0.45, 0.5, 4, 1.15, 3.3, C.ink, 0.05);
    sign(k, -1.5, 2.4, 4, 6, C.plum, 0.75);
    return group(k.mesh());
  },
  'facility.duty'() {
    const k = new Kit();
    k.box(17.6, 0.1, 11.6, 0, 0, 0, '#efe6d2', 0.03).box(17.6, 2.8, 0.4, 0, 0.1, -5.6, C.ink, 0.08);
    shelf(k, 0, -4.9, 16.4, 3);
    for (const x of [-6, -2, 2, 6]) k.cyl(1.25, 1.25, 0.9, x, 0.1, -0.6, C.white, 16).cyl(0.8, 0.8, 0.5, x, 1, -0.6, C.mustard, 16).cyl(0.22, 0.16, 0.6, x, 1.5, -0.6, C.coral, 8);
    shelf(k, -5, 3.2, 5, 2);
    shelf(k, 3, 3.2, 5, 2);
    k.box(3, 1.1, 1.1, 7, 0.1, 4.8, C.mustard, 0.12);
    clerk(k, 7, 3.6, C.ink);
    sign(k, 0, 2.6, 5.4, 9, C.mustard, 0.85);
    return group(k.mesh());
  },
  'facility.bistro'() {
    const k = new Kit();
    k.box(14.6, 0.1, 11.6, 0, 0, 0, '#caa57c', 0.03).box(14.4, 2.6, 0.5, 0, 0.1, -5.5, C.woodDark, 0.08).box(10, 1.15, 1, -1, 0.1, -3.6, C.wood, 0.1).box(10.2, 0.1, 1.2, -1, 1.25, -3.6, C.white, 0.04);
    clerk(k, -3, -4.6, C.white);
    clerk(k, 1.5, -4.6, C.white);
    for (const x of [-4.8, 0, 4.8]) for (const z of [-0.6, 3.6]) {
      k.cyl(0.95, 0.95, 0.1, x, 0.95, z, C.white, 14).cyl(0.1, 0.1, 0.9, x, 0.1, z, C.dark, 6).cyl(0.12, 0.07, 0.3, x, 1.05, z, C.coral, 6);
      for (const a of [0, 1.57, 3.14, 4.71]) k.cyl(0.34, 0.34, 0.5, x + Math.cos(a) * 1.4, 0.1, z + Math.sin(a) * 1.4, C.sageDark, 8);
    }
    sign(k, 0, 2.5, -5.1, 7, C.sageDark, 0.75);
    return group(k.mesh());
  },
  'facility.lounge'() {
    const k = new Kit(), g = new Kit();
    k.box(17.6, 0.12, 11.6, 0, 0, 0, '#4a5f63', 0.03);
    for (const x of [-5.6, 0, 5.6]) for (const z of [-2.6, 1.8]) {
      k.box(3.6, 0.5, 1.3, x, 0.15, z, C.mustard, 0.2).box(3.6, 0.7, 0.4, x, 0.5, z - 0.6, C.mustard, 0.15).cyl(0.6, 0.6, 0.4, x, 0.12, z + 1.6, C.white, 12);
    }
    k.box(6, 1.15, 1, 0, 0.1, -5, C.woodDark, 0.1).box(6.2, 0.1, 1.2, 0, 1.25, -5, C.mustard, 0.04);
    plant(k, -8, 4.8);
    plant(k, 8, 4.8);
    g.box(17.4, 1.7, 0.1, 0, 0.1, -5.7, C.glass, 0.01).box(0.1, 1.7, 11.4, -8.7, 0.1, 0, C.glass, 0.01).box(0.1, 1.7, 11.4, 8.7, 0.1, 0, C.glass, 0.01).box(6, 1.7, 0.1, -5.7, 0.1, 5.7, C.glass, 0.01).box(6, 1.7, 0.1, 5.7, 0.1, 5.7, C.glass, 0.01);
    const gm = g.mesh(GLASS_MAT);
    gm.castShadow = false;
    return group(k.mesh(), gm);
  },
  'facility.plant'() {
    const k = new Kit();
    k.box(2.3, 0.7, 2.3, 0, 0, 0, C.white, 0.2).box(2, 0.1, 2, 0, 0.66, 0, C.woodDark, 0.04);
    plant(k, 0, 0, 0.5, 1.25);
    return group(k.mesh());
  },
  'facility.art'() {
    // özgün heykel: üst üste kayan halkalar
    const k = new Kit();
    k.cyl(2.5, 2.6, 0.5, 0, 0, 0, C.white, 24);
    const ring = (y, r, c, tilt, yaw) => {
      k.at(0, y, 0, yaw, tilt);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        k.box(0.5, 0.42, r * 0.38, Math.cos(a) * r, -0.2, Math.sin(a) * r, c, 0.1);
      }
      k.at();
    };
    ring(1.3, 1.6, C.coral, 0.35, 0);
    ring(2.2, 1.35, C.mustard, 0.5, 1.4);
    ring(3.1, 1.05, C.teal, 0.6, 2.8);
    ring(3.8, 0.7, C.plum, 0.4, 4.1);
    return group(k.mesh());
  },
  passenger() {
    const b = new Kit(), h = new Kit(), l = new Kit();
    b.cyl(0.26, 0.36, 0.75, 0, 0.55, 0, '#ffffff', 8).cyl(0.36, 0.17, 0.26, 0, 1.3, 0, '#ffffff', 8);
    b.box(0.16, 0.62, 0.2, -0.42, 0.75, 0, '#e8e8e8', 0.05).box(0.16, 0.62, 0.2, 0.42, 0.75, 0, '#e8e8e8', 0.05);
    h.ball(0.27, 0, 1.74, 0.01, '#ffffff', 1.06, 8);
    l.box(0.22, 0.62, 0.26, -0.15, 0, 0, '#34474c', 0.05).box(0.22, 0.62, 0.26, 0.15, 0, 0, '#34474c', 0.05).ball(0.29, 0, 1.83, -0.06, '#4b3527', 0.8, 8);
    return group(b.mesh(KIT_MAT, 'tint_body'), h.mesh(KIT_MAT, 'skin_head'), l.mesh(KIT_MAT, 'rest'));
  },
  luggage() {
    const k = new Kit().box(0.55, 0.78, 0.36, 0, 0.1, 0, '#ffffff', 0.09), m = new Kit().box(0.06, 0.42, 0.06, 0, 0.86, -0.1, C.metal, 0.01).box(0.36, 0.06, 0.08, 0, 1.25, -0.1, C.ink, 0.01);
    return group(k.mesh(KIT_MAT, 'tint_case'), m.mesh(KIT_MAT, 'rest'));
  },
  'staff.cleaner'() {
    const k = new Kit();
    clerk(k, 0, 0, C.sage);
    k.box(0.8, 0.5, 0.6, 0.75, 0.15, 0.3, C.mustard, 0.1).box(0.07, 1.6, 0.07, 0.55, 0.2, 0.55, C.wood, 0.01).box(0.7, 0.12, 0.25, 0.55, 0.05, 0.65, C.white, 0.04);
    return group(k.mesh());
  },
  'staff.tech'() {
    const k = new Kit();
    clerk(k, 0, 0, C.coral);
    k.box(0.6, 0.12, 0.6, 0, 1.92, 0, C.mustard, 0.05).box(0.6, 0.38, 0.32, 0.55, 0.55, 0.15, C.ink, 0.08);
    return group(k.mesh());
  },
  'aircraft.S': () => aircraft('S'),
  'aircraft.M': () => aircraft('M'),
  'aircraft.L': () => aircraft('L'),
  'vehicle.fuel'() {
    const k = new Kit();
    k.box(2.4, 0.5, 7.4, 0, 0.5, 0, C.dark, 0.1).box(2.3, 1.7, 1.9, 0, 0.8, 2.6, C.mustard, 0.25).box(2.1, 0.7, 0.2, 0, 1.6, 3.5, C.screen, 0.05);
    k.at(0, 1.95, -1, 0, Math.PI / 2).cyl(1.15, 1.15, 4.9, 0, -2.45, 0, C.white, 14).cyl(1.17, 1.17, 0.4, 0, -0.2, 0, C.mustard, 14).at();
    wheels(k, 1.05, [2.5, -1.2, -2.6], 0.5);
    return group(k.mesh());
  },
  'vehicle.baggage'() {
    const k = new Kit();
    k.box(1.7, 0.9, 2.3, 0, 0.4, 3, C.coral, 0.15).box(1.6, 0.14, 1.5, 0, 2, 2.8, C.white, 0.05).box(0.1, 0.8, 0.1, 0.7, 1.25, 2.2, C.dark, 0.01).box(0.1, 0.8, 0.1, -0.7, 1.25, 2.2, C.dark, 0.01);
    for (const z of [0, -3]) {
      k.box(1.8, 0.2, 2.5, 0, 0.5, z, C.dark, 0.05);
      [[-0.45, 0.6, C.plum], [0.4, 0.5, C.tealLight], [-0.4, -0.5, C.mustard], [0.45, -0.6, C.sage]].forEach(([x, dz, c]) => k.box(0.75, 0.6, 0.9, x, 0.7, z + dz, c, 0.1));
    }
    k.box(0.12, 0.12, 6, 0, 0.5, 0.5, C.dark, 0.02);
    wheels(k, 0.8, [3.6, 2.3, 0.7, -0.7, -2.3, -3.7], 0.32);
    return group(k.mesh());
  },
  'vehicle.stairs'() {
    const k = new Kit();
    k.box(2, 0.5, 5.6, 0, 0.4, 0, C.teal, 0.1);
    for (let i = 0; i < 9; i++) k.box(1.7, 0.16, 0.5, 0, 0.8 + i * 0.29, -2.5 + i * 0.48, C.white, 0.03);
    k.box(1.9, 0.16, 1.4, 0, 3.35, 2.3, C.white, 0.03);
    for (const s of [-1, 1]) k.at(s * 0.95, 2.6, -0.4, 0, -0.55).box(0.08, 0.08, 5.2, 0, 0, 0, C.teal, 0.01).at().box(0.12, 2.8, 0.12, s * 0.85, 0.6, 2.6, C.metal, 0.02);
    wheels(k, 0.95, [1.9, -1.9], 0.4);
    return group(k.mesh());
  },
  'vehicle.tug'() {
    const k = new Kit();
    k.box(2.3, 0.75, 4.2, 0, 0.35, 0, C.mustard, 0.15).box(1.7, 0.8, 1.3, 0, 1.1, 0.8, C.screen, 0.15).box(1.8, 0.12, 1.4, 0, 1.85, 0.8, C.white, 0.05);
    wheels(k, 1.05, [1.3, -1.3], 0.48);
    return group(k.mesh());
  },
  'structure.tower'() {
    const k = new Kit();
    k.box(14, 5, 12, 0, 0, 0, C.cream, 0.4).box(14.3, 1.3, 12.3, 0, 2, 0, C.screen, 0.1).cyl(3.2, 2.3, 21, 0, 5, 0, C.white, 16).cyl(2.4, 4.8, 3, 0, 25.5, 0, C.teal, 16).cyl(4.6, 5.4, 3.4, 0, 28.5, 0, C.screen, 16).cyl(5.6, 5.3, 0.8, 0, 31.9, 0, C.white, 16).cyl(0.12, 0.08, 5, 1, 32.6, 0, C.coral, 6);
    const l = lamp('#ff5a4a', 'blink_top');
    l.scale.setScalar(1.6);
    l.position.set(1, 37.7, 0);
    const d = new Kit().box(4.6, 0.9, 0.3, 0, 0, 0, C.coral, 0.1).mesh(KIT_MAT, 'spin_y_radar');
    d.position.set(-1, 34, 0);
    return group(k.mesh(), l, d);
  },
  'structure.jetway'() {
    const k = new Kit();
    k.box(3, 2.7, 10, 0, 2.6, 0, C.white, 0.15).box(3.06, 1.1, 9.4, 0, 3.4, 0, C.screen, 0.05).box(3.4, 3.1, 1.6, 0, 2.45, -4.6, C.teal, 0.15).box(0.8, 2.7, 0.8, 0, 0, -3, C.metal, 0.1).box(2.4, 0.6, 1.2, 0, 0, -3, C.dark, 0.1);
    return group(k.mesh());
  },
};

function gate(n, color) {
  const k = new Kit();
  k.box(11.6, 0.1, 5.7, 0, 0, 0, '#f1dccb', 0.03);
  k.box(4.6, 1.15, 1, -1.8, 0.1, 1.2, color, 0.12).box(4.9, 0.12, 1.25, -1.8, 1.25, 1.2, C.white, 0.05).box(0.7, 0.5, 0.1, -2.6, 1.4, 1.1, C.ink, 0.03);
  clerk(k, -2.4, 0, C.ink);
  if (n > 1) clerk(k, -0.8, 0, C.ink);
  // körüğe açılan kapı
  k.box(0.35, 2.9, 0.6, 1.5, 0.1, -2.6, color, 0.08).box(0.35, 2.9, 0.6, 4.6, 0.1, -2.6, color, 0.08).box(3.4, 0.45, 0.6, 3.05, 2.9, -2.6, color, 0.08);
  sign(k, -2.2, 2.4, -2.2, 5.4, C.ink, 0.95);
  for (let i = 0; i < n; i++) k.box(0.32, 0.45, 0.06, -4.2 + i * 0.55, 2.6, -2.08, color, 0.02);
  const l = lamp(C.screenOn, 'work_lamp');
  l.position.set(3.05, 3.6, -2.4);
  return group(k.mesh(), l);
}
function shelf(k, x, z, w, rows) {
  k.box(w, 0.35 + rows * 0.62, 0.7, x, 0.1, z, C.wood, 0.05);
  const cs = [C.coral, C.mustard, C.tealLight, C.sage, C.white];
  for (let r = 0; r < rows; r++) for (let i = 0; i < Math.floor(w / 0.75); i++) k.box(0.5, 0.42, 0.24, x - w / 2 + 0.45 + i * 0.75, 0.35 + r * 0.62, z + 0.36, cs[(i * 2 + r * 3) % 5], 0.05);
}
function plant(k, x, z, y = 0, s = 1) {
  if (!y) k.cyl(0.4, 0.55, 0.7, x, 0.1, z, C.white, 10);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.256;
    k.ball(0.42 * s, x + Math.cos(a) * 0.4 * s, y + (0.95 + (i % 2) * 0.3) * s, z + Math.sin(a) * 0.4 * s, i % 2 ? C.sage : C.sageDark, 1.15, 7);
  }
  k.ball(0.5 * s, x, y + 1.55 * s, z, C.sage, 1.2, 7);
}
function wheels(k, x, zs, r) {
  for (const z of zs) for (const s of [-1, 1]) k.at(s * x, r, z, 0, 0, Math.PI / 2).cyl(r, r, 0.3, 0, -0.15, 0, '#2a3032', 10).at();
}
const liveryMat = (name) => {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.name = name;
  return m;
};

function aircraft(size) {
  const A = AIRCRAFT[size], L = A.len, r = { S: 1.45, M: 2.05, L: 3.1 }[size], cy = { S: 2.35, M: 3.2, L: 4.7 }[size];
  const body = new Kit(), liv = new Kit(), liv2 = new Kit(), gear = new Kit();
  const N = L / 2;
  const S = [[-N, 0.12 * r, cy + r * 0.62], [-N + L * 0.1, 0.45 * r, cy + r * 0.42], [-N + L * 0.22, 0.86 * r, cy + r * 0.12], [-N + L * 0.32, r, cy], [N - L * 0.2, r, cy], [N - L * 0.12, 0.94 * r, cy - r * 0.03], [N - L * 0.055, 0.7 * r, cy - r * 0.12], [N - L * 0.018, 0.36 * r, cy - r * 0.2], [N, 0.06 * r, cy - r * 0.24]];
  const seg = size === 'S' ? 16 : 20;
  // pencere şeridi, kokpit camı ve alt karın rengi köşe renkleriyle
  body.loft(S, seg, (a, i) => {
    const side = Math.min(a, 1 - a);              // 0 tepe, 0.5 karın
    if (i === 5 && side > 0.05 && side < 0.2) return C.screen;
    if (side > 0.38) return C.grey;
    return C.white;
  });
  for (let z = -N + L * 0.26; z < N - L * 0.17; z += r * 0.62) for (const s of [-1, 1]) body.box(0.06, r * 0.26, r * 0.24, s * r * 0.975, cy + r * 0.16, z, C.screen, 0.02);
  body.box(0.08, r * 0.95, r * 0.5, r * 0.96, cy - r * 0.4, N - A.noseToDoor, C.metal, 0.03);
  const sp = A.span / 2, wy = size === 'S' ? cy + r * 0.92 : cy - r * 0.45;
  const wr = L * (size === 'S' ? 0.12 : 0.2), wt = wr * 0.32, sweep = size === 'S' ? 0.4 : sp * 0.42, wz = L * 0.06;
  for (const s of [-1, 1]) {
    body.slab([0, wy, wz + wr / 2], [0, wy, wz - wr / 2], [s * sp, wy + (size === 'S' ? 0 : r * 0.45), wz + wr / 2 - sweep], [s * sp, wy + (size === 'S' ? 0 : r * 0.45), wz + wr / 2 - sweep - wt], r * 0.3, r * 0.08, C.metal);
    if (size !== 'S') liv.slab([s * sp, wy + r * 0.45, wz + wr / 2 - sweep], [s * sp, wy + r * 0.45, wz + wr / 2 - sweep - wt], [s * (sp + 0.3), wy + r * 1.3, wz + wr / 2 - sweep - wt * 0.7], [s * (sp + 0.3), wy + r * 1.3, wz + wr / 2 - sweep - wt * 1.2], r * 0.08, r * 0.06, '#ffffff', 0);
    const hs = sp * 0.36, hz = -N + L * 0.09, hy = size === 'S' ? cy + r * 2.95 : cy + r * 0.55;
    body.slab([0, hy, hz + wr * 0.3], [0, hy, hz - wr * 0.25], [s * hs, hy + 0.1, hz - wr * 0.05], [s * hs, hy + 0.1, hz - wr * 0.38], r * 0.16, r * 0.07, C.metal);
  }
  // dikey kuyruk + gövde kuşağı: havayolu rengi
  liv.slab([0, cy + r * 0.5, -N + L * 0.24], [0, cy + r * 0.4, -N + L * 0.03], [0, cy + r * 3, -N + L * 0.08], [0, cy + r * 3, -N + L * 0.0], r * 0.24, r * 0.1, '#ffffff', 0);
  liv2.slab([0, cy + r * 1.7, -N + L * 0.163], [0, cy + r * 1.7, -N + L * 0.012], [0, cy + r * 2.2, -N + L * 0.132], [0, cy + r * 2.2, -N + L * 0.006], r * 0.26, r * 0.22, '#ffffff', 0);
  liv.loft([[-N + L * 0.225, 0.89 * r, cy + r * 0.105], [-N + L * 0.32, r * 1.012, cy], [-N + L * 0.36, r * 1.012, cy]], seg, () => '#ffffff');
  const g = new THREE.Group();
  const eng = size === 'S' ? [sp * 0.3] : [sp * 0.34];
  const er = { S: 0.55, M: 0.95, L: 1.6 }[size];
  let pi = 0;
  for (const x of eng) for (const s of [-1, 1]) {
    const ez = wz + wr / 2 - sweep * (x / sp) + er * 0.6, ey = size === 'S' ? wy - er * 0.35 : wy - er * 0.95;
    const el = er * 3.1;
    liv.loft([[-el / 2, er * 0.45, 0], [-el * 0.15, er * 0.92, 0], [el * 0.42, er, 0], [el / 2, er * 0.9, 0]].map((q) => [q[0] + ez, q[1], q[2] + ey]).map((q) => q), 14, () => '#ffffff');
    // loft x'te merkezli olduğundan motorları kaydır
    const count = 3 * 14 * 6;
    for (let i = liv.pos.length - count * 3; i < liv.pos.length; i += 3) liv.pos[i] += s * x;
    body.at(s * x, ey, ez + el / 2 - 0.08, 0, Math.PI / 2).cyl(er * 0.88, er * 0.88, 0.05, 0, 0, 0, C.ink, 14).at();
    const prop = new Kit();
    if (size === 'S') {
      for (let b = 0; b < 4; b++) prop.at(0, 0, 0, 0, 0, (b * Math.PI) / 2).box(0.24, 1.75, 0.09, 0, 0.1, 0, C.ink, 0.03);
      prop.at().ball(0.28, 0, 0, 0.12, C.mustard);
    } else {
      for (let b = 0; b < 6; b++) prop.at(0, 0, 0, 0, 0, (b * Math.PI) / 3).box(er * 0.2, er * 0.8, 0.05, 0, 0, 0, C.metal, 0.02);
      prop.at().ball(er * 0.22, 0, 0, 0.05, C.white);
    }
    const pm = prop.mesh(KIT_MAT, `spin_z_prop${pi++}`);
    pm.position.set(s * x, ey, ez + el / 2 + 0.05);
    pm.castShadow = false;
    g.add(pm);
  }
  const wr2 = { S: 0.42, M: 0.55, L: 0.75 }[size];
  for (const [x, z] of [[0, N - L * 0.13], [-r * 1.05, -L * 0.03], [r * 1.05, -L * 0.03]]) {
    gear.box(0.2, cy - r * 0.6, 0.2, x, 0.3, z, C.metal, 0.03);
    for (const o of [-0.3, 0.3]) gear.at(x + o, wr2, z, 0, 0, Math.PI / 2).cyl(wr2, wr2, 0.28, 0, -0.14, 0, '#2a3032', 10).at();
  }
  const door = new THREE.Object3D();
  door.name = 'anchor_door';
  door.position.set(r, cy - r * 0.4, N - A.noseToDoor);
  const b1 = lamp('#ff5a4a', 'blink_beacon');
  b1.position.set(0, cy + r + 0.1, 0);
  g.add(body.mesh(KIT_MAT, 'body'), liv.mesh(liveryMat('livery'), 'liv'), liv2.mesh(liveryMat('livery2'), 'liv2'), gear.mesh(KIT_MAT, 'gear_all'), door, b1);
  return g;
}

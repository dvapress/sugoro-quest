/**
 * 3D Procedural Spell & Combat VFX Manager.
 * Spawns lightweight cel-friendly bursts, slashes, lightning, meteors, ice spikes, and heal motes.
 */
import * as THREE from 'three';

interface ActiveFx {
  group: THREE.Group;
  t: number;
  dur: number;
  update: (p: number, dt: number) => void;
}

export class VfxManager {
  root = new THREE.Group();
  private list: ActiveFx[] = [];

  clear() {
    for (const fx of this.list) this.root.remove(fx.group);
    this.list = [];
  }

  update(dt: number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const fx = this.list[i];
      fx.t += dt;
      const p = Math.min(1, fx.t / fx.dur);
      fx.update(p, dt);
      if (fx.t >= fx.dur) {
        this.root.remove(fx.group);
        this.list.splice(i, 1);
      }
    }
  }

  /** Sword slash crescent + sparks at target */
  slash(pos: THREE.Vector3, crit = false) {
    const g = new THREE.Group();
    g.position.copy(pos);
    const col = crit ? 0xffe44d : 0xffffff;
    const ringGeo = new THREE.TorusGeometry(crit ? 0.95 : 0.65, crit ? 0.08 : 0.05, 8, 24, Math.PI * 1.15);
    const ringMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 1, side: THREE.DoubleSide });
    const arc = new THREE.Mesh(ringGeo, ringMat);
    arc.rotation.set(0.4, 0.3, -0.7);
    g.add(arc);

    const count = crit ? 18 : 10;
    const sparks: { m: THREE.Mesh; v: THREE.Vector3 }[] = [];
    const sGeo = new THREE.OctahedronGeometry(crit ? 0.09 : 0.06, 0);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(sGeo, new THREE.MeshBasicMaterial({ color: i % 2 ? col : 0xff6a2a, transparent: true }));
      const a = (i / count) * Math.PI * 2;
      const sp = 2.2 + Math.random() * (crit ? 3.2 : 1.8);
      sparks.push({ m, v: new THREE.Vector3(Math.cos(a) * sp, (Math.random() - 0.2) * sp, Math.sin(a) * sp) });
      g.add(m);
    }
    this.root.add(g);
    this.list.push({
      group: g, t: 0, dur: crit ? 0.55 : 0.38,
      update: (p, dt) => {
        arc.rotation.z += dt * 12;
        arc.scale.setScalar(0.7 + p * 0.8);
        ringMat.opacity = 1 - p;
        for (const s of sparks) {
          s.m.position.addScaledVector(s.v, dt);
          s.v.y -= 6 * dt;
          s.m.scale.setScalar(1 - p);
        }
      },
    });
  }

  /** Rising healing or buff sparkles around target */
  sparkles(pos: THREE.Vector3, color = 0x6dff9c) {
    const g = new THREE.Group();
    g.position.copy(pos);
    const motes: { m: THREE.Mesh; r: number; a: number; y0: number; sp: number }[] = [];
    const geo = new THREE.OctahedronGeometry(0.08, 0);
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xffffff : color, transparent: true });
      const m = new THREE.Mesh(geo, mat);
      motes.push({ m, r: 0.45 + Math.random() * 0.45, a: (i / 16) * Math.PI * 2, y0: Math.random() * 0.4, sp: 1.5 + Math.random() * 1.2 });
      g.add(m);
    }
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.72, 24),
      new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    g.add(ring);

    this.root.add(g);
    this.list.push({
      group: g, t: 0, dur: 0.85,
      update: (p) => {
        ring.scale.setScalar(0.6 + p * 1.1);
        (ring.material as THREE.MeshBasicMaterial).opacity = 1 - p;
        for (const mt of motes) {
          const ang = mt.a + p * 4;
          mt.m.position.set(Math.cos(ang) * mt.r * (1 - p * 0.3), mt.y0 + p * mt.sp, Math.sin(ang) * mt.r * (1 - p * 0.3));
          mt.m.rotation.y = p * 8;
          mt.m.scale.setScalar(Math.sin(p * Math.PI));
        }
      },
    });
  }

  /** Elemental spell effect from caster -> target */
  spell(kind: 'fire' | 'ice' | 'thunder' | 'meteor' | 'holy' | 'sleep' | 'dark', from: THREE.Vector3, to: THREE.Vector3) {
    const g = new THREE.Group();
    this.root.add(g);

    if (kind === 'fire' || kind === 'meteor') {
      const big = kind === 'meteor';
      const ball = new THREE.Mesh(
        new THREE.DodecahedronGeometry(big ? 0.55 : 0.28, 1),
        new THREE.MeshBasicMaterial({ color: big ? 0xff3b5c : 0xff7722 })
      );
      const aura = new THREE.Mesh(
        new THREE.SphereGeometry(big ? 0.75 : 0.4, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.55 })
      );
      ball.add(aura);
      g.add(ball);

      const start = big ? to.clone().add(new THREE.Vector3(-2.5, 5.5, 0)) : from.clone().add(new THREE.Vector3(0, 0.8, 0));
      const end = to.clone().add(new THREE.Vector3(0, 0.7, 0));
      const blast = new THREE.Mesh(
        new THREE.SphereGeometry(big ? 1.5 : 0.9, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0xffaa22, transparent: true, opacity: 0 })
      );
      blast.position.copy(end);
      g.add(blast);

      this.list.push({
        group: g, t: 0, dur: 0.75,
        update: (p) => {
          if (p < 0.55) {
            const k = p / 0.55;
            ball.visible = true;
            ball.position.lerpVectors(start, end, k);
            if (!big) ball.position.y += Math.sin(k * Math.PI) * 0.7;
            ball.rotation.x += 0.25;
            ball.rotation.y += 0.3;
          } else {
            ball.visible = false;
            const k = (p - 0.55) / 0.45;
            blast.scale.setScalar(0.4 + k * 1.4);
            (blast.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.85;
          }
        },
      });
      return;
    }

    if (kind === 'ice') {
      const spikes: THREE.Mesh[] = [];
      const geo = new THREE.ConeGeometry(0.22, 1.35, 5);
      geo.translate(0, 0.675, 0);
      for (let i = 0; i < 7; i++) {
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: i % 2 ? 0x9ef0ff : 0x3ec6ff, transparent: true, opacity: 0.9 }));
        const a = (i / 7) * Math.PI * 2;
        const r = i === 0 ? 0 : 0.55;
        m.position.set(to.x + Math.cos(a) * r, to.y, to.z + Math.sin(a) * r);
        m.rotation.z = (Math.cos(a) * -0.25);
        m.rotation.x = (Math.sin(a) * 0.25);
        spikes.push(m);
        g.add(m);
      }
      this.list.push({
        group: g, t: 0, dur: 0.75,
        update: (p) => {
          const rise = p < 0.35 ? p / 0.35 : 1;
          const fade = p > 0.65 ? 1 - (p - 0.65) / 0.35 : 1;
          for (const s of spikes) {
            s.scale.set(1, rise, 1);
            (s.material as THREE.MeshBasicMaterial).opacity = fade * 0.9;
          }
        },
      });
      return;
    }

    if (kind === 'thunder' || kind === 'holy') {
      const col = kind === 'holy' ? 0xfff5aa : 0xffee44;
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(kind === 'holy' ? 0.45 : 0.16, kind === 'holy' ? 0.55 : 0.26, 7, 8),
        new THREE.MeshBasicMaterial({ color: col, transparent: true })
      );
      beam.position.set(to.x, to.y + 3.5, to.z);
      g.add(beam);
      const shock = new THREE.Mesh(
        new THREE.RingGeometry(0.3, 1.2, 20),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide })
      );
      shock.rotation.x = -Math.PI / 2;
      shock.position.set(to.x, to.y + 0.06, to.z);
      g.add(shock);
      this.list.push({
        group: g, t: 0, dur: 0.65,
        update: (p) => {
          beam.scale.x = beam.scale.z = (1 - p * 0.7) * (0.8 + Math.sin(p * 50) * 0.3);
          (beam.material as THREE.MeshBasicMaterial).opacity = 1 - p;
          shock.scale.setScalar(0.4 + p * 1.6);
          (shock.material as THREE.MeshBasicMaterial).opacity = 1 - p;
        },
      });
      return;
    }

    // sleep / dark
    const col = kind === 'sleep' ? 0xd29bff : 0x8b2eff;
    const orbs: THREE.Mesh[] = [];
    const geo = new THREE.SphereGeometry(0.16, 10, 8);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 }));
      orbs.push(m);
      g.add(m);
    }
    this.list.push({
      group: g, t: 0, dur: 0.8,
      update: (p) => {
        orbs.forEach((o, i) => {
          const a = (i / 8) * Math.PI * 2 + p * 6;
          const r = (1 - p * 0.6) * 0.85;
          o.position.set(to.x + Math.cos(a) * r, to.y + 0.4 + p * 1.2, to.z + Math.sin(a) * r);
          o.scale.setScalar(Math.sin(p * Math.PI));
        });
      },
    });
  }
}

import * as THREE from "three";

// Each wing pivots at the thorax, with a separate forewing and hindwing contour.
export function butterfly() {
  const root = new THREE.Group();
  const black = new THREE.MeshStandardMaterial({
    color: 0x221c11,
    side: THREE.DoubleSide,
    roughness: 0.74,
  });
  const amber = new THREE.MeshStandardMaterial({
    color: 0xffae38,
    emissive: 0x633208,
    side: THREE.DoubleSide,
  });
  const white = new THREE.MeshBasicMaterial({
    color: 0xfff1c2,
    side: THREE.DoubleSide,
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), black);
  body.scale.set(1, 7, 1);
  root.add(body);
  const wing = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.16);
  shape.bezierCurveTo(0.25, 0.67, 1.34, 1.04, 1.13, 0.63);
  shape.bezierCurveTo(1, 0.21, 0.93, -0.01, 0.67, -0.1);
  shape.bezierCurveTo(1, -0.31, 0.65, -0.69, 0.39, -0.61);
  shape.bezierCurveTo(0.12, -0.54, 0.04, -0.27, 0, 0.16);
  const edge = new THREE.Mesh(new THREE.ShapeGeometry(shape, 14), black);
  wing.add(edge);
  const inner = new THREE.Mesh(edge.geometry, amber);
  inner.scale.set(0.83, 0.82, 1);
  inner.position.set(0.02, 0.005, 0.008);
  wing.add(inner);
  const dot = new THREE.CircleGeometry(0.025, 10);
  for (let i = 0; i < 8; i++) {
    const spot = new THREE.Mesh(dot, white);
    spot.position.set(1.075 - 0.044 * i, 0.7 - 0.092 * i, 0.017);
    wing.add(spot);
  }
  for (const [x, y] of [
    [0.87, 0.62],
    [0.83, 0.35],
    [0.73, 0.12],
    [0.59, -0.07],
    [0.6, -0.34],
    [0.39, -0.46],
  ]) {
    const vein = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.hypot(x, y - 0.07), 0.017),
      black,
    );
    vein.rotation.z = Math.atan2(y - 0.07, x);
    vein.position.set(x / 2, (y + 0.07) / 2, 0.019);
    wing.add(vein);
  }
  for (const side of [-1, 1]) {
    const feeler = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.012, 0.28, 5),
      black,
    );
    feeler.position.set(side * 0.064, 0.5, 0);
    feeler.rotation.z = -side * 0.4;
    root.add(feeler);
  }
  const left = wing.clone();
  left.scale.x = -1;
  root.add(left, wing);
  return {
    root,
    fly(t: number, scroll: number, x: number, y: number, aspect: number) {
      const phase = t * 0.57;
      const span = aspect < 1 ? 0.72 : 0.5;
      root.position.set(
        (span + 0.18 * Math.sin(phase) + 0.09 * (x - 0.5)) * aspect,
        -0.15 +
          0.33 * Math.sin(phase * 1.6) +
          0.065 * Math.sin(t * 2.7) +
          0.1 * (y - 0.5) +
          scroll * 1.65,
        0.4 * Math.cos(phase),
      );
      root.rotation.set(
        0.42 + 0.32 * Math.cos(t),
        0.46 * Math.sin(phase * 1.7),
        0.85 * Math.cos(phase) + 0.24 * Math.sin(t * 2),
      );
      wing.rotation.y = 0.4 + 0.85 * Math.sin(t * 18 + 0.8 * Math.cos(t * 3));
      left.rotation.y = -wing.rotation.y;
      root.scale.setScalar(0.039 + 0.009 * Math.sin(t * 0.8));
    },
    dispose() {
      root.traverse((m) => {
        if (m instanceof THREE.Mesh) m.geometry.dispose();
      });
      black.dispose();
      amber.dispose();
      white.dispose();
    },
  };
}

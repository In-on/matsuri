// 夏の夜空（グラデーション・星・月）
import * as THREE from 'three';

export const MOON_DIR = new THREE.Vector3(-0.45, 0.55, -0.7).normalize();

export function buildSky(scene) {
  const group = new THREE.Group();
  group.name = 'sky';
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(0x02030a) },
      mid: { value: new THREE.Color(0x0b1030) },
      hor: { value: new THREE.Color(0x2a1c30) },
      glow: { value: new THREE.Color(0x5a2a18) },
      moonDir: { value: MOON_DIR },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, mid, hor, glow, moonDir; varying vec3 vP;
      void main(){
        float h = vP.y;
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.22, h));
        c = mix(c, top, smoothstep(0.22, 0.85, h));
        c += glow * exp(-max(h, 0.0) * 9.0) * 0.6;   // 祭りの灯りで低空がほんのり明るい
        float m = dot(normalize(vP), moonDir);
        c += vec3(0.32, 0.38, 0.55) * pow(max(m, 0.0), 60.0) * 0.5;   // 月のまわりの光
        c += vec3(0.5, 0.55, 0.7) * pow(max(m, 0.0), 900.0);
        c = mix(c, vec3(2.2, 2.1, 1.85), smoothstep(0.99955, 0.9997, m)); // 月
        if (h < 0.0) c = hor * 0.5;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), mat));

  const N = 2200, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2;
    const y = Math.abs(u) * 0.95 + 0.05, r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * r * 380, y * 380, Math.sin(a) * r * 380], i * 3);
    const b = 0.3 + Math.random() ** 3 * 1.4;
    col.set([b, b * (0.9 + Math.random() * 0.1), b * (0.85 + Math.random() * 0.2)], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  group.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, depthWrite: false })));

  scene.add(group);
  return group;
}

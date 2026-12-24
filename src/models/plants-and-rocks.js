// Trees, plants, rocks, clouds and ore crystals.
import * as THREE from "three";
import { Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  ball,
  lathe,
  roundedCylinder,
  tube,
  boulder,
  Kit,
} from "../graphics/shapes.js";
import { SOLID_CORNER } from "../graphics/surfaces.js";
import { seededRandom } from "../maths.js";

const segmentsFor = (segments, detail) =>
  Math.max(6, Math.round(segments * detail)); // segments at a given level of detail
// Covers round clumps with cards showing a cluster of leaves. Each clump is [x, y, z, radius, squash].
function withLeaves(kit, clumps, count, size, color, random) {
  const solid = kit.madeOf("plain");
  // a dark middle, so you can't see straight through
  for (const [x, y, z, radius, squash = 0.9] of clumps)
    solid.add(ball(radius * 0.8, 1, squash, 1, 7), 0x2c3a16, x, y, z);
  const wood = solid.geometry(),
    corner = new Float32Array(wood.attributes.position.count * 2).map(
      (_, i) => SOLID_CORNER[i % 2],
    );
  wood.setAttribute("uv", new THREE.BufferAttribute(corner, 2));

  const cards = [],
    outward = new Vector3(),
    front = new Vector3(0, 0, 1),
    area = clumps.reduce((sum, clump) => sum + clump[3] ** 2, 0);
  for (const [x, y, z, radius, squash = 0.9] of clumps)
    for (let i = 0; i < (count * radius ** 2) / area; i++) {
      outward
        .set(random() * 2 - 1, random() * 1.7 - 0.6, random() * 2 - 1)
        .normalize();
      const card = new THREE.PlaneGeometry(1, 1),
        cardSize = size * (0.7 + random() * 0.6),
        spin = new THREE.Quaternion().setFromAxisAngle(front, random() * 6.28),
        lean = new Vector3(random() - 0.5, random() - 0.3, random() - 0.5)
          .multiplyScalar(0.9)
          .add(outward)
          .normalize(),
        depth = radius * (0.85 + random() * 0.2);
      card.applyMatrix4(
        new THREE.Matrix4().compose(
          new Vector3(
            x + outward.x * depth,
            y + outward.y * depth * squash,
            z + outward.z * depth,
          ),
          new THREE.Quaternion().setFromUnitVectors(front, lean).multiply(spin),
          new Vector3(cardSize, cardSize, cardSize),
        ),
      );
      // keep clear of the picture's edge, where the solid corner is
      const corners = card.attributes.uv;
      for (let j = 0; j < corners.count; j++)
        corners.setXY(
          j,
          0.05 + corners.getX(j) * 0.9,
          0.05 + corners.getY(j) * 0.9,
        );
      const flat = card.toNonIndexed(),
        points = flat.attributes.position.count,
        shade = new THREE.Color(color).multiplyScalar(0.7 + random() * 0.5),
        fill = (values) =>
          new THREE.BufferAttribute(
            new Float32Array(points * 3).map((_, j) => values[j % 3]),
            3,
          );
      // light the whole card as part of the round clump
      flat.setAttribute("normal", fill(outward.toArray()));
      flat.setAttribute("smoothNormal", fill(outward.toArray()));
      flat.setAttribute("color", fill(shade.toArray()));
      flat.setAttribute(
        "surface",
        new THREE.BufferAttribute(new Float32Array(points), 1),
      );
      cards.push(flat);
    }
  return mergeGeometries([wood, ...cards]);
}
// The boulders that make up a rock. They are also what you bump into.
export function rockLumps(detail = 1) {
  const random = seededRandom(34),
    faces = detail === 1 ? 2 : 1;
  return [
    [0, 0.3, 0, 0.95, 0x9c948c],
    [0.8, 0.15, 0.25, 0.55, 0x877f78],
    [-0.75, 0.1, 0.4, 0.4, 0xa89f94],
  ].map(([x, y, z, radius, color]) => ({
    geometry: boulder(radius, random, faces).scale(1.15, 0.85, 1),
    color,
    centre: [x, y, z],
  }));
}

export const scenery = {
  tree(detail = 1) {
    const kit = new Kit("wood"),
      random = seededRandom(31);
    kit.add(
      lathe(
        [
          [0, 0],
          [0.46, 0],
          [0.24, 0.45],
          [0.19, 1.6],
          [0.24, 2.5],
          [0, 2.5],
        ],
        segmentsFor(9, detail),
      ),
      0x8a5a38,
    );
    // branches
    for (let i = 0; i < 4; i++) {
      const angle = i * 1.7 + 0.4;
      kit.add(
        tube(
          [
            [0, 1.5 + i * 0.16, 0],
            [Math.cos(angle) * 0.45, 2.1 + i * 0.1, Math.sin(angle) * 0.45],
            [Math.cos(angle) * 0.8, 2.7, Math.sin(angle) * 0.8],
          ],
          0.075,
          segmentsFor(6, detail),
        ),
        0x8a5a38,
      );
    }
    const crown = [
      [0, 3.1, 0, 1.2],
      [0.95, 2.75, 0.25, 0.8],
      [-0.85, 2.85, -0.3, 0.85],
      [0.1, 2.7, -0.95, 0.75],
      [-0.2, 2.65, 0.95, 0.8],
      [0.2, 4.05, 0.1, 0.85],
    ];
    return withLeaves(
      kit,
      crown,
      330 * detail ** 2,
      0.92 / detail ** 0.7,
      0xa9b83c,
      random,
    );
  },
  pine(detail = 1) {
    const kit = new Kit("wood"),
      random = seededRandom(32);
    kit.add(
      roundedCylinder(0.2, 2.2, 0.12, 0.03, segmentsFor(9, detail)),
      0x7a4a2c,
    );
    const crown = [];
    for (let i = 0; i < 9; i++) {
      const height = i / 8;
      crown.push([0, 1.2 + height * 2.7, 0, 1.15 * (1 - height) + 0.14, 0.42]);
    }
    return withLeaves(
      kit,
      crown,
      250 * detail ** 2,
      0.78 / detail ** 0.7,
      0x6f9a52,
      random,
    );
  },
  palm(detail = 1) {
    const kit = new Kit();
    kit.add(
      tube(
        [
          [0, 0, 0],
          [0.2, 1.2, 0],
          [0.6, 2.4, 0],
          [1.2, 3.4, 0],
        ],
        0.17,
        segmentsFor(12, detail),
      ),
      0xc08a52,
    );
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * 6.283,
        cosAngle = Math.cos(angle),
        sinAngle = Math.sin(angle);
      for (let j = 1; j < 5; j++) {
        const along = j / 4;
        kit.add(
          ball(
            0.34 * (1.15 - along * 0.6),
            1.5,
            0.3,
            0.9,
            segmentsFor(9, detail),
          ),
          j % 2 ? 0x35b04f : 0x46c75c,
          1.2 + cosAngle * along * 1.7,
          3.55 + 0.35 * Math.sin(along * 2.2) - along * along * 0.9,
          sinAngle * along * 1.7,
          0,
          -angle,
          -along * 0.7,
        );
      }
    }
    for (const [x, z] of [
      [0.15, 0.1],
      [-0.15, 0.12],
      [0, -0.17],
    ])
      kit.add(
        ball(0.16, 1, 1, 1, segmentsFor(10, detail)),
        0x7d4a26,
        1.2 + x,
        3.3,
        z,
      );
    return kit.geometry();
  },
  bush(detail = 1) {
    const kit = new Kit("cloth"),
      random = seededRandom(33);
    for (let i = 0; i < 6; i++)
      kit.add(
        ball(0.06, 1, 1, 1, 6),
        0xc23b2c,
        Math.cos(i * 1.9) * 0.6,
        0.5 + (i % 3) * 0.14,
        Math.sin(i * 1.9) * 0.55,
      );
    const crown = [
      [0, 0.35, 0, 0.55],
      [0.5, 0.25, 0.1, 0.4],
      [-0.45, 0.25, 0.15, 0.42],
      [0.05, 0.25, 0.45, 0.38],
    ];
    return withLeaves(
      kit,
      crown,
      90 * detail ** 2,
      0.62 / detail ** 0.7,
      0x9fb040,
      random,
    );
  },
  rock(detail = 1) {
    const kit = new Kit("stone");
    for (const { geometry, color, centre } of rockLumps(detail))
      kit.add(geometry, color, ...centre);
    return kit.geometry();
  },
  flower(detail = 1) {
    const kit = new Kit("plain");
    for (const [x, z, height, color] of [
      [0, 0, 0.42, 0xffffff],
      [0.24, 0.1, 0.32, 0xffc933],
      [-0.15, 0.2, 0.36, 0xff7ab8],
    ]) {
      kit.add(
        new THREE.CylinderGeometry(0.02, 0.022, height, 5, 1, true).translate(
          0,
          height / 2,
          0,
        ),
        0x3f9a35,
        x,
        0,
        z,
      );
      for (let i = 0; i < 5; i++)
        kit.add(
          new THREE.OctahedronGeometry(0.078).scale(1, 0.4, 1),
          color,
          x + Math.cos(i * 1.257) * 0.085,
          height,
          z + Math.sin(i * 1.257) * 0.085,
        );
      kit.add(
        new THREE.OctahedronGeometry(0.06),
        0xff9a2e,
        x,
        height + 0.02,
        z,
      );
    }
    return kit.geometry();
  },
  // clumps of flat, curved grass blades
  tuft(detail = 1, blades = 6) {
    const kit = new Kit("plain");
    for (let i = 0; i < blades; i++) {
      const angle = (i / blades) * 6.283,
        height = 0.3 + (i % 3) * 0.09,
        // two sides make a flat blade that can be seen from both front and back
        blade = new THREE.ConeGeometry(0.045, height, 2, 2, true),
        positions = blade.attributes.position;
      for (let j = 0; j < positions.count; j++) {
        const along = (positions.getY(j) + height / 2) / height;
        positions.setXYZ(
          j,
          positions.getX(j) + along * along * 0.16,
          positions.getY(j) + height / 2,
          positions.getZ(j),
        );
      }
      const normals = blade.attributes.normal;
      for (let j = 0; j < normals.count; j++) normals.setXYZ(j, 0, 1, 0);
      kit.add(
        blade,
        i % 2 ? 0x6d8a2c : 0x88a03a,
        Math.cos(angle) * 0.07,
        0,
        Math.sin(angle) * 0.07,
        0,
        -angle,
      );
    }
    return kit.geometry();
  },
  grass(detail = 1) {
    return scenery.tuft(detail, 5);
  },
  cloud(detail = 1) {
    const kit = new Kit("plain");
    for (const [x, y, z, radius] of [
      [0, 0, 0, 1],
      [1.05, -0.12, 0.1, 0.75],
      [-1.05, -0.1, 0, 0.8],
      [0.45, 0.42, -0.1, 0.72],
      [-0.4, 0.38, 0.15, 0.66],
      [1.75, -0.3, 0, 0.42],
      [-1.8, -0.3, 0, 0.45],
    ])
      kit.add(
        ball(radius, 1, 0.8, 0.9, segmentsFor(20, detail)),
        0xffffff,
        x,
        y,
        z,
      );
    return kit.geometry();
  },
};

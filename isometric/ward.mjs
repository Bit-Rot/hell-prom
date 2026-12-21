import { parts, placements } from './ward-data.mjs';
import { projectedModel, projectedTextures } from './projected.mjs';

const shadows = {
  Bed: [1.67, 0.97],
  Cabinet: [0.79, 0.69],
  Rock: [0.27, 0.23],
  Cotton: [0.48, 0.26],
  Reeds: [0.43, 0.24],
  Bloom: [0.49, 0.26],
};

export const ward = {
  folder: 'ward',
  title: 'The Still Ward',
  placements,
  shadows,
  parts: parts.map((p) =>
    p.map === 'rim'
      ? {
          ...p,
          rim: {
            top: 'Salt bank',
            stone: [0.05, 0.133, 0.9, 0.208],
            thickness: 0.43,
            alongX: false,
          },
        }
      : p
  ),
  pins: { medicine: ['Medicine', 0.44, 1.1, 0.05] },
};
export const wardTextures = () => projectedTextures(ward);
export const wardModel = (textures, options) => projectedModel(ward, textures, options);

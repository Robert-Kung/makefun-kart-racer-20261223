// The shared surfaces. Parts bring their own colour as vertex colours, so four cover nearly everything.
import * as THREE from 'three';

const coloured = { vertexColors: true };

export const matte = new THREE.MeshStandardMaterial({ ...coloured, roughness: 0.86, envMapIntensity: 0.45 });
export const satin = new THREE.MeshStandardMaterial({ ...coloured, roughness: 0.5, envMapIntensity: 0.6 });
export const gloss = new THREE.MeshPhysicalMaterial({ ...coloured, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 0.8 });
export const metal = new THREE.MeshStandardMaterial({ ...coloured, metalness: 1, roughness: 0.24, envMapIntensity: 1.25 });

export const printed = (map, options) => new THREE.MeshStandardMaterial({ map, roughness: 0.68, envMapIntensity: 0.5, ...options });

/** Clear film laid on another surface: words, shadows and light that must never fight it for depth. */
export const laid = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 };
export const film = (map, options) => new THREE.MeshStandardMaterial({ map, ...laid, roughness: 0.8, envMapIntensity: 0.4, ...options });

/** Unlit light in its exact colour. It covers rather than adds: added light would vanish on white paper. */
export const light = (map, options) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false, ...options });

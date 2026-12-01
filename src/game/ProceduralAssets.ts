import * as THREE from 'three';
import { SignKind } from './types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);

  // Base dark asphalt
  ctx.fillStyle = '#252930';
  ctx.fillRect(0, 0, 512, 512);

  // Aggregate grain & worn tire tracks
  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 28 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire-wear bands on both lanes
  const drawWear = (cx: number) => {
    const grad = ctx.createLinearGradient(cx - 32, 0, cx + 32, 0);
    grad.addColorStop(0, 'rgba(14, 16, 20, 0)');
    grad.addColorStop(0.5, 'rgba(12, 14, 18, 0.35)');
    grad.addColorStop(1, 'rgba(14, 16, 20, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 32, 0, 64, 512);
  };
  drawWear(125);
  drawWear(195);
  drawWear(317);
  drawWear(387);

  // White shoulder edge lines
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(26, 0, 10, 512);
  ctx.fillRect(476, 0, 10, 512);

  // Yellow center dashed/double line (Brazilian BR highway)
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(247, 0, 7, 512);
  // Dashed second line
  for (let y = 16; y < 512; y += 96) {
    ctx.fillRect(259, y, 7, 56);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTerrainTexture(
  biome: 'serra' | 'cerrado' | 'litoral',
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);

  if (biome === 'serra') {
    ctx.fillStyle = '#243B24';
  } else if (biome === 'cerrado') {
    ctx.fillStyle = '#6B4226';
  } else {
    ctx.fillStyle = '#36532D';
  }
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const size = 2 + Math.random() * 6;
    if (biome === 'serra') {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(30, 58, 30, 0.45)' : 'rgba(54, 83, 45, 0.4)';
    } else if (biome === 'cerrado') {
      ctx.fillStyle = Math.random() > 0.4 ? 'rgba(138, 90, 43, 0.45)' : 'rgba(101, 117, 47, 0.35)';
    } else {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(194, 178, 128, 0.35)' : 'rgba(46, 82, 42, 0.4)';
    }
    ctx.fillRect(x, y, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 120);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createReflectiveBumperTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#DC2626';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 48, 64);
    ctx.lineTo(x + 24, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createMercosulPlateTexture(plateText: string, maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 96);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 92);

  // Mercosul blue top bar
  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(4, 4, 248, 22);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BRASIL', 128, 20);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(plateText, 128, 72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSignTexture(
  kind: SignKind,
  maxAnisotropy: number,
  label?: string,
  subLabel?: string
): THREE.CanvasTexture {
  const isWide = kind === 'highway_info' || kind === 'radar_ahead' || kind === 'toll_ahead' || kind === 'fuel_ahead';
  const [canvas, ctx] = makeCanvas(isWide ? 512 : 256, isWide ? 256 : 256);

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (kind.startsWith('speed_')) {
    const speed = kind.replace('speed_', '');
    // Circular R-19 regulation sign
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(128, 128, 120, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.arc(128, 128, 102, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = `bold ${speed.length >= 3 ? 78 : 94}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(speed, 128, 114);

    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('km/h', 128, 178);
  } else if (kind === 'no_overtake') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(128, 128, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(128, 128, 102, 0, Math.PI * 2);
    ctx.stroke();

    // Two cars
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(68, 94, 46, 62);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(142, 94, 46, 62);

    // Diagonal slash
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(54, 54);
    ctx.lineTo(202, 202);
    ctx.stroke();
  } else if (
    kind === 'curve_right' ||
    kind === 'curve_left' ||
    kind === 'steep_hill' ||
    kind === 'roadworks' ||
    kind === 'slippery'
  ) {
    // Yellow diamond warning sign (Advertência CTB)
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-84, -84, 168, 168);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 10;
    ctx.strokeRect(-76, -76, 152, 152);
    ctx.restore();

    ctx.strokeStyle = '#0F172A';
    ctx.fillStyle = '#0F172A';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (kind === 'curve_right' || kind === 'curve_left') {
      const dir = kind === 'curve_right' ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(128 - dir * 18, 184);
      ctx.lineTo(128 - dir * 18, 126);
      ctx.quadraticCurveTo(128 - dir * 18, 86, 128 + dir * 32, 86);
      ctx.stroke();
      // Arrowhead
      ctx.beginPath();
      ctx.moveTo(128 + dir * 48, 86);
      ctx.lineTo(128 + dir * 20, 66);
      ctx.lineTo(128 + dir * 20, 106);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'steep_hill') {
      // Slope triangle
      ctx.beginPath();
      ctx.moveTo(64, 166);
      ctx.lineTo(192, 166);
      ctx.lineTo(64, 108);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DECLIVE', 132, 92);
    } else if (kind === 'roadworks') {
      // Cone / worker triangle icon
      ctx.beginPath();
      ctx.moveTo(128, 72);
      ctx.lineTo(176, 174);
      ctx.lineTo(80, 174);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.font = 'bold 48px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 128, 162);
    } else if (kind === 'slippery') {
      ctx.beginPath();
      ctx.moveTo(92, 120);
      ctx.bezierCurveTo(136, 134, 86, 158, 132, 182);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(148, 120);
      ctx.bezierCurveTo(192, 134, 142, 158, 188, 182);
      ctx.stroke();
      ctx.fillRect(102, 74, 52, 34);
    }
  } else if (kind === 'radar_ahead') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(8, 8, 496, 240);
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 14;
    ctx.strokeRect(14, 14, 484, 228);

    ctx.fillStyle = '#DC2626';
    ctx.fillRect(14, 14, 484, 68);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FISCALIZAÇÃO ELETRÔNICA', 256, 60);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText(label || 'RADAR 80 km/h', 256, 154);

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(subLabel || 'A 250 METROS', 256, 212);
  } else if (kind === 'toll_ahead') {
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(8, 8, 496, 240);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 18, 476, 220);

    ctx.fillStyle = '#FACC15';
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PEDÁGIO À FRENTE', 256, 108);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(subLabel || 'SEM PARAR / CABINE', 256, 178);
  } else if (kind === 'fuel_ahead') {
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(8, 8, 496, 240);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 18, 476, 220);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('POSTO DE SERVIÇOS', 256, 108);
    ctx.fillStyle = '#FACC15';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(subLabel || 'DIESEL S-10 · RESTAURANTE', 256, 178);
  } else {
    // Highway info green board (BR)
    ctx.fillStyle = '#14532D';
    ctx.fillRect(8, 8, 496, 240);
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 18, 476, 220);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label || 'RODOVIA FEDERAL', 256, 105);
    ctx.fillStyle = '#FACC15';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(subLabel || 'SIGA COM SEGURANÇA', 256, 176);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

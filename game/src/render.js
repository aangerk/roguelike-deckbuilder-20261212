// All drawing, on one 1280x720 logical canvas. The renderer also reports
// the clickable regions it just drew, so mouse handling in main.js never has
// to guess where a button was. Art is drawn with canvas paths only: no
// external images, fonts or sounds, and no network request of any kind.

import { FLOORS, POTIONS } from './engine.js';
import { cardDef, describe, displayName, statsOf } from './cards.js';
import { intentOf } from './enemies.js';

export const W = 1280;
export const H = 720;

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const NODE_LABEL = { battle: 'Battle', elite: 'Elite', rest: 'Rest', shop: 'Shop', event: 'Event', boss: 'WARDEN' };
const NODE_ICON = { battle: '⚔', elite: '★', rest: '✿', shop: '◉', event: '?', boss: '♛' };

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function wrap(ctx, text, x, y, maxW, lineH, align = 'left') {
  const prevAlign = ctx.textAlign;
  ctx.textAlign = align;
  const words = String(text).split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy);
      yy += lineH;
      line = word;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
  ctx.textAlign = prevAlign;
  return yy + lineH;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let regions = [];

  function region(x, y, w, h, action, hoverId) {
    regions.push({ x, y, w, h, action, hoverId: hoverId || JSON.stringify(action) });
  }

  function isHover(r, ui) {
    return ui && ui.hoverId === r.hoverId;
  }

  function button(x, y, w, h, label, action, ui, opts = {}) {
    const r = { x, y, w, h, action, hoverId: JSON.stringify(action) };
    regions.push(r);
    const hov = isHover(r, ui);
    ctx.save();
    rr(ctx, x, y, w, h, 10);
    ctx.fillStyle = opts.disabled ? '#22303a' : hov ? '#2f6f6a' : opts.primary ? '#1f5f5a' : '#26424a';
    ctx.fill();
    ctx.lineWidth = hov ? 3 : 2;
    ctx.strokeStyle = opts.disabled ? '#3a4a55' : hov ? '#ffd98a' : '#4d7a80';
    ctx.stroke();
    ctx.fillStyle = opts.disabled ? '#7d8b95' : '#eef6f2';
    ctx.font = `700 ${opts.fontSize || 17}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.restore();
  }

  function panel(x, y, w, h, fill = '#12262fee') {
    ctx.save();
    rr(ctx, x, y, w, h, 14);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#3d6b73';
    ctx.stroke();
    ctx.restore();
  }

  function hpBar(x, y, w, hp, maxHp, label) {
    const frac = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    ctx.save();
    rr(ctx, x, y, w, 18, 9);
    ctx.fillStyle = '#2a1518';
    ctx.fill();
    rr(ctx, x, y, Math.max(10, w * frac), 18, 9);
    ctx.fillStyle = frac > 0.35 ? '#c94f42' : '#e5484d';
    ctx.fill();
    ctx.strokeStyle = '#0b1418';
    ctx.lineWidth = 1;
    rr(ctx, x, y, w, 18, 9);
    ctx.stroke();
    ctx.fillStyle = '#fff4e0';
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${label} ${Math.max(0, hp)} / ${maxHp}`, x + w / 2, y + 10);
    ctx.restore();
  }

  function chip(x, y, text, color) {
    ctx.save();
    ctx.font = `700 12px ${FONT}`;
    const w = ctx.measureText(text).width + 16;
    rr(ctx, x, y, w, 20, 10);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = '#0d1a1f';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + 8, y + 11);
    ctx.restore();
    return w + 6;
  }

  function drawIcon(ctx2, icon, cx, cy, s, color) {
    ctx2.save();
    ctx2.strokeStyle = color;
    ctx2.fillStyle = color;
    ctx2.lineWidth = Math.max(2, s / 7);
    ctx2.lineCap = 'round';
    ctx2.translate(cx, cy);
    const u = s / 2;
    if (icon === 'sword' || icon === 'dagger') {
      ctx2.beginPath(); ctx2.moveTo(-u * 0.7, u * 0.7); ctx2.lineTo(u * 0.55, -u * 0.55); ctx2.stroke();
      ctx2.beginPath(); ctx2.moveTo(-u * 0.45, u * 0.2); ctx2.lineTo(u * 0.2, u * 0.85); ctx2.stroke();
      ctx2.beginPath(); ctx2.moveTo(u * 0.55, -u * 0.55); ctx2.lineTo(u * 0.85, -u * 0.85); ctx2.stroke();
    } else if (icon === 'shield' || icon === 'bark') {
      ctx2.beginPath();
      ctx2.moveTo(0, -u * 0.9); ctx2.lineTo(u * 0.8, -u * 0.55); ctx2.lineTo(u * 0.8, u * 0.25);
      ctx2.quadraticCurveTo(u * 0.8, u * 0.8, 0, u); ctx2.quadraticCurveTo(-u * 0.8, u * 0.8, -u * 0.8, u * 0.25);
      ctx2.lineTo(-u * 0.8, -u * 0.55); ctx2.closePath(); ctx2.stroke();
      if (icon === 'bark') { ctx2.beginPath(); ctx2.moveTo(0, -u * 0.6); ctx2.lineTo(0, u * 0.7); ctx2.stroke(); }
    } else if (icon === 'flame' || icon === 'flare' || icon === 'sun') {
      ctx2.beginPath();
      ctx2.moveTo(0, -u);
      ctx2.bezierCurveTo(u * 0.85, -u * 0.25, u * 0.7, u * 0.55, 0, u * 0.85);
      ctx2.bezierCurveTo(-u * 0.7, u * 0.55, -u * 0.85, -u * 0.25, 0, -u);
      ctx2.fill();
      if (icon === 'flare') for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        ctx2.beginPath(); ctx2.moveTo(Math.cos(a) * u * 0.95, Math.sin(a) * u * 0.95);
        ctx2.lineTo(Math.cos(a) * u * 1.35, Math.sin(a) * u * 1.35); ctx2.stroke();
      }
    } else if (icon === 'spark') {
      ctx2.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        const rad = i % 2 ? u * 0.35 : u;
        const px = Math.cos(a) * rad; const py = Math.sin(a) * rad;
        if (i === 0) ctx2.moveTo(px, py); else ctx2.lineTo(px, py);
      }
      ctx2.closePath(); ctx2.fill();
    } else if (icon === 'fangs') {
      for (const dx of [-u * 0.5, u * 0.5]) {
        ctx2.beginPath(); ctx2.moveTo(dx - u * 0.3, -u * 0.8); ctx2.lineTo(dx + u * 0.3, -u * 0.8); ctx2.lineTo(dx, u * 0.8); ctx2.closePath(); ctx2.fill();
      }
    } else if (icon === 'leaf') {
      ctx2.beginPath(); ctx2.moveTo(-u * 0.8, u * 0.8);
      ctx2.bezierCurveTo(-u * 0.8, -u * 0.6, u * 0.3, -u, u * 0.85, -u * 0.85);
      ctx2.bezierCurveTo(u * 0.85, u * 0.3, u * 0.2, u * 0.85, -u * 0.8, u * 0.8);
      ctx2.fill();
    } else if (icon === 'banner') {
      ctx2.beginPath(); ctx2.moveTo(-u * 0.5, -u); ctx2.lineTo(-u * 0.5, u); ctx2.stroke();
      ctx2.beginPath(); ctx2.moveTo(-u * 0.5, -u * 0.9); ctx2.lineTo(u * 0.9, -u * 0.55); ctx2.lineTo(-u * 0.5, -u * 0.15); ctx2.closePath(); ctx2.fill();
    } else if (icon === 'drop') {
      ctx2.beginPath(); ctx2.moveTo(0, -u);
      ctx2.bezierCurveTo(u * 0.8, u * 0.1, u * 0.65, u * 0.8, 0, u * 0.8);
      ctx2.bezierCurveTo(-u * 0.65, u * 0.8, -u * 0.8, u * 0.1, 0, -u);
      ctx2.stroke();
    } else if (icon === 'dart') {
      ctx2.beginPath(); ctx2.moveTo(-u * 0.8, u * 0.8); ctx2.lineTo(u * 0.7, -u * 0.7); ctx2.stroke();
      ctx2.beginPath(); ctx2.moveTo(u * 0.7, -u * 0.7); ctx2.lineTo(u * 0.35, -u * 0.75); ctx2.lineTo(u * 0.75, -u * 0.35); ctx2.closePath(); ctx2.fill();
    } else if (icon === 'rain') {
      ctx2.beginPath(); ctx2.arc(-u * 0.25, -u * 0.35, u * 0.5, Math.PI, 0); ctx2.stroke();
      for (const dx of [-0.6, -0.2, 0.2, 0.6]) { ctx2.beginPath(); ctx2.moveTo(dx * u, u * 0.05); ctx2.lineTo(dx * u - u * 0.2, u * 0.55); ctx2.stroke(); }
    } else if (icon === 'heart') {
      ctx2.beginPath();
      ctx2.moveTo(0, u * 0.85);
      ctx2.bezierCurveTo(-u * 1.1, u * 0.1, -u * 0.55, -u * 0.9, 0, -u * 0.35);
      ctx2.bezierCurveTo(u * 0.55, -u * 0.9, u * 1.1, u * 0.1, 0, u * 0.85);
      ctx2.fill();
    } else if (icon === 'dawn') {
      ctx2.beginPath(); ctx2.arc(0, u * 0.35, u * 0.62, Math.PI, 0); ctx2.stroke();
      for (let i = 0; i <= 4; i += 1) {
        const a = Math.PI + (i / 4) * Math.PI;
        ctx2.beginPath(); ctx2.moveTo(Math.cos(a) * u * 0.75, u * 0.35 + Math.sin(a) * u * 0.75);
        ctx2.lineTo(Math.cos(a) * u * 1.05, u * 0.35 + Math.sin(a) * u * 1.05); ctx2.stroke();
      }
      ctx2.beginPath(); ctx2.moveTo(-u, u * 0.45); ctx2.lineTo(u, u * 0.45); ctx2.stroke();
    } else if (icon === 'lantern') {
      rr(ctx2, -u * 0.55, -u * 0.8, u * 1.1, u * 1.6, u * 0.25); ctx2.stroke();
      ctx2.beginPath(); ctx2.moveTo(0, -u * 1.05); ctx2.lineTo(0, -u * 0.8); ctx2.stroke();
      ctx2.beginPath(); ctx2.moveTo(0, -u * 0.45); ctx2.quadraticCurveTo(u * 0.4, u * 0.1, 0, u * 0.55);
      ctx2.quadraticCurveTo(-u * 0.4, u * 0.1, 0, -u * 0.45); ctx2.fill();
    } else if (icon === 'hands') {
      for (const dx of [-u * 0.45, u * 0.45]) {
        ctx2.beginPath(); ctx2.arc(dx, -u * 0.1, u * 0.42, 0, Math.PI * 2); ctx2.stroke();
      }
      ctx2.beginPath(); ctx2.moveTo(-u * 0.9, u * 0.7); ctx2.lineTo(u * 0.9, u * 0.7); ctx2.stroke();
    } else if (icon === 'wind') {
      for (const dy of [-u * 0.45, 0, u * 0.45]) {
        ctx2.beginPath(); ctx2.moveTo(-u, dy);
        ctx2.bezierCurveTo(-u * 0.2, dy - u * 0.35, u * 0.3, dy + u * 0.35, u * 0.85, dy);
        ctx2.stroke();
      }
    } else {
      ctx2.beginPath(); ctx2.arc(0, 0, u * 0.7, 0, Math.PI * 2); ctx2.stroke();
    }
    ctx2.restore();
  }

  function cardColors(stats) {
    if (stats.rarity === 'rare') return { border: '#e8b34b', tint: '#3a2c14' };
    if (stats.rarity === 'uncommon') return { border: '#3fbfae', tint: '#12333a' };
    return { border: '#7d99a8', tint: '#1c3038' };
  }

  function drawCardShape(x, y, w, h, card, opts = {}) {
    const stats = statsOf(card);
    const def = cardDef(card.defId);
    const cols = cardColors(stats);
    ctx.save();
    rr(ctx, x, y, w, h, 12);
    ctx.fillStyle = opts.disabled ? '#18242c' : cols.tint;
    ctx.fill();
    ctx.lineWidth = opts.selected ? 4 : 2.5;
    ctx.strokeStyle = opts.selected ? '#ffd98a' : cols.border;
    ctx.stroke();
    // cost orb
    ctx.beginPath();
    ctx.arc(x + 20, y + 22, 15, 0, Math.PI * 2);
    ctx.fillStyle = opts.disabled ? '#33424c' : '#e8b34b';
    ctx.fill();
    ctx.strokeStyle = '#0d1a1f';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#1a1206';
    ctx.font = `800 ${w < 130 ? 15 : 18}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(stats.cost), x + 20, y + 23);
    // name
    ctx.fillStyle = opts.disabled ? '#8b9aa4' : '#f2f7f4';
    ctx.font = `800 ${w < 130 ? 13 : 16}px ${FONT}`;
    ctx.fillText(displayName(card), x + w / 2 + 8, y + 22);
    // art box
    rr(ctx, x + 12, y + 42, w - 24, h * 0.4, 8);
    ctx.fillStyle = stats.type === 'attack' ? '#47222a' : stats.type === 'power' ? '#33254a' : '#1d3a3f';
    ctx.fill();
    ctx.strokeStyle = '#0d1a1f';
    ctx.lineWidth = 1;
    ctx.stroke();
    drawIcon(ctx, def.icon, x + w / 2, y + 42 + (h * 0.4) / 2, Math.min(64, h * 0.28), opts.disabled ? '#6d7f8a' : '#ffd98a');
    // type line
    ctx.fillStyle = '#9fc3bd';
    ctx.font = `700 ${w < 130 ? 10 : 12}px ${FONT}`;
    ctx.fillText(`${stats.type.toUpperCase()} · ${stats.rarity === 'starter' ? 'basic' : stats.rarity}`, x + w / 2, y + 48 + h * 0.4);
    // rules text
    ctx.fillStyle = opts.disabled ? '#7d8b95' : '#e8f1ec';
    ctx.font = `${w < 130 ? 12 : 14}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    wrap(ctx, describe(stats), x + w / 2, y + 56 + h * 0.4, w - 20, w < 130 ? 15 : 18, 'center');
    ctx.restore();
  }

  function drawEnemyFigure(kind, cx, cy, s) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineCap = 'round';
    const u = s;
    if (kind === 'imp') {
      ctx.fillStyle = '#e07b39';
      ctx.beginPath(); ctx.ellipse(0, 0, u * 0.55, u * 0.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-u * 0.4, -u * 0.55); ctx.lineTo(-u * 0.75, -u * 1.05); ctx.lineTo(-u * 0.1, -u * 0.7); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(u * 0.4, -u * 0.55); ctx.lineTo(u * 0.75, -u * 1.05); ctx.lineTo(u * 0.1, -u * 0.7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#201005';
      ctx.beginPath(); ctx.arc(-u * 0.2, -u * 0.15, u * 0.09, 0, Math.PI * 2); ctx.arc(u * 0.2, -u * 0.15, u * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.moveTo(0, -u * 0.75); ctx.quadraticCurveTo(u * 0.3, -u * 0.3, 0, u * 0.1); ctx.quadraticCurveTo(-u * 0.3, -u * 0.3, 0, -u * 0.75); ctx.fill();
    } else if (kind === 'moth') {
      ctx.fillStyle = '#cfd6cf';
      for (const dir of [-1, 1]) {
        ctx.beginPath(); ctx.ellipse(dir * u * 0.62, -u * 0.2, u * 0.55, u * 0.3, dir * -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(dir * u * 0.5, u * 0.3, u * 0.42, u * 0.22, dir * 0.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#8b93a3';
      ctx.beginPath(); ctx.ellipse(0, 0, u * 0.3, u * 0.62, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5a6270'; ctx.lineWidth = u * 0.08;
      ctx.beginPath(); ctx.moveTo(-u * 0.1, -u * 0.5); ctx.quadraticCurveTo(-u * 0.5, -u * 0.9, -u * 0.7, -u * 0.95); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(u * 0.1, -u * 0.5); ctx.quadraticCurveTo(u * 0.5, -u * 0.9, u * 0.7, -u * 0.95); ctx.stroke();
      ctx.fillStyle = '#14181d';
      ctx.beginPath(); ctx.arc(-u * 0.12, -u * 0.3, u * 0.08, 0, Math.PI * 2); ctx.arc(u * 0.12, -u * 0.3, u * 0.08, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'golem') {
      ctx.fillStyle = '#d9c9a3';
      rr(ctx, -u * 0.65, -u * 0.35, u * 1.3, u * 1.1, u * 0.15); ctx.fill();
      rr(ctx, -u * 0.45, -u * 0.95, u * 0.9, u * 0.65, u * 0.12); ctx.fill();
      ctx.fillStyle = '#b8a37e';
      rr(ctx, -u * 0.8, -u * 0.1, u * 0.35, u * 0.8, u * 0.1); ctx.fill();
      rr(ctx, u * 0.45, -u * 0.1, u * 0.35, u * 0.8, u * 0.1); ctx.fill();
      ctx.fillStyle = '#141005';
      ctx.beginPath(); ctx.arc(-u * 0.2, -u * 0.65, u * 0.09, 0, Math.PI * 2); ctx.arc(u * 0.2, -u * 0.65, u * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb347';
      ctx.beginPath(); ctx.moveTo(0, -u * 0.15); ctx.quadraticCurveTo(u * 0.28, u * 0.2, 0, u * 0.55); ctx.quadraticCurveTo(-u * 0.28, u * 0.2, 0, -u * 0.15); ctx.fill();
      ctx.fillStyle = '#e8dcc0';
      for (const dx of [-0.4, 0.1, 0.45]) { ctx.beginPath(); ctx.ellipse(dx * u, u * 0.78, u * 0.09, u * 0.16, 0, 0, Math.PI * 2); ctx.fill(); }
    } else if (kind === 'wraith') {
      ctx.fillStyle = '#7d8fa8';
      ctx.beginPath();
      ctx.moveTo(0, -u * 1.0);
      ctx.bezierCurveTo(u * 0.55, -u * 0.7, u * 0.6, u * 0.1, u * 0.75, u * 0.7);
      ctx.lineTo(-u * 0.75, u * 0.7);
      ctx.bezierCurveTo(-u * 0.6, u * 0.1, -u * 0.55, -u * 0.7, 0, -u * 1.0);
      ctx.fill();
      ctx.strokeStyle = '#4a5a70'; ctx.lineWidth = u * 0.09;
      ctx.beginPath(); ctx.moveTo(-u * 0.75, u * 0.7); ctx.lineTo(u * 0.75, u * 0.7); ctx.stroke();
      ctx.fillStyle = '#0e1620';
      ctx.beginPath(); ctx.ellipse(-u * 0.22, -u * 0.25, u * 0.11, u * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(u * 0.22, -u * 0.25, u * 0.11, u * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, u * 0.15, u * 0.1, u * 0.18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c8a24b'; ctx.lineWidth = u * 0.07;
      ctx.beginPath(); ctx.moveTo(0, -u * 1.0); ctx.lineTo(0, -u * 1.2); ctx.stroke();
    } else if (kind === 'eel') {
      ctx.strokeStyle = '#7fd4d9'; ctx.lineWidth = u * 0.34; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-u * 0.9, u * 0.6);
      ctx.bezierCurveTo(-u * 0.4, -u * 0.5, u * 0.2, u * 0.7, u * 0.55, -u * 0.35);
      ctx.stroke();
      ctx.strokeStyle = '#c9f2f4'; ctx.lineWidth = u * 0.12;
      ctx.beginPath();
      ctx.moveTo(-u * 0.9, u * 0.6);
      ctx.bezierCurveTo(-u * 0.4, -u * 0.5, u * 0.2, u * 0.7, u * 0.55, -u * 0.35);
      ctx.stroke();
      ctx.fillStyle = '#0c2a30';
      ctx.beginPath(); ctx.arc(u * 0.5, -u * 0.42, u * 0.08, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb347';
      ctx.beginPath(); ctx.arc(u * 0.78, -u * 0.55, u * 0.09, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'brute') {
      ctx.fillStyle = '#cbb590';
      ctx.beginPath(); ctx.ellipse(0, u * 0.1, u * 0.85, u * 0.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-u * 0.85, u * 0.35, u * 0.32, u * 0.55, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(u * 0.85, u * 0.35, u * 0.32, u * 0.55, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8dcc0';
      for (const dx of [-0.5, -0.15, 0.25, 0.55]) { ctx.beginPath(); ctx.ellipse(dx * u, -u * 0.55, u * 0.1, u * 0.2, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#1c1206';
      ctx.beginPath(); ctx.arc(-u * 0.25, -u * 0.3, u * 0.1, 0, Math.PI * 2); ctx.arc(u * 0.25, -u * 0.3, u * 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#1c1206'; ctx.lineWidth = u * 0.08;
      ctx.beginPath(); ctx.arc(0, u * 0.05, u * 0.3, 0.2, Math.PI - 0.2); ctx.stroke();
    } else if (kind === 'knight') {
      ctx.fillStyle = '#a8c8d8';
      ctx.beginPath();
      ctx.moveTo(0, -u * 1.05); ctx.lineTo(u * 0.55, -u * 0.7); ctx.lineTo(u * 0.55, u * 0.55);
      ctx.lineTo(0, u * 0.95); ctx.lineTo(-u * 0.55, u * 0.55); ctx.lineTo(-u * 0.55, -u * 0.7);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d9eef5';
      ctx.beginPath(); ctx.moveTo(0, -u * 1.05); ctx.lineTo(u * 0.3, -u * 0.75); ctx.lineTo(0, -u * 0.55); ctx.lineTo(-u * 0.3, -u * 0.75); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#10202a';
      ctx.beginPath(); ctx.ellipse(0, -u * 0.45, u * 0.2, u * 0.09, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7fb2c9'; ctx.lineWidth = u * 0.12;
      ctx.beginPath(); ctx.moveTo(u * 0.6, -u * 0.2); ctx.lineTo(u * 1.05, u * 0.6); ctx.stroke();
      ctx.strokeStyle = '#d9eef5'; ctx.lineWidth = u * 0.08;
      ctx.beginPath(); ctx.moveTo(-u * 0.75, -u * 0.4); ctx.lineTo(-u * 0.95, u * 0.5); ctx.stroke();
    } else if (kind === 'matriarch') {
      ctx.strokeStyle = '#5a4632'; ctx.lineWidth = u * 0.1;
      for (const dir of [-1, 1]) for (let i = 0; i < 3; i += 1) {
        ctx.beginPath(); ctx.moveTo(dir * u * 0.4, (i - 1) * u * 0.35);
        ctx.lineTo(dir * u * 0.95, (i - 1) * u * 0.35 + u * 0.3); ctx.stroke();
      }
      ctx.fillStyle = '#8a6b4a';
      ctx.beginPath(); ctx.ellipse(0, 0, u * 0.62, u * 0.78, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb347';
      ctx.beginPath(); ctx.moveTo(0, -u * 0.9); ctx.quadraticCurveTo(u * 0.35, -u * 0.4, 0, -u * 0.05); ctx.quadraticCurveTo(-u * 0.35, -u * 0.4, 0, -u * 0.9); ctx.fill();
      ctx.fillStyle = '#140d06';
      for (const dx of [-0.3, -0.1, 0.1, 0.3]) { ctx.beginPath(); ctx.arc(dx * u, u * 0.35, u * 0.07, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = '#140d06'; ctx.lineWidth = u * 0.09;
      ctx.beginPath(); ctx.moveTo(0, u * 0.7); ctx.quadraticCurveTo(0, u * 1.05, u * 0.25, u * 1.15); ctx.stroke();
    } else if (kind === 'warden') {
      ctx.fillStyle = '#2a2f38';
      rr(ctx, -u * 0.7, -u * 0.95, u * 1.4, u * 1.9, u * 0.15); ctx.fill();
      ctx.strokeStyle = '#c8a24b'; ctx.lineWidth = u * 0.09;
      rr(ctx, -u * 0.7, -u * 0.95, u * 1.4, u * 1.9, u * 0.15); ctx.stroke();
      for (const dx of [-0.35, 0, 0.35]) { ctx.beginPath(); ctx.moveTo(dx * u, -u * 0.95); ctx.lineTo(dx * u, u * 0.95); ctx.stroke(); }
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, u * 0.75);
      grad.addColorStop(0, '#ffe9a8'); grad.addColorStop(0.5, '#ffb347'); grad.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(0, u * 0.05, u * 0.6, u * 0.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath(); ctx.moveTo(0, -u * 0.65); ctx.quadraticCurveTo(u * 0.3, -u * 0.1, 0, u * 0.4); ctx.quadraticCurveTo(-u * 0.3, -u * 0.1, 0, -u * 0.65); ctx.fill();
      ctx.fillStyle = '#14100a';
      ctx.beginPath(); ctx.arc(-u * 0.18, u * 0.05, u * 0.07, 0, Math.PI * 2); ctx.arc(u * 0.18, u * 0.05, u * 0.07, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c8a24b'; ctx.lineWidth = u * 0.08;
      ctx.beginPath(); ctx.moveTo(-u * 0.7, -u * 0.95); ctx.lineTo(0, -u * 1.3); ctx.lineTo(u * 0.7, -u * 0.95); ctx.stroke();
    }
    ctx.restore();
  }

  function drawKeeper(cx, cy, s) {
    ctx.save();
    ctx.translate(cx, cy);
    const u = s;
    ctx.fillStyle = '#31556b';
    ctx.beginPath();
    ctx.moveTo(0, -u * 0.75);
    ctx.bezierCurveTo(u * 0.5, -u * 0.45, u * 0.55, u * 0.3, u * 0.7, u * 0.85);
    ctx.lineTo(-u * 0.7, u * 0.85);
    ctx.bezierCurveTo(-u * 0.55, u * 0.3, -u * 0.5, -u * 0.45, 0, -u * 0.75);
    ctx.fill();
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath(); ctx.arc(0, -u * 0.62, u * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c2f3d';
    ctx.beginPath(); ctx.arc(0, -u * 0.72, u * 0.32, Math.PI, 0); ctx.fill();
    ctx.fillRect(-u * 0.42, -u * 0.78, u * 0.84, u * 0.1);
    // lantern in hand
    ctx.strokeStyle = '#c8a24b'; ctx.lineWidth = u * 0.07;
    rr(ctx, u * 0.42, -u * 0.25, u * 0.4, u * 0.55, u * 0.08); ctx.stroke();
    const grad = ctx.createRadialGradient(u * 0.62, 0, 0, u * 0.62, 0, u * 0.55);
    grad.addColorStop(0, 'rgba(255,220,140,0.95)'); grad.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(u * 0.62, 0, u * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(u * 0.62, 0, u * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function background() {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0c1d26');
    grad.addColorStop(0.6, '#10262f');
    grad.addColorStop(1, '#0a161d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // distant stars / bubbles, placed by a fixed hash so shots repeat
    ctx.fillStyle = 'rgba(180,220,215,0.35)';
    for (let i = 0; i < 70; i += 1) {
      const x = ((i * 173 + 41) % 1240) + 20;
      const y = ((i * 97 + 13) % 640) + 20;
      ctx.beginPath(); ctx.arc(x, y, i % 3 === 0 ? 2 : 1.2, 0, Math.PI * 2); ctx.fill();
    }
    // tower silhouette bands
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let f = 0; f < 12; f += 1) ctx.fillRect(340, 92 + f * 50, 600, 2);
  }

  function drawHud(run, ui) {
    ctx.save();
    ctx.fillStyle = 'rgba(8,18,24,0.92)';
    ctx.fillRect(0, 0, W, 64);
    ctx.fillStyle = '#3d6b73';
    ctx.fillRect(0, 64, W, 2);
    hpBar(16, 14, 230, run.hp, run.maxHp, 'HP');
    ctx.fillStyle = '#ffd98a';
    ctx.font = `800 20px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`⬢ ${run.gold}`, 266, 34);
    ctx.fillStyle = '#cfe6de';
    ctx.font = `700 17px ${FONT}`;
    const floorLabel = run.screen === 'victory' ? 'Tower cleared' : `Floor ${Math.min(FLOORS, run.floorCompleted + 1)} / ${FLOORS}`;
    ctx.fillText(floorLabel, 380, 34);
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = '#7fa39b';
    ctx.fillText(`Seed ${run.seed}`, 560, 34);
    // potion slot
    const px = 700; const py = 10;
    rr(ctx, px, py, 44, 44, 10);
    ctx.fillStyle = run.potion && run.screen === 'combat' ? '#2f4a3a' : '#16282f';
    ctx.fill();
    ctx.strokeStyle = run.potion ? '#ffd98a' : '#3d6b73';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (run.potion) {
      drawIcon(ctx, POTIONS[run.potion.id].icon, px + 22, py + 22, 26, '#ffd98a');
      if (run.screen === 'combat') region(px, py, 44, 44, { kind: 'potion' });
    } else {
      ctx.fillStyle = '#5d7672';
      ctx.font = `700 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('empty', px + 22, py + 23);
    }
    // deck button
    button(1040, 12, 150, 40, `Deck · ${run.deck.length}`, { kind: 'deck' }, ui, { fontSize: 16 });
    if (run.potion) {
      ctx.fillStyle = '#9fc3bd';
      ctx.font = `600 13px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(run.potion.name, 756, 34);
    }
    ctx.restore();
  }

  function drawMap(run, ui) {
    ctx.save();
    ctx.fillStyle = '#eef6f2';
    ctx.font = `800 26px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('The Lantern Tower', 24, 108);
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = '#9fc3bd';
    wrap(ctx, 'Pick the next room. Battles pay gold and new cards; rests mend or improve your deck; the Wickwarden waits at the top.', 24, 134, 300, 21);
    // side summary
    panel(16, 250, 308, 258);
    ctx.fillStyle = '#cfe6de';
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(`Kills ${run.kills}   Turns ${run.turns}`, 36, 288);
    ctx.fillText(`Deck ${run.deck.length} cards`, 36, 316);
    ctx.fillText(run.potion ? `Potion: ${run.potion.name}` : 'Potion: none', 36, 344);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = '#8fb5ab';
    wrap(ctx, 'Click a glowing room to enter it. Keys 1–5 play cards in a fight, Space ends the turn, D opens your deck.', 36, 374, 268, 18);
    ctx.fillStyle = '#e8f1ec';
    ctx.font = `600 13px ${FONT}`;
    const lines = run.log.slice(-3);
    let logY = 438;
    for (const line of lines) logY = wrap(ctx, line, 36, logY, 268, 17);
    // tower map
    const colX = [470, 640, 810];
    const floorY = (f) => 660 - f * 47;
    const nextFloor = run.floorCompleted;
    // connecting lines from last room to available rooms
    ctx.strokeStyle = 'rgba(255,217,138,0.5)';
    ctx.lineWidth = 2;
    if (nextFloor < FLOORS) {
      const fromX = run.floorCompleted === 0 ? 640 : colX[run.lastNodeIndex ?? 1];
      const fromY = run.floorCompleted === 0 ? 692 : floorY(run.floorCompleted - 1);
      for (let n = 0; n < run.map[nextFloor].length; n += 1) {
        ctx.beginPath(); ctx.moveTo(fromX, fromY); ctx.lineTo(colX[n], floorY(nextFloor)); ctx.stroke();
      }
    }
    for (let f = 0; f < FLOORS; f += 1) {
      const y = floorY(f);
      const nodes = run.map[f];
      ctx.fillStyle = f === FLOORS - 1 ? '#8a6d1f' : '#5d7672';
      ctx.font = `700 12px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(`${f + 1}`, 420, y + 5);
      nodes.forEach((node, n) => {
        const x = colX[n];
        const isAvail = f === nextFloor && run.screen === 'map';
        const done = node.visited;
        const w = f === FLOORS - 1 ? 150 : 120;
        const nx = f === FLOORS - 1 ? 640 - w / 2 : x - w / 2;
        const ny = y - 18;
        const hov = isAvail && ui.hoverId === JSON.stringify({ kind: 'node', floor: f, index: n });
        ctx.save();
        rr(ctx, nx, ny, w, 36, 10);
        ctx.fillStyle = done ? '#1d2c26' : isAvail ? (hov ? '#2f6f6a' : '#1f5f5a') : '#16262e';
        ctx.fill();
        ctx.lineWidth = hov ? 3 : 2;
        ctx.strokeStyle = done ? '#3f6b52' : isAvail ? '#ffd98a' : '#33525b';
        ctx.stroke();
        ctx.fillStyle = done ? '#7fae8d' : isAvail ? '#eef6f2' : '#6d8a90';
        ctx.font = `700 ${f === FLOORS - 1 ? 16 : 14}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${done ? '✓ ' : ''}${NODE_ICON[node.type]} ${NODE_LABEL[node.type]}`, x === 640 && f === FLOORS - 1 ? 640 : nx + w / 2, ny + 19);
        ctx.restore();
        if (isAvail) region(nx, ny, w, 36, { kind: 'node', floor: f, index: n });
      });
    }
    // player marker at base / last room (below the room box, never over it)
    const baseY = run.floorCompleted === 0 ? 692 : floorY(run.floorCompleted - 1) + 30;
    const baseX = run.floorCompleted === 0 ? 640 : colX[run.lastNodeIndex ?? 1];
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(baseX, baseY, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9fc3bd';
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(run.floorCompleted === 0 ? 'You are here — the waterline' : 'You are here', baseX + 14, baseY + 5);
    ctx.restore();
  }

  function drawCombat(run, ui) {
    const c = run.combat;
    if (!c) return;
    ctx.save();
    // enemy area
    const alive = c.enemies.filter((e) => e.hp > 0);
    alive.forEach((enemy, idx) => {
      const cx = alive.length === 1 ? 640 : idx === 0 ? 430 : 850;
      const cy = 300;
      const s = c.boss ? 100 : alive.length === 1 ? 88 : 66;
      const selected = c.target === idx;
      // intent banner
      const move = intentOf(enemy);
      const intentLabel = move.type === 'attack' ? `⚔ ${move.label}: ${Math.max(0, move.dmg + enemy.strength)}${(move.hits || 1) > 1 ? `×${move.hits}` : ''}${move.weak ? ` · Weak ${move.weak}` : ''}${move.vuln ? ` · Vuln ${move.vuln}` : ''}${move.poison ? ` · Poison ${move.poison}` : ''}`
        : move.type === 'defend' ? `⛨ ${move.label}: Block ${move.block}`
        : move.type === 'buff' ? `↑ ${move.label}: +${move.strength} Strength`
        : `✦ ${move.label}${move.weak ? ` · Weak ${move.weak}` : ''}${move.vuln ? ` · Vuln ${move.vuln}` : ''}`;
      ctx.font = `700 15px ${FONT}`;
      const iw = ctx.measureText(intentLabel).width + 28;
      rr(ctx, cx - iw / 2, cy - s - 96, iw, 32, 16);
      ctx.fillStyle = selected ? '#4a3410' : '#1a2c33';
      ctx.fill();
      ctx.strokeStyle = selected ? '#ffd98a' : '#4d7a80';
      ctx.lineWidth = selected ? 3 : 2;
      ctx.stroke();
      ctx.fillStyle = '#ffe9b8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(intentLabel, cx, cy - s - 79);
      // room arch glow behind enemy
      ctx.beginPath();
      ctx.ellipse(cx, cy, s * 1.7, s * 1.45, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,200,110,0.07)';
      ctx.fill();
      if (selected) {
        ctx.beginPath(); ctx.ellipse(cx, cy, s * 1.7, s * 1.45, 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#ffd98a';
        ctx.font = `800 13px ${FONT}`;
        ctx.fillText('▼ TARGET ▼', cx, cy + s * 1.45 + 14);
      }
      drawEnemyFigure(enemy.kind, cx, cy, s);
      // name + hp
      ctx.fillStyle = '#eef6f2';
      ctx.font = `800 19px ${FONT}`;
      ctx.fillText(enemy.name, cx, cy + s * 1.45 + 38);
      hpBar(cx - 110, cy + s * 1.45 + 50, 220, enemy.hp, enemy.maxHp, '');
      let chipX = cx - 110;
      const chipY = cy + s * 1.45 + 74;
      if (enemy.block > 0) chipX += chip(chipX, chipY, `⛨ Block ${enemy.block}`, '#7fb2c9');
      if (enemy.vulnerable > 0) chipX += chip(chipX, chipY, `Vulnerable ${enemy.vulnerable}`, '#e08a7b');
      if (enemy.weak > 0) chipX += chip(chipX, chipY, `Weak ${enemy.weak}`, '#a8c8d8');
      if (enemy.poison > 0) chipX += chip(chipX, chipY, `Poison ${enemy.poison}`, '#9fd48a');
      if (enemy.strength > 0) chipX += chip(chipX, chipY, `Strength +${enemy.strength}`, '#ffb347');
      region(cx - s * 1.7, cy - s * 1.45, s * 3.4, s * 2.9 + 60, { kind: 'enemy', index: idx });
    });
    // player figure + statuses, left of hand
    drawKeeper(120, 470, 62);
    ctx.fillStyle = '#eef6f2';
    ctx.font = `800 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('You, the Keeper', 120, 545);
    const p = c.player;
    let px = 36;
    const py = 560;
    if (p.block > 0) px += chip(px, py, `⛨ Block ${p.block}`, '#7fb2c9');
    if (p.strength > 0) px += chip(px, py, `Strength +${p.strength}`, '#ffb347');
    if (p.vulnerable > 0) px += chip(px, py, `Vulnerable ${p.vulnerable}`, '#e08a7b');
    if (p.weak > 0) px += chip(px, py, `Weak ${p.weak}`, '#a8c8d8');
    if (p.powers.waxheart > 0) px += chip(px, py, `Wax Heart ×${p.powers.waxheart}`, '#e8b4d8');
    if (p.powers.quickhands > 0) px += chip(px, py, `Quick Hands ×${p.powers.quickhands}`, '#b4e8d8');
    if ((c.playerPoison || 0) > 0) px += chip(px, py, `Poison ${c.playerPoison}`, '#9fd48a');
    // combat log, right column
    panel(1024, 96, 240, 300, 'rgba(10,22,28,0.88)');
    ctx.fillStyle = '#9fc3bd';
    ctx.font = `800 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('Fight log', 1042, 124);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = '#d7e8e0';
    let ly = 150;
    for (const line of c.log.slice(-9)) ly = wrap(ctx, line, 1042, ly, 204, 17);
    // energy orb
    ctx.beginPath();
    ctx.arc(120, 650, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#e8b34b';
    ctx.fill();
    ctx.strokeStyle = '#0d1a1f'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#1a1206';
    ctx.font = `800 24px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(c.energy), 120, 652);
    ctx.font = `700 12px ${FONT}`;
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText('ENERGY', 120, 616);
    // piles
    ctx.font = `700 14px ${FONT}`;
    ctx.fillStyle = '#9fc3bd';
    ctx.textAlign = 'left';
    ctx.fillText(`Draw ${c.drawPile.length}`, 170, 640);
    ctx.fillText(`Discard ${c.discardPile.length}`, 170, 662);
    // hand
    const n = c.hand.length;
    const cw = 158; const chh = 218;
    const totalW = n * (cw - 18) + 18;
    const startX = Math.max(240, 640 - totalW / 2);
    c.hand.forEach((card, i) => {
      const stats = statsOf(card);
      const affordable = stats.cost <= c.energy;
      const x = startX + i * (cw - 18);
      const y = 474;
      const hov = ui.hoverId === JSON.stringify({ kind: 'card', index: i });
      drawCardShape(x, hov ? y - 12 : y, cw, chh, card, { disabled: !affordable, selected: hov });
      region(x, hov ? y - 12 : y, cw, chh, { kind: 'card', index: i });
      ctx.fillStyle = '#7fa39b';
      ctx.font = `700 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`[${i + 1}]`, x + cw / 2, y + chh + 16);
    });
    button(1050, 620, 200, 56, 'End Turn ▸', { kind: 'endturn' }, ui, { primary: true, fontSize: 20 });
    ctx.fillStyle = '#7fa39b';
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`Turn ${c.turn} · Space = end turn`, 1150, 700);
    ctx.restore();
  }

  function drawReward(run, ui) {
    const r = run.reward;
    ctx.save();
    panel(190, 130, 900, 480);
    ctx.fillStyle = '#eef6f2';
    ctx.font = `800 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(r.elite ? 'Elite room cleared!' : 'Room cleared!', 640, 190);
    ctx.font = `700 19px ${FONT}`;
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(`+${r.gold} gold${r.potionId ? ` · found a ${POTIONS[r.potionId].name}` : ''}`, 640, 226);
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = '#9fc3bd';
    ctx.fillText('Take one card into your deck — or leave with just the gold.', 640, 254);
    r.choices.forEach((defId, i) => {
      const x = 290 + i * 245;
      const y = 290;
      const hov = ui.hoverId === JSON.stringify({ kind: 'rewardCard', index: i });
      drawCardShape(x, hov ? y - 10 : y, 200, 270, { defId, upgraded: false }, { selected: hov });
      region(x, hov ? y - 10 : y, 200, 270, { kind: 'rewardCard', index: i });
    });
    button(540, 578, 200, 48, 'Skip — take gold only', { kind: 'skipReward' }, ui, { fontSize: 16 });
    ctx.restore();
  }

  function drawShop(run, ui) {
    const shop = run.shop;
    ctx.save();
    panel(150, 110, 980, 520);
    ctx.fillStyle = '#eef6f2';
    ctx.font = `800 32px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('The Grate Merchant', 640, 162);
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = '#9fc3bd';
    ctx.fillText(`You have ${run.gold} gold. Everything here was “found”.`, 640, 190);
    shop.items.forEach((item, i) => {
      const x = 210 + i * 245;
      const y = 220;
      const afford = run.gold >= item.price && !item.sold;
      drawCardShape(x, y, 200, 270, { defId: item.defId, upgraded: false }, { disabled: !afford });
      button(x + 20, y + 282, 160, 38, item.sold ? 'SOLD' : `${item.price} gold`, { kind: 'shopCard', index: i }, ui, { disabled: !afford, fontSize: 16 });
    });
    const salveAfford = !shop.salveUsed && run.gold >= shop.salvePrice && run.hp < run.maxHp;
    button(210, 552, 270, 48, shop.salveUsed ? 'Salve used' : `Salve · heal 25% · ${shop.salvePrice}g`, { kind: 'shopSalve' }, ui, { disabled: !salveAfford, fontSize: 15 });
    const removalAfford = !shop.removalUsed && run.gold >= shop.removalPrice;
    button(505, 552, 270, 48, shop.removalUsed ? 'Card burned' : `Burn a card · ${shop.removalPrice}g`, { kind: 'shopRemoval' }, ui, { disabled: !removalAfford, fontSize: 15 });
    button(800, 552, 270, 48, 'Leave the shop', { kind: 'leaveShop' }, ui, { fontSize: 16 });
    ctx.restore();
  }

  function drawRest(run, ui) {
    ctx.save();
    panel(290, 180, 700, 360);
    ctx.fillStyle = '#eef6f2';
    ctx.font = `800 32px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('A Quiet Landing', 640, 238);
    ctx.font = `600 16px ${FONT}`;
    ctx.fillStyle = '#9fc3bd';
    ctx.fillText(`HP ${run.hp} / ${run.maxHp}. The candles burn low and nobody comes.`, 640, 268);
    const healAmt = Math.floor(run.maxHp * 0.3);
    button(360, 320, 270, 150, '', { kind: 'restHeal' }, ui, {});
    ctx.fillStyle = '#eef6f2';
    ctx.font = `800 21px ${FONT}`;
    ctx.fillText('✿ Rest', 495, 370);
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = '#9fc3bd';
    ctx.fillText(`Heal ${healAmt} HP`, 495, 402);
    button(650, 320, 270, 150, '', { kind: 'restUpgrade' }, ui, {});
    ctx.fillStyle = '#eef6f2';
    ctx.font = `800 21px ${FONT}`;
    ctx.fillText('✦ Meditate', 785, 370);
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = '#9fc3bd';
    ctx.fillText('Upgrade a card', 785, 402);
    ctx.restore();
  }

  function drawEvent(run, ui) {
    const ev = run.event;
    ctx.save();
    panel(240, 150, 800, 430);
    ctx.fillStyle = '#eef6f2';
    ctx.font = `800 32px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(ev.def.title, 640, 212);
    ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = '#cfe6de';
    wrap(ctx, ev.def.text, 640, 252, 640, 24, 'center');
    if (!ev.outcome) {
      ev.def.choices.forEach((choice, i) => {
        const y = 360 + i * 84;
        button(340, y, 600, 68, '', { kind: 'eventChoice', index: i }, ui, {});
        ctx.fillStyle = '#eef6f2';
        ctx.font = `800 19px ${FONT}`;
        ctx.fillText(choice.label, 640, y + 28);
        ctx.font = `600 14px ${FONT}`;
        ctx.fillStyle = '#ffd98a';
        ctx.fillText(choice.hint, 640, y + 52);
      });
    } else {
      ctx.font = `600 18px ${FONT}`;
      ctx.fillStyle = '#ffe9b8';
      wrap(ctx, ev.outcome, 640, 380, 640, 25, 'center');
      button(540, 480, 200, 52, 'Continue ▸', { kind: 'eventContinue' }, ui, { primary: true, fontSize: 18 });
    }
    ctx.restore();
  }

  function drawDeckGrid(run, ui, mode) {
    // mode: 'view' | 'remove' | 'upgrade'
    ctx.save();
    ctx.fillStyle = 'rgba(6,12,16,0.94)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#eef6f2';
    ctx.font = `800 28px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(mode === 'view' ? `Your deck · ${run.deck.length} cards` : mode === 'remove' ? 'Choose a card to burn' : 'Choose a card to upgrade', 640, 52);
    if (mode !== 'view') {
      ctx.font = `600 15px ${FONT}`;
      ctx.fillStyle = '#ffd98a';
      ctx.fillText('Already-upgraded cards cannot be upgraded again.', 640, 80);
    }
    const cw = 150; const chh = 205; const gap = 14;
    const perRow = 7;
    run.deck.forEach((card, i) => {
      const col = i % perRow;
      const row = Math.floor(i / perRow);
      const rowCount = Math.min(perRow, run.deck.length - row * perRow);
      const rowW = rowCount * cw + (rowCount - 1) * gap;
      const x = 640 - rowW / 2 + col * (cw + gap);
      const y = 104 + row * (chh + 16);
      const disabled = mode === 'upgrade' && card.upgraded;
      const hov = ui.hoverId === JSON.stringify({ kind: 'deckPick', index: i });
      drawCardShape(x, y, cw, chh, card, { disabled, selected: hov });
      if (mode !== 'view' && !disabled) region(x, y, cw, chh, { kind: 'deckPick', index: i });
    });
    button(545, H - 58, 190, 44, mode === 'view' ? 'Close (Esc)' : 'Cancel', { kind: 'closeDeck' }, ui, { fontSize: 16 });
    ctx.restore();
  }

  function drawEnd(run, ui) {
    const won = run.screen === 'victory';
    ctx.save();
    panel(240, 150, 800, 420);
    ctx.fillStyle = won ? '#ffd98a' : '#e08a7b';
    ctx.font = `800 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(won ? 'THE LANTERN IS LIT' : 'THE LIGHT GOES OUT', 640, 228);
    ctx.font = `600 18px ${FONT}`;
    ctx.fillStyle = '#cfe6de';
    ctx.fillText(won
      ? 'The Wickwarden is dark. Dawn reaches the waterline, and the tower sleeps.'
      : `You fell on floor ${run.floorCompleted + 1}, undone by ${run.killer || 'the tower'}. The tide takes the rest.`, 640, 268);
    const stats = [
      ['Floors climbed', `${run.floorCompleted} / 12`],
      ['Enemies beaten', `${run.kills}`],
      ['Turns taken', `${run.turns}`],
      ['Deck size', `${run.deck.length} cards`],
      ['Gold held', `${run.gold}`],
      ['Seed', `${run.seed}`],
    ];
    ctx.font = `700 17px ${FONT}`;
    stats.forEach(([label, value], i) => {
      const col = i % 2; const row = Math.floor(i / 2);
      const x = 360 + col * 300;
      const y = 330 + row * 44;
      ctx.fillStyle = '#9fc3bd';
      ctx.textAlign = 'left';
      ctx.fillText(label, x, y);
      ctx.fillStyle = '#eef6f2';
      ctx.textAlign = 'right';
      ctx.fillText(value, x + 255, y);
    });
    button(390, 490, 230, 54, 'New run (random)', { kind: 'newRun' }, ui, { primary: true, fontSize: 17 });
    button(660, 490, 230, 54, 'Replay this seed', { kind: 'replay' }, ui, { fontSize: 17 });
    ctx.restore();
  }

  function drawTitle(run, ui) {
    ctx.save();
    ctx.fillStyle = 'rgba(5,11,15,0.88)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd98a';
    ctx.font = `800 72px ${FONT}`;
    ctx.fillText('LANTERNBOUND', 640, 190);
    ctx.font = `600 21px ${FONT}`;
    ctx.fillStyle = '#cfe6de';
    ctx.fillText('A roguelike deckbuilder in a drowned lighthouse', 640, 232);
    drawKeeper(640, 330, 74);
    ctx.font = `600 16px ${FONT}`;
    ctx.fillStyle = '#9fc3bd';
    const lines = [
      'Climb 12 floors. Draft cards from every cleared room.',
      'Read enemy intents, spend 3 energy a turn, and do not waste Block.',
      'Rest to mend or upgrade · shop for cards · mind the events.',
      'Kill the Wickwarden at the top — or the tide keeps you.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, 452 + i * 26));
    ctx.fillStyle = '#7fa39b';
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(`Seed ${run.seed} · Click / tap, keys 1–5 play cards, Space ends turn`, 640, 572);
    button(490, 596, 300, 60, 'Begin the climb ▸', { kind: 'begin' }, ui, { primary: true, fontSize: 22 });
    ctx.restore();
  }

  function draw(run, ui = {}) {
    regions = [];
    background();
    drawHud(run, ui);
    if (run.screen === 'map') drawMap(run, ui);
    else if (run.screen === 'combat') drawCombat(run, ui);
    else if (run.screen === 'reward') drawReward(run, ui);
    else if (run.screen === 'shop') drawShop(run, ui);
    else if (run.screen === 'rest') drawRest(run, ui);
    else if (run.screen === 'event') drawEvent(run, ui);
    else if (run.screen === 'victory' || run.screen === 'defeat') drawEnd(run, ui);
    if (ui.picking === 'remove' || ui.picking === 'upgrade') drawDeckGrid(run, ui, ui.picking);
    else if (ui.deckOpen) drawDeckGrid(run, ui, 'view');
    if (ui.title) drawTitle(run, ui);
    return regions;
  }

  return { draw, get regions() { return regions; } };
}

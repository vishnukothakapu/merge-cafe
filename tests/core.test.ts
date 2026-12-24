import { describe, expect, it } from 'vitest';
import {
  createOwnerCharacter,
  createVisitorCharacter,
  defineSprite,
  escapeXml,
  PixelCanvas,
  renderCafeSvg,
  renderSprite,
  selectDisplayAchievements,
  THEMES,
} from '@merge-cafe/core';
import { DEMO_FIXTURES } from '../packages/cli/src/fixtures.js';

describe('@merge-cafe/core pixel engine', () => {
  it('merges adjacent same-color pixels into compact SVG paths', () => {
    const c = new PixelCanvas(16, 16);
    c.fillRect(2, 3, 10, 4, '#f3bd73');
    const svg = c.toSvgPaths();
    expect(svg).toContain('fill="#f3bd73"');
    // Should compile 40 pixels into a single rectangle subpath!
    const subpathCount = (svg.match(/M\d+/g) ?? []).length;
    expect(subpathCount).toBe(1);
  });

  it('supports horizontal mirroring on sprites', () => {
    const sprite = defineSprite('arrow', { x: '#ffffff' }, ['x..', 'xx.']);
    const normal = renderSprite(sprite, 0, 0);
    const flipped = renderSprite(sprite, 0, 0, { flipX: true });
    expect(normal).not.toBe(flipped);
    expect(flipped).toContain('M2 0h1v2h-1z');
  });

  it('escapes untrusted XML characters safely', () => {
    expect(escapeXml(`<script>"alert('&')"</script>`)).toBe(
      '&lt;script&gt;&quot;alert(&apos;&amp;&apos;)&quot;&lt;/script&gt;'
    );
  });
});

describe('@merge-cafe/core deterministic character generator', () => {
  it('produces identical characters across calls for the same username', () => {
    const a = createVisitorCharacter('mei-tanaka');
    const b = createVisitorCharacter('MEI-TANAKA');
    expect(a.seed).toBe(b.seed);
    expect({ ...a, username: a.username.toLowerCase() }).toEqual({
      ...b,
      username: b.username.toLowerCase(),
    });
  });

  it('produces identical characters when seeded by stable GitHub user ID', () => {
    const a = createVisitorCharacter('old-name', 204811);
    const b = createVisitorCharacter('new-name', 204811);
    expect(a.seed).toBe(b.seed);
    expect(a.hairStyle).toBe(b.hairStyle);
    expect(a.outfitColor).toBe(b.outfitColor);
    expect(a.accessory).toBe(b.accessory);
  });

  it('applies owner appearance overrides cleanly', () => {
    const bean = createOwnerCharacter('vishnukothakapu', {
      hairStyle: 'bun',
      accessory: 'glasses',
      outfitColor: '#7a5980',
    });
    expect(bean.hairStyle).toBe('bun');
    expect(bean.accessory).toBe('glasses');
    expect(bean.outfitColor).toBe('#7a5980');
  });
});

describe('@merge-cafe/core scene renderer', () => {
  it('renders deterministic self-contained SVGs with zero JS or external deps', () => {
    const fx = DEMO_FIXTURES.active;
    const cfg = { username: 'vishnukothakapu', theme: 'midnight' as const, pet: 'cat' as const };
    const r1 = renderCafeSvg(fx, cfg, { now: new Date('2026-12-24T22:00:00Z') });
    const r2 = renderCafeSvg(fx, cfg, { now: new Date('2026-12-24T22:00:00Z') });

    expect(r1.svg).toBe(r2.svg);
    expect(r1.svg.startsWith('<svg ')).toBe(true);
    expect(r1.svg.endsWith('</svg>')).toBe(true);
    expect(r1.svg).not.toMatch(/<script/i);
    expect(r1.svg).not.toMatch(/<foreignObject/i);
    expect(r1.svg).not.toMatch(/https?:\/\/(?!www\.w3\.org)/i);
    expect(r1.svg).not.toMatch(/onload=|onclick=|onerror=/i);
    // Standalone XML SVGs must never contain unescaped & outside entities/CDATA
    const withoutCdata = r1.svg.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '');
    expect(withoutCdata).not.toMatch(/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/);
    expect(r1.byteLength).toBeLessThan(500 * 1024);
  });

  it('supports all released themes, companions, and static/reduced-motion modes', () => {
    const fx = DEMO_FIXTURES.collaborators;
    for (const theme of Object.keys(THEMES) as ('midnight' | 'sakura' | 'forest')[]) {
      const res = renderCafeSvg(fx, { username: fx.username, theme, pet: 'cat' });
      expect(res.theme).toBe(theme);
      expect(res.byteLength).toBeLessThan(500 * 1024);
    }

    const dogRes = renderCafeSvg(fx, { username: fx.username, pet: 'dog' });
    const rabbitRes = renderCafeSvg(fx, { username: fx.username, pet: 'rabbit' });
    const noneRes = renderCafeSvg(fx, { username: fx.username, pet: 'none' });
    expect(dogRes.svg).not.toBe(rabbitRes.svg);
    expect(noneRes.byteLength).toBeLessThan(dogRes.byteLength);

    const staticRes = renderCafeSvg(fx, {
      username: fx.username,
      animation: 'static',
    });
    expect(staticRes.staticFallback).toBe(true);
    expect(staticRes.svg).not.toContain('@keyframes');
    // Static mode renders at most ONE speech bubble to avoid overlap
    const staticBubbles = (staticRes.svg.match(/class="visitor-bubble"/g) ?? []).length;
    expect(staticBubbles).toBe(1);
  });

  it('respects maxVisitors, visitor exclusions, and XSS-safe escaping', () => {
    const fx = DEMO_FIXTURES.collaborators;
    const res = renderCafeSvg(fx, {
      username: 'vishnukothakapu',
      cafeName: `<script>alert(1)</script> Café`,
      maxVisitors: 1,
      excludedCollaborators: ['mei-tanaka'],
    });
    expect(res.visibleVisitors).toEqual(['lucas-m']);
    expect(res.svg).not.toContain('<script>alert(1)');
    expect(res.svg).toContain('&lt;script&gt;alert(1)&lt;/script&gt; Café');
  });

  it('resolves achievement slots without collisions', () => {
    const allIds = DEMO_FIXTURES.achievements.achievements.map((a) => a.id);
    const chosen = selectDisplayAchievements(allIds);
    expect(chosen.length).toBeGreaterThanOrEqual(10);
    const keys = chosen.map((d) =>
      d.slot === 'table_accent' ? `${d.slot}:${d.x}:${d.y}` : d.slot
    );
    expect(new Set(keys).size).toBe(keys.length);
  });
});

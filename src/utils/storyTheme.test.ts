import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getReadableInk,
  inferStoryMotionPlan,
  sanitizeStoryPalette,
  STORY_PRESET_PALETTES,
} from './storyTheme';

test('inferStoryMotionPlan maps stories to native settings and avoids open-sea unless water/coast/strait is present', () => {
  const subway = inferStoryMotionPlan(
    'Grand Central subway surge hits 4.3M MTA riders along Lexington Avenue',
    'Morning Report'
  );
  assert.equal(subway.setting, 'subway-tunnel');
  assert.equal(subway.carrierMotif, 'train');
  assert.equal(subway.mechanic, 'route-transit');

  const gala = inferStoryMotionPlan(
    'Upper East Side winter benefit seating shakeup under crystal chandeliers',
    'Page Six'
  );
  assert.equal(gala.setting, 'gala-ballroom');
  assert.equal(gala.carrierMotif, 'spotlight');
  assert.equal(gala.mechanic, 'red-carpet-flash');

  const hoops = inferStoryMotionPlan(
    'Knicks storm back in final four minutes to top Celtics 114-110 at Madison Square Garden',
    'Sports'
  );
  assert.equal(hoops.setting, 'arena-court');
  assert.equal(hoops.carrierMotif, 'basketball');
  assert.equal(hoops.mechanic, 'scoreboard-run');

  const pch = inferStoryMotionPlan(
    'Malibu commuters face 45-minute PCH bottlenecks as coastal rates climb',
    'California Morning Report'
  );
  assert.equal(pch.setting, 'coastal-highway');
  assert.equal(pch.carrierMotif, 'car');
  assert.equal(pch.mechanic, 'highway-corridor');

  const court = inferStoryMotionPlan('Federal judge weighs emergency injunction filing');
  assert.equal(court.setting, 'courtroom');
  assert.equal(court.carrierMotif, 'gavel');
  assert.equal(court.mechanic, 'dossier-stamp');

  const straitDrone = inferStoryMotionPlan('Commercial drones crossing the strait from Havana to Key West');
  assert.equal(straitDrone.setting, 'open-sea');
  assert.equal(straitDrone.carrierMotif, 'drone');

  const overlandDrone = inferStoryMotionPlan('Commercial drones tested over Midwest farmland');
  assert.equal(overlandDrone.setting, 'sky-horizon');
  assert.equal(overlandDrone.carrierMotif, 'drone');

  const generic = inferStoryMotionPlan('Weekly city budget briefing and policy notes');
  assert.equal(generic.setting, 'newsroom-grid');
  assert.equal(generic.carrierMotif, 'beacon');
});

test('getReadableInk chooses soft, eye-friendly contrasting ink for light and dark bands', () => {
  assert.equal(getReadableInk('#1d242c'), '#f4f2ec');
  assert.equal(getReadableInk('#592f3e'), '#f4f2ec');
  assert.equal(getReadableInk('#274c43'), '#f4f2ec');
  assert.equal(getReadableInk('#e9e2c7'), '#1c2026');
  assert.equal(getReadableInk('#efe5d8'), '#1c2026');
  assert.equal(getReadableInk('#f6f2eb'), '#1c2026');
});

test('sanitizeStoryPalette validates hex values and derives soft ink fallback cleanly', () => {
  const fallback = STORY_PRESET_PALETTES['gala-ballroom'];
  const sanitized = sanitizeStoryPalette(
    {
      name: 'Custom Emerald',
      backdrop: '#0b221a',
      primaryBand: '#not-a-hex',
      accentBand: '#d4e5c8',
    },
    fallback
  );
  assert.equal(sanitized.name, 'Custom Emerald');
  assert.equal(sanitized.backdrop, '#0b221a');
  assert.equal(sanitized.primaryBand, fallback.primaryBand);
  assert.equal(sanitized.accentBand, '#d4e5c8');
  assert.equal(sanitized.accentInk, '#1c2026');
});

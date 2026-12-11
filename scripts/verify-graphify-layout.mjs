#!/usr/bin/env node
/*
 * verify-graphify-layout.mjs
 *
 * Browser check for the organized Graphify export. It loads graph.html in
 * Chromium, asserts that communities are packed without overlaps, exercises
 * the Separated/Collapsed Hubs toggle, expands a collapsed hub with a real
 * click, and writes preview screenshots next to the HTML.
 *
 *   node scripts/verify-graphify-layout.mjs
 *   node scripts/verify-graphify-layout.mjs --input graphify-out/graph.html
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

function parseArgs(argv) {
  let input = 'graphify-out/graph.html';
  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index];
    if (argument === '--input' || argument === '-i') {
      const value = argv[++index];
      if (!value) throw new Error('--input requires a path');
      input = value;
    } else if (argument.startsWith('--input=')) {
      input = argument.slice('--input='.length);
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }
  return path.resolve(process.cwd(), input);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function circleOverlaps(a, b) {
  const distance = Math.hypot(a.x - b.x, a.y - b.y);
  return distance + 0.01 < a.radius + b.radius;
}

async function main() {
  const input = parseArgs(process.argv.slice(2));
  assert(existsSync(input), `Graphify export not found: ${input}`);
  const screenshotBase = path.join(path.dirname(input), 'graph-organized');

  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', error => pageErrors.push(String(error)));
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });

  await page.addInitScript(() => {
    try { localStorage.removeItem('graphify-hub-mode'); } catch (error) { /* ignore */ }
  });

  try {
    await page.goto(pathToFileURL(input).href, { waitUntil: 'load', timeout: 60_000 });
    await page.waitForFunction(
      () => window.__graphifyOrganizer && document.querySelector('#graph canvas'),
      null,
      { timeout: 30_000 }
    );

    const initial = await page.evaluate(() => {
      const organizer = window.__graphifyOrganizer;
      const state = organizer.state();
      return {
        mode: state.mode,
        state,
        clusters: organizer.clusters(),
        positions: organizer.positions(),
        nodeCommunities: organizer.nodeCommunities(),
        grid: organizer.grid,
        separatedPressed: document
          .querySelector('[data-hub-mode="separated"]')
          .getAttribute('aria-pressed'),
        collapsedPressed: document
          .querySelector('[data-hub-mode="collapsed"]')
          .getAttribute('aria-pressed'),
      };
    });

    assert(initial.mode === 'separated', `Expected separated hubs by default, got "${initial.mode}".`);
    assert(initial.separatedPressed === 'true', 'Separated Hubs toggle is not pressed by default.');
    assert(initial.collapsedPressed === 'false', 'Collapsed Hubs toggle should be unpressed by default.');
    assert(initial.clusters.length >= 2, 'Expected multiple communities in the graph.');

    for (let i = 0; i < initial.clusters.length; i++) {
      for (let j = i + 1; j < initial.clusters.length; j++) {
        const a = initial.clusters[i];
        const b = initial.clusters[j];
        assert(
          !circleOverlaps(a, b),
          `Community clusters overlap: "${a.name}" (${a.cid}) and "${b.name}" (${b.cid}).`
        );
      }
    }

    const clusterById = new Map(initial.clusters.map(cluster => [cluster.cid, cluster]));
    let containedNodes = 0;
    for (const [nodeId, cid] of Object.entries(initial.nodeCommunities)) {
      const cluster = clusterById.get(cid);
      const position = initial.positions[nodeId];
      assert(cluster, `Missing cluster metadata for community ${cid}.`);
      assert(position, `Missing position for node ${nodeId}.`);
      const distance = Math.hypot(position.x - cluster.x, position.y - cluster.y);
      assert(
        distance <= cluster.radius + 0.5,
        `Node ${nodeId} escaped its community cluster (${distance.toFixed(1)} > ${cluster.radius.toFixed(1)}).`
      );
      containedNodes++;
    }
    assert(containedNodes > 0, 'No node positions were returned.');
    assert(
      initial.state.visibleOriginalNodes === containedNodes,
      `Expected ${containedNodes} visible member nodes, got ${initial.state.visibleOriginalNodes}.`
    );
    assert(initial.state.visibleHubs === 0, 'Summary hubs should be hidden in separated mode.');
    assert(initial.state.visibleLabels > 0, 'Expected readable community labels in separated mode.');

    await page.screenshot({ path: `${screenshotBase}-separated.png`, fullPage: false });

    const collapsed = await page.evaluate(async () => {
      const organizer = window.__graphifyOrganizer;
      organizer.setMode('collapsed');
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const state = organizer.state();
      return {
        mode: state.mode,
        state,
        summary: organizer.summary(),
        grid: organizer.grid,
        separatedPressed: document
          .querySelector('[data-hub-mode="separated"]')
          .getAttribute('aria-pressed'),
        collapsedPressed: document
          .querySelector('[data-hub-mode="collapsed"]')
          .getAttribute('aria-pressed'),
        hintVisible: !document.getElementById('layout-hint').hidden,
      };
    });

    assert(collapsed.mode === 'collapsed', `Expected collapsed hubs, got "${collapsed.mode}".`);
    assert(collapsed.separatedPressed === 'false', 'Separated toggle should be unpressed in collapsed mode.');
    assert(collapsed.collapsedPressed === 'true', 'Collapsed toggle should be pressed in collapsed mode.');
    assert(collapsed.hintVisible, 'The click-to-expand hint should be visible in collapsed mode.');
    assert(
      collapsed.state.visibleOriginalNodes === 0,
      'Member nodes must be hidden in collapsed mode.'
    );
    assert(
      collapsed.state.visibleHubs === initial.clusters.length,
      `Expected ${initial.clusters.length} summary hubs, got ${collapsed.state.visibleHubs}.`
    );
    assert(
      collapsed.state.visibleAggregateEdges > 0,
      'Expected aggregated inter-community edges in collapsed mode.'
    );
    assert(
      collapsed.state.visibleLabels === 0,
      'Cluster labels should be hidden while summary hubs are shown.'
    );
    assert(
      collapsed.summary.every(hub => hub.label.includes('nodes')),
      'Every summary hub should expose its node count in its label.'
    );
    assert(
      collapsed.summary.some(hub => hub.externalEdges > 0),
      'Expected summary hubs to expose inter-community edge counts.'
    );

    const minHubGap = Math.min(collapsed.grid.hubCellWidth, collapsed.grid.hubCellHeight) - 1;
    for (let i = 0; i < collapsed.summary.length; i++) {
      for (let j = i + 1; j < collapsed.summary.length; j++) {
        const a = collapsed.summary[i];
        const b = collapsed.summary[j];
        assert(
          Math.hypot(a.x - b.x, a.y - b.y) >= minHubGap,
          `Collapsed hubs overlap: "${a.name}" and "${b.name}".`
        );
      }
    }

    await page.screenshot({ path: `${screenshotBase}-collapsed.png`, fullPage: false });

    const target = await page.evaluate(() => {
      const organizer = window.__graphifyOrganizer;
      const graphRect = document.getElementById('graph').getBoundingClientRect();
      const candidates = organizer.summary()
        .map(hub => ({ ...hub, screen: organizer.hubScreenPosition(hub.cid) }))
        .filter(hub =>
          hub.screen.x > graphRect.left + 40 &&
          hub.screen.x < graphRect.right - 40 &&
          hub.screen.y > graphRect.top + 40 &&
          hub.screen.y < graphRect.bottom - 40
        )
        .sort((a, b) => b.externalEdges - a.externalEdges);
      return candidates[0] || null;
    });
    assert(target, 'Could not find a visible summary hub to click.');

    await page.mouse.click(target.screen.x, target.screen.y);
    await page.waitForFunction(
      () => window.__graphifyOrganizer.state().mode === 'separated',
      null,
      { timeout: 10_000 }
    );
    const expanded = await page.evaluate(() => {
      const organizer = window.__graphifyOrganizer;
      const state = organizer.state();
      return {
        state,
        info: document.getElementById('info-content').textContent || '',
      };
    });
    assert(
      expanded.state.visibleOriginalNodes > 0,
      'Clicking a collapsed hub did not reveal member nodes.'
    );
    assert(
      expanded.info.includes('Expanded from collapsed hubs'),
      'Hub click did not expand the community inspector.'
    );

    await page.screenshot({ path: `${screenshotBase}-expanded.png`, fullPage: false });

    assert(pageErrors.length === 0, `Page errors:\n${pageErrors.join('\n')}`);
    assert(consoleErrors.length === 0, `Console errors:\n${consoleErrors.join('\n')}`);

    const summary = {
      input,
      communities: initial.clusters.length,
      nodes: containedNodes,
      separatedLabels: initial.state.visibleLabels,
      collapsedHubs: collapsed.state.visibleHubs,
      aggregateEdges: collapsed.state.visibleAggregateEdges,
      clickedHub: target.name,
      clusterWorld: `${Math.round(initial.grid.clusterWidth)}x${Math.round(initial.grid.clusterHeight)}`,
      screenshots: [
        `${screenshotBase}-separated.png`,
        `${screenshotBase}-collapsed.png`,
        `${screenshotBase}-expanded.png`,
      ],
    };
    console.log('Graphify layout verification passed.');
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(`verify-graphify-layout: ${error.message}`);
  process.exit(1);
});

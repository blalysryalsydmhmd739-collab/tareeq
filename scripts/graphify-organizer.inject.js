/*
 * Graphify community organizer runtime.
 *
 * This file is injected into graphify-out/graph.html by
 * scripts/organize-graphify.mjs. It turns the generated vis-network page into
 * a set of clearly separated community clusters and adds a
 * Separated Hubs / Collapsed Hubs switch to the sidebar.
 *
 * The page is self-contained, so everything here runs against the globals the
 * generator already created: RAW_NODES, RAW_EDGES, LEGEND, nodesDS, edgesDS,
 * network and hiddenCommunities.
 */
(function () {
  'use strict';

  if (window.__graphifyOrganizer) return;

  const VERSION = 1;
  const STORAGE_KEY = 'graphify-hub-mode';

  const NODE_SPACING = 30;      // minimum spacing inside a community
  const CLUSTER_PAD = 34;       // empty ring around each community
  const CLUSTER_GAP = 46;       // whitespace between community cells
  const LABEL_BAND = 56;        // reserved room for a cluster label
  const LABEL_FONT = 32;
  const LABEL_MIN_COUNT = 5;    // label larger communities in separated mode
  const RELAX_ITERATIONS = 90;
  const INTRA_SPRING = 42;

  const HUB_COLS = 9;
  const HUB_CELL_W = 360;
  const HUB_CELL_H = 210;
  const HUB_FONT = 46;

  // Graphify uses top-level `const`, which creates lexical globals rather than
  // properties on window. Reference them by name instead of window[name].
  if (
    typeof RAW_NODES === 'undefined' ||
    typeof RAW_EDGES === 'undefined' ||
    typeof LEGEND === 'undefined' ||
    typeof nodesDS === 'undefined' ||
    typeof edgesDS === 'undefined' ||
    typeof network === 'undefined' ||
    typeof hiddenCommunities === 'undefined'
  ) {
    console.warn('[graphify-organizer] expected graphify globals are missing');
    return;
  }

  const container = document.getElementById('graph');
  if (!container) return;

  function esc(value) {
    return String(value).replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[ch]));
  }

  function shortName(value, max) {
    const name = String(value || 'Community').trim();
    return name.length > max ? name.slice(0, max - 1) + '…' : name;
  }

  function pairKey(a, b) {
    return a < b ? a + '|' + b : b + '|' + a;
  }

  function readTheme() {
    const styles = getComputedStyle(document.documentElement);
    return {
      text: (styles.getPropertyValue('--node-label') || '').trim() || '#ffffff',
      bg: (styles.getPropertyValue('--bg') || '').trim() || '#0f0f1a',
    };
  }

  const theme = readTheme();
  const legendById = new Map(LEGEND.map(item => [Number(item.cid), item]));
  const nodeById = new Map();
  const communityById = new Map();

  for (const node of RAW_NODES) {
    nodeById.set(node.id, node);
    const cid = Number(node.community == null ? 0 : node.community);
    let community = communityById.get(cid);
    if (!community) {
      const legend = legendById.get(cid);
      community = {
        cid,
        name: (legend && legend.label) || node.community_name || ('Community ' + cid),
        color: (legend && legend.color) || (node.color && node.color.background) || '#64748b',
        nodes: [],
      };
      communityById.set(cid, community);
    }
    community.nodes.push(node);
  }

  const communities = Array.from(communityById.values())
    .sort((a, b) => b.nodes.length - a.nodes.length || a.cid - b.cid);

  for (const community of communities) {
    community.nodes.sort((a, b) => {
      const degree = (b.degree || 0) - (a.degree || 0);
      return degree || String(a.id).localeCompare(String(b.id));
    });
  }

  const pairCounts = new Map();
  const externalLinks = new Map();
  const neighborCommunities = new Map();
  const intraEdges = new Map();
  const edgeCommunity = new Map();

  for (let index = 0; index < RAW_EDGES.length; index++) {
    const edge = RAW_EDGES[index];
    const from = nodeById.get(edge.from);
    const to = nodeById.get(edge.to);
    if (!from || !to) {
      edgeCommunity.set(index, null);
      continue;
    }
    const a = Number(from.community == null ? 0 : from.community);
    const b = Number(to.community == null ? 0 : to.community);
    edgeCommunity.set(index, [a, b]);
    if (a === b) {
      let list = intraEdges.get(a);
      if (!list) intraEdges.set(a, list = []);
      list.push([edge.from, edge.to]);
      continue;
    }
    const key = pairKey(a, b);
    pairCounts.set(key, (pairCounts.get(key) || 0) + 1);
    externalLinks.set(a, (externalLinks.get(a) || 0) + 1);
    externalLinks.set(b, (externalLinks.get(b) || 0) + 1);
    let neighbors = neighborCommunities.get(a);
    if (!neighbors) neighborCommunities.set(a, neighbors = new Set());
    neighbors.add(b);
    neighbors = neighborCommunities.get(b);
    if (!neighbors) neighborCommunities.set(b, neighbors = new Set());
    neighbors.add(a);
  }

  // Deterministic community-local force layout. The "forceX/forceY" behaviour
  // is implemented as centring pulls toward (0, 0); nodes are moved into world
  // space only after the cluster is packed, which is what keeps communities
  // apart and prevents the central hairball.
  function layoutCluster(community) {
    const nodes = community.nodes;
    const positions = new Map();
    const total = nodes.length;

    nodes.forEach((node, index) => {
      const radius = NODE_SPACING * Math.sqrt(index) * 0.96;
      const angle = index * 2.399963229728653; // golden angle
      positions.set(node.id, {
        x: radius * Math.cos(angle),
        y: radius * Math.sin(angle),
      });
    });

    const springs = intraEdges.get(community.cid) || [];
    const baseRadius = CLUSTER_PAD + NODE_SPACING * Math.sqrt(total);
    const limit = Math.max(NODE_SPACING, baseRadius - 12);

    for (let iteration = 0; iteration < RELAX_ITERATIONS; iteration++) {
      for (let i = 0; i < nodes.length; i++) {
        const p = positions.get(nodes[i].id);
        for (let j = i + 1; j < nodes.length; j++) {
          const q = positions.get(nodes[j].id);
          let dx = q.x - p.x;
          let dy = q.y - p.y;
          let distanceSq = dx * dx + dy * dy;
          if (distanceSq >= NODE_SPACING * NODE_SPACING) continue;
          let distance = Math.sqrt(distanceSq);
          if (distance < 0.001) {
            // Fully coincident points need a deterministic nudge.
            dx = ((i + 1) % 7) - 3;
            dy = ((j + 1) % 5) - 2;
            distance = Math.sqrt(dx * dx + dy * dy) || 1;
          }
          const push = ((NODE_SPACING - distance) / distance) * 0.5;
          const ox = dx * push;
          const oy = dy * push;
          p.x -= ox;
          p.y -= oy;
          q.x += ox;
          q.y += oy;
        }
      }

      for (const [fromId, toId] of springs) {
        const p = positions.get(fromId);
        const q = positions.get(toId);
        if (!p || !q) continue;
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const distance = Math.sqrt(dx * dx + dy * dy) || 0.001;
        const force = ((distance - INTRA_SPRING) / distance) * 0.06;
        const ox = dx * force * 0.5;
        const oy = dy * force * 0.5;
        p.x += ox;
        p.y += oy;
        q.x -= ox;
        q.y -= oy;
      }

      for (const node of nodes) {
        const p = positions.get(node.id);
        p.x *= 0.988;
        p.y *= 0.988;
        const distance = Math.sqrt(p.x * p.x + p.y * p.y);
        if (distance > limit) {
          p.x = (p.x / distance) * limit;
          p.y = (p.y / distance) * limit;
        }
      }
    }

    let meanX = 0;
    let meanY = 0;
    let maxRadius = 0;
    for (const p of positions.values()) {
      meanX += p.x;
      meanY += p.y;
    }
    meanX /= total;
    meanY /= total;
    for (const p of positions.values()) {
      p.x -= meanX;
      p.y -= meanY;
      maxRadius = Math.max(maxRadius, Math.sqrt(p.x * p.x + p.y * p.y));
    }

    community.positions = positions;
    community.radius = Math.max(54, maxRadius + 24);
  }

  function estimateLabelWidth(text) {
    return Math.min(560, Math.ceil(String(text).length * LABEL_FONT * 0.56) + 18);
  }

  function packCommunities() {
    const items = communities.map(community => {
      const showLabel = community.nodes.length >= LABEL_MIN_COUNT;
      const label = showLabel ? shortName(community.name, 20) : '';
      const labelWidth = showLabel ? estimateLabelWidth(label) : 0;
      return {
        cid: community.cid,
        name: community.name,
        color: community.color,
        count: community.nodes.length,
        nodes: community.nodes,
        positions: community.positions,
        radius: community.radius,
        showLabel,
        label,
        cellW: Math.max(community.radius * 2, labelWidth) + CLUSTER_GAP,
        cellH: community.radius * 2 + (showLabel ? LABEL_BAND : 0) + CLUSTER_GAP,
      };
    });

    const totalArea = items.reduce((sum, item) => sum + item.cellW * item.cellH, 0);
    const targetWidth = Math.max(1800, Math.sqrt(totalArea) * 1.15);
    const sorted = items.slice().sort((a, b) =>
      b.cellH - a.cellH || b.count - a.count || a.cid - b.cid);

    // Shelf packing: deterministic, gap-safe, and easy to reason about.
    const rows = [];
    let row = { items: [], width: 0, height: 0 };
    let x = 0;
    for (const item of sorted) {
      if (x > 0 && x + item.cellW > targetWidth) {
        rows.push(row);
        row = { items: [], width: 0, height: 0 };
        x = 0;
      }
      item.left = x;
      item.top = 0;
      row.items.push(item);
      row.width = x + item.cellW;
      row.height = Math.max(row.height, item.cellH);
      x += item.cellW;
    }
    if (row.items.length) rows.push(row);

    let y = 0;
    let totalWidth = 0;
    for (const packedRow of rows) {
      for (const item of packedRow.items) item.top = y;
      y += packedRow.height;
      totalWidth = Math.max(totalWidth, packedRow.width);
    }
    const totalHeight = y;

    for (const packedRow of rows) {
      const shift = (totalWidth - packedRow.width) / 2;
      for (const item of packedRow.items) item.left += shift;
    }

    const offsetX = -totalWidth / 2;
    const offsetY = -totalHeight / 2;
    for (const item of items) {
      item.left += offsetX;
      item.top += offsetY;
      const topPad = item.showLabel ? LABEL_BAND : 0;
      item.cx = item.left + item.cellW / 2;
      item.cy = item.top + topPad + item.radius + CLUSTER_GAP / 2;
    }

    return { items, totalWidth, totalHeight };
  }

  for (const community of communities) layoutCluster(community);

  const layout = packCommunities();
  const items = layout.items;
  const itemByCid = new Map(items.map(item => [item.cid, item]));
  const separatedPositions = new Map();
  const nodeUpdates = [];

  for (const item of items) {
    const community = communityById.get(item.cid);
    for (const node of community.nodes) {
      const local = item.positions.get(node.id);
      const position = { x: item.cx + local.x, y: item.cy + local.y };
      separatedPositions.set(node.id, position);
      nodeUpdates.push({ id: node.id, x: position.x, y: position.y });
    }
  }

  // Stop the generator's physics before replacing its seed positions.
  if (typeof network.stopSimulation === 'function') network.stopSimulation();
  network.setOptions({ physics: { enabled: false } });
  nodesDS.update(nodeUpdates);

  // Collapsed-hub grid. It is intentionally separate from the cluster packing:
  // summary nodes need wider cells so their two-line labels stay readable.
  const hubItems = items.slice().sort((a, b) =>
    b.count - a.count || a.cid - b.cid);
  const hubRows = Math.max(1, Math.ceil(hubItems.length / HUB_COLS));
  const hubGridWidth = HUB_COLS * HUB_CELL_W;
  const hubGridHeight = hubRows * HUB_CELL_H;
  hubItems.forEach((item, index) => {
    const row = Math.floor(index / HUB_COLS);
    const column = index % HUB_COLS;
    const inRow = Math.min(HUB_COLS, hubItems.length - row * HUB_COLS);
    const rowShift = ((HUB_COLS - inRow) * HUB_CELL_W) / 2;
    item.hubX = -hubGridWidth / 2 + rowShift + HUB_CELL_W * (column + 0.5);
    item.hubY = -hubGridHeight / 2 + HUB_CELL_H * (row + 0.5);
  });

  const labelNodes = [];
  const hubNodes = [];
  const aggEdges = [];

  for (const item of items) {
    if (item.showLabel) {
      labelNodes.push({
        id: '__group_label__' + item.cid,
        label: item.label,
        shape: 'text',
        x: item.cx,
        y: item.cy - item.radius - 26,
        font: { size: LABEL_FONT, color: theme.text, strokeWidth: 3, strokeColor: theme.bg },
        hidden: true,
        selectable: false,
        physics: false,
        fixed: true,
        title: item.name + ' — ' + item.count + ' nodes',
        community: item.cid,
        community_name: item.name,
        __organizerLabel: true,
      });
    }

    const external = externalLinks.get(item.cid) || 0;
    const neighbors = neighborCommunities.get(item.cid);
    const neighborCount = neighbors ? neighbors.size : 0;
    const title = '<b>' + esc(item.name) + '</b><br>' +
      item.count + ' nodes<br>' +
      neighborCount + ' neighbouring communities<br>' +
      external + ' inter-community edges';

    hubNodes.push({
      id: '__hub__' + item.cid,
      label: shortName(item.name, 14) + '\n' + item.count + ' nodes',
      title,
      x: item.hubX,
      y: item.hubY,
      shape: 'dot',
      size: Math.min(46, 20 + Math.log2(item.count + 1) * 5),
      borderWidth: 2,
      color: {
        background: item.color,
        border: item.color,
        highlight: { background: '#ffffff', border: item.color },
        hover: { background: '#ffffff', border: item.color },
      },
      font: { size: HUB_FONT, color: theme.text, strokeWidth: 3, strokeColor: theme.bg },
      hidden: true,
      physics: false,
      fixed: true,
      community: item.cid,
      community_name: item.name,
      degree: external,
      member_count: item.count,
      __organizerHub: true,
    });
  }

  for (const [key, count] of pairCounts) {
    const parts = key.split('|');
    const a = Number(parts[0]);
    const b = Number(parts[1]);
    const first = itemByCid.get(a);
    const second = itemByCid.get(b);
    if (!first || !second) continue;
    const showCount = count >= 5;
    aggEdges.push({
      id: '__agg__' + a + '__' + b,
      from: '__hub__' + a,
      to: '__hub__' + b,
      label: showCount ? String(count) : '',
      title: esc(first.name) + ' ↔ ' + esc(second.name) + '<br>' + count + ' inter-community edges',
      width: 1 + Math.log2(count + 1) * 1.15,
      dashes: false,
      color: {
        color: '#94a3b8',
        opacity: showCount ? 0.5 : 0.28,
        highlight: '#f59e0b',
        hover: '#f59e0b',
      },
      arrows: { to: { enabled: false } },
      font: {
        size: 34,
        color: '#cbd5e1',
        strokeWidth: 3,
        strokeColor: theme.bg,
        align: 'middle',
      },
      hidden: true,
      smooth: { type: 'continuous', roundness: 0.16 },
      __organizerAggregate: true,
      __fromCommunity: a,
      __toCommunity: b,
    });
  }

  nodesDS.add(labelNodes.concat(hubNodes));
  edgesDS.add(aggEdges);

  function isCommunityHidden(cid) {
    return hiddenCommunities.has(cid);
  }

  function membersVisible(cid) {
    return !isCommunityHidden(cid);
  }

  function labelId(cid) { return '__group_label__' + cid; }
  function hubId(cid) { return '__hub__' + cid; }

  function applyMode() {
    const separated = mode === 'separated';
    const nodeChanges = [];
    for (const node of RAW_NODES) {
      const cid = Number(node.community == null ? 0 : node.community);
      nodeChanges.push({
        id: node.id,
        hidden: separated ? !membersVisible(cid) : true,
      });
    }
    for (const label of labelNodes) {
      nodeChanges.push({
        id: label.id,
        hidden: !separated || !membersVisible(label.community),
      });
    }
    for (const hub of hubNodes) {
      nodeChanges.push({
        id: hub.id,
        hidden: separated || !membersVisible(hub.community),
      });
    }
    nodesDS.update(nodeChanges);

    const edgeChanges = [];
    for (let index = 0; index < RAW_EDGES.length; index++) {
      const pair = edgeCommunity.get(index);
      let hidden = !separated;
      if (separated && pair) {
        hidden = !membersVisible(pair[0]) || !membersVisible(pair[1]);
      }
      edgeChanges.push({ id: index, hidden });
    }
    for (const edge of aggEdges) {
      edgeChanges.push({
        id: edge.id,
        hidden:
          separated ||
          !membersVisible(edge.__fromCommunity) ||
          !membersVisible(edge.__toCommunity),
      });
    }
    edgesDS.update(edgeChanges);

    document.querySelectorAll('[data-hub-mode]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.hubMode === mode));
    });
    const hint = document.getElementById('layout-hint');
    if (hint) hint.hidden = separated;
  }

  function visibleIdsForCurrentMode() {
    const ids = [];
    if (mode === 'separated') {
      for (const node of RAW_NODES) {
        const cid = Number(node.community == null ? 0 : node.community);
        if (membersVisible(cid)) ids.push(node.id);
      }
      for (const label of labelNodes) {
        if (membersVisible(label.community)) ids.push(label.id);
      }
    } else {
      for (const hub of hubNodes) {
        if (membersVisible(hub.community)) ids.push(hub.id);
      }
    }
    return ids;
  }

  function fitCurrent() {
    const ids = visibleIdsForCurrentMode();
    if (!ids.length) return;
    network.fit({ nodes: ids, animation: false });
    // fit() is tight to node bounds; pull back slightly so labels and hub
    // captions are not clipped at the viewport edge.
    const scale = network.getScale();
    if (scale > 0) {
      network.moveTo({
        position: network.getViewPosition(),
        scale: scale * 0.92,
        animation: false,
      });
    }
  }

  function setMode(next, options) {
    mode = next === 'collapsed' ? 'collapsed' : 'separated';
    applyMode();
    try { localStorage.setItem(STORAGE_KEY, mode); } catch (error) { /* ignore */ }
    if (!options || options.fit !== false) fitCurrent();
  }

  function expandCommunity(cid) {
    const item = itemByCid.get(cid);
    if (!item) return;
    setMode('separated', { fit: false });
    const ids = [];
    for (const node of item.nodes) {
      if (membersVisible(cid)) ids.push(node.id);
    }
    if (item.showLabel && membersVisible(cid)) ids.push(labelId(cid));
    if (ids.length) {
      network.fit({ nodes: ids, animation: false });
      network.moveTo({
        position: network.getViewPosition(),
        scale: Math.min(1.2, network.getScale() * 0.9),
        animation: false,
      });
    }
    const info = document.getElementById('info-content');
    if (info) {
      info.innerHTML =
        '<div class="field"><b>' + esc(item.name) + '</b></div>' +
        '<div class="field">Community: ' + item.count + ' nodes</div>' +
        '<div class="field">Inter-community edges: ' + (externalLinks.get(cid) || 0) + '</div>' +
        '<div class="field" style="color:var(--text-2);font-size:11px">Expanded from collapsed hubs</div>';
    }
  }

  // The generator's own showInfo() assumes every node is a file node. Keep
  // organizer-only nodes (cluster captions, summary hubs) from opening a
  // nonsensical inspector panel.
  if (typeof window.showInfo === 'function') {
    const originalShowInfo = window.showInfo;
    window.showInfo = function (nodeId) {
      if (String(nodeId).indexOf('__') === 0) return;
      return originalShowInfo(nodeId);
    };
  }

  network.on('click', params => {
    if (mode !== 'collapsed' || !params.nodes || !params.nodes.length) return;
    const clicked = String(params.nodes[0]);
    if (clicked.indexOf('__hub__') === 0) {
      expandCommunity(Number(clicked.slice('__hub__'.length)));
    }
  });

  // Search results focus hidden member nodes while collapsed. Switch back to
  // the separated layout in the capture phase so the generator's existing
  // search click handler has a visible target.
  document.addEventListener('click', event => {
    if (mode !== 'collapsed' || !event.target.closest) return;
    if (event.target.closest('.search-item')) setMode('separated');
  }, true);

  // Legend checkboxes hide nodes directly; reapply the mode so organizer nodes
  // and aggregate edges follow the same visibility rules.
  document.addEventListener('change', event => {
    if (!event.target || !event.target.classList) return;
    if (event.target.classList.contains('legend-cb') || event.target.id === 'select-all-cb') {
      applyMode();
    }
  });

  function installStyle() {
    if (document.getElementById('graphify-organizer-style')) return;
    const style = document.createElement('style');
    style.id = 'graphify-organizer-style';
    style.textContent = `
      #layout-wrap { display: flex; gap: 4px; padding: 8px 12px; border-bottom: 1px solid var(--border); }
      #layout-wrap button { flex: 1; background: var(--bg); color: var(--text-2); border: 1px solid var(--input-border); border-radius: 4px; padding: 4px 0; font-size: 11px; cursor: pointer; }
      #layout-wrap button:hover { color: var(--text); }
      #layout-wrap button[aria-pressed="true"] { background: #4E79A7; border-color: #4E79A7; color: #fff; }
      #layout-wrap button:focus-visible { outline: 2px solid #93c5fd; outline-offset: 1px; }
      #layout-hint { padding: 6px 12px; border-bottom: 1px solid var(--border); font-size: 11px; color: var(--muted); }
    `;
    document.head.appendChild(style);
  }

  function installControls() {
    if (document.getElementById('layout-wrap')) return;
    const themeWrap = document.getElementById('theme-wrap');
    if (!themeWrap) return;
    const wrap = document.createElement('div');
    wrap.id = 'layout-wrap';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'Community hub layout');
    wrap.innerHTML =
      '<button type="button" data-hub-mode="separated" aria-pressed="true">Separated Hubs</button>' +
      '<button type="button" data-hub-mode="collapsed" aria-pressed="false">Collapsed Hubs</button>';
    themeWrap.insertAdjacentElement('afterend', wrap);

    const hint = document.createElement('div');
    hint.id = 'layout-hint';
    hint.textContent = 'Click a community hub to expand it';
    hint.hidden = true;
    wrap.insertAdjacentElement('afterend', hint);

    wrap.addEventListener('click', event => {
      const button = event.target.closest('[data-hub-mode]');
      if (!button) return;
      setMode(button.dataset.hubMode);
    });
  }

  // Keep organizer labels legible after the theme toggle changes --bg/--text.
  const themeObserver = new MutationObserver(() => {
    const colors = readTheme();
    const nodeChanges = [];
    for (const label of labelNodes) {
      nodeChanges.push({
        id: label.id,
        font: Object.assign({}, label.font, { color: colors.text, strokeColor: colors.bg }),
      });
    }
    for (const hub of hubNodes) {
      nodeChanges.push({
        id: hub.id,
        font: Object.assign({}, hub.font, { color: colors.text, strokeColor: colors.bg }),
      });
    }
    if (nodeChanges.length) nodesDS.update(nodeChanges);
    if (aggEdges.length) {
      edgesDS.update(aggEdges.map(edge => ({
        id: edge.id,
        font: Object.assign({}, edge.font, { strokeColor: colors.bg }),
      })));
    }
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  let mode = 'separated';
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'collapsed' || saved === 'separated') mode = saved;
  } catch (error) { /* ignore */ }

  installStyle();
  installControls();
  applyMode();
  fitCurrent();

  window.__graphifyOrganizer = {
    version: VERSION,
    getMode: () => mode,
    setMode: (next, options) => setMode(next, options),
    expand: cid => expandCommunity(Number(cid)),
    fit: fitCurrent,
    clusters: () => items.map(item => ({
      cid: item.cid,
      name: item.name,
      count: item.count,
      color: item.color,
      x: item.cx,
      y: item.cy,
      radius: item.radius,
      labelled: item.showLabel,
      externalEdges: externalLinks.get(item.cid) || 0,
    })),
    summary: () => hubItems.map(item => ({
      cid: item.cid,
      name: item.name,
      count: item.count,
      externalEdges: externalLinks.get(item.cid) || 0,
      x: item.hubX,
      y: item.hubY,
      label: shortName(item.name, 14) + '\\n' + item.count + ' nodes',
    })),
    nodeCommunities: () => {
      const map = {};
      for (const node of RAW_NODES) {
        map[node.id] = Number(node.community == null ? 0 : node.community);
      }
      return map;
    },
    positions: () => {
      const positions = network.getPositions(RAW_NODES.map(node => node.id));
      const result = {};
      for (const node of RAW_NODES) {
        const position = positions[node.id];
        if (position) result[node.id] = { x: position.x, y: position.y };
      }
      return result;
    },
    state: () => {
      const allNodes = nodesDS.get();
      const visibleNodes = allNodes.filter(node => !node.hidden);
      const allEdges = edgesDS.get();
      return {
        mode,
        nodeCount: allNodes.length,
        edgeCount: allEdges.length,
        visibleOriginalNodes: visibleNodes.filter(node => String(node.id).indexOf('__') !== 0).length,
        visibleLabels: visibleNodes.filter(node => node.__organizerLabel).length,
        visibleHubs: visibleNodes.filter(node => node.__organizerHub).length,
        visibleAggregateEdges: allEdges.filter(edge => !edge.hidden && edge.__organizerAggregate).length,
        visibleEdges: allEdges.filter(edge => !edge.hidden).length,
        hiddenCommunities: Array.from(hiddenCommunities),
      };
    },
    hubScreenPosition: cid => {
      const position = network.canvasToDOM(network.getPosition(hubId(cid)));
      const rect = container.getBoundingClientRect();
      return { x: rect.left + position.x, y: rect.top + position.y };
    },
    grid: {
      hubColumns: HUB_COLS,
      hubCellWidth: HUB_CELL_W,
      hubCellHeight: HUB_CELL_H,
      hubRows,
      hubGridWidth,
      hubGridHeight,
      clusterWidth: layout.totalWidth,
      clusterHeight: layout.totalHeight,
    },
  };

  // Expose a tiny marker so the post-processor/check command can tell the
  // runtime actually loaded (not just that the script tag was injected).
  document.documentElement.setAttribute('data-graphify-organizer', String(VERSION));
})();

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

// Issue #9 (phase 1): object locking + z-order (stacking) with persisted state.

test("z-order helper reorders arrays and no-ops when already in place", async () => {
  const layers = await read("app/model/layers.ts");
  assert.match(layers, /export function reorderById/);
  assert.match(layers, /export type ReorderOp/);
  // front/back/forward/backward are the four supported operations
  for (const op of ["front", "back", "forward", "backward"]) {
    assert.match(layers, new RegExp(`"${op}"`));
  }
  // returns the original reference on a no-op so an empty undo step is not recorded
  assert.match(layers, /return list;/);
});

test("reorder is a document command applied by the pure reducer", async () => {
  const commands = await read("app/model/commands.ts");
  assert.match(commands, /"object\.reorder"/);
  assert.match(commands, /reorderById\(project\.nodes/);
  assert.match(commands, /reorderById\(project\.containers/);
});

test("locked is a persisted, migration-safe field on nodes and containers", async () => {
  const types = await read("app/model/types.ts");
  // appears on both SystemNode and DiagramContainer
  const matches = types.match(/locked\?: boolean/g) ?? [];
  assert.ok(matches.length >= 2, "locked should be declared on both nodes and containers");
});

test("interaction hooks keep locked objects selectable but immovable", async () => {
  const [nodeHook, containerHook, guides, selectionSet] = await Promise.all([
    read("app/hooks/useDiagramInteractions.ts"),
    read("app/hooks/useContainerInteractions.ts"),
    read("app/model/guides.ts"),
    read("app/hooks/useSelectionSet.ts"),
  ]);
  // the grabbed object is gated after selection so inspection still works
  assert.match(nodeHook, /if \(node\.locked\) return;/);
  assert.match(containerHook, /if \(container\.locked\) return;/);
  // locked members of a multi-selection stay put during a group drag (groupDragContext skips them)
  assert.match(guides, /!object\.locked/);
  // resize is blocked too
  assert.match(nodeHook, /node\.locked\) return/);
  assert.match(containerHook, /container\.locked\) return/);
  // every move path honors locking: align, distribute, AND keyboard nudge filter out locked objects
  const nudge = selectionSet.slice(selectionSet.indexOf("const nudge"), selectionSet.indexOf("const nudge") + 400);
  assert.match(nudge, /filter\(\(box\) => !isLocked\(box\.ref\)\)/);
});

test("no-op reorder keeps the same project reference so it records no undo step", async () => {
  const commands = await read("app/model/commands.ts");
  // the object.reorder reducer returns `project` unchanged when reorderById is a no-op
  assert.match(commands, /nodes === project\.nodes \? project/);
  assert.match(commands, /containers === project\.containers \? project/);
});

test("properties panel exposes lock toggle and stacking controls", async () => {
  const inspector = await read("app/components/PropertiesInspector.tsx");
  assert.match(inspector, /onReorder/);
  assert.match(inspector, /Lock position/);
  assert.match(inspector, /ArrangeSection/);
  // wired for both node and container selections
  assert.match(inspector, /type: "node", id: selectedNode\.id/);
  assert.match(inspector, /type: "container", id: selectedContainer\.id/);
});

test("canvas renders a lock affordance on locked objects", async () => {
  const [node, container] = await Promise.all([
    read("app/components/canvas/SystemNode.tsx"),
    read("app/components/canvas/ContainerLayer.tsx"),
  ]);
  assert.match(node, /node\.locked \? "locked" : ""/);
  assert.match(node, /lock-badge/);
  assert.match(container, /container\.locked \? "locked" : ""/);
});

// Issue #9 (phase 2): layer visibility + the Layers panel.

test("hidden is a persisted, migration-safe field on nodes and containers", async () => {
  const types = await read("app/model/types.ts");
  const matches = types.match(/hidden\?: boolean/g) ?? [];
  assert.ok(matches.length >= 2, "hidden should be declared on both nodes and containers");
});

test("visibility is a batched document command applied by the pure reducer", async () => {
  const commands = await read("app/model/commands.ts");
  assert.match(commands, /"objects\.setHidden"/);
  // one command carries many refs so a category toggle is a single undo step
  assert.match(commands, /refs: SelectionRef\[\]; hidden: boolean/);
  assert.match(commands, /hidden: command\.hidden/);
});

test("canvas layers skip hidden objects and their connections", async () => {
  const [nodeLayer, containerLayer, app] = await Promise.all([
    read("app/components/canvas/SystemNodeLayer.tsx"),
    read("app/components/canvas/ContainerLayer.tsx"),
    read("app/DiagramApp.tsx"),
  ]);
  assert.match(nodeLayer, /if \(node\.hidden\) return null/);
  assert.match(containerLayer, /if \(container\.hidden\) return null/);
  // connections to a hidden node are filtered before ConnectionLayer paints them
  assert.match(app, /hiddenNodes\.has\(edge\.sourceNodeId\)/);
  assert.match(app, /project=\{canvasProject\}/);
});

test("layers panel exposes visibility, lock, and stacking per object", async () => {
  const [panel, toolbar, app] = await Promise.all([
    read("app/components/LayersPanel.tsx"),
    read("app/components/CanvasToolbar.tsx"),
    read("app/DiagramApp.tsx"),
  ]);
  assert.match(panel, /export function LayersPanel/);
  assert.match(panel, /onSetHidden/);
  assert.match(panel, /onSetLocked/);
  assert.match(panel, /onReorder/);
  // a category header toggles every object in the group at once
  assert.match(panel, /group\.rows\.map\(\(row\) => row\.ref\)/);
  // toolbar has a layers toggle wired into the shell
  assert.match(toolbar, /onToggleLayers/);
  assert.match(app, /<LayersPanel/);
  assert.match(app, /objects\.setHidden/);
});

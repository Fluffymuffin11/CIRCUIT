import type { Project, Selection, SelectionRef } from "../model/types";
import type { ReorderOp } from "../model/layers";

type LayersPanelProps = {
  project: Project;
  selection: Selection;
  onSelect: (ref: SelectionRef) => void;
  onSetHidden: (refs: SelectionRef[], hidden: boolean) => void;
  onSetLocked: (ref: SelectionRef, locked: boolean) => void;
  onReorder: (ref: SelectionRef, op: ReorderOp) => void;
  onClose: () => void;
};

type Row = { ref: SelectionRef; name: string; hidden: boolean; locked: boolean };

// The Layers panel (#9) lists every container and system so users can toggle visibility, lock
// objects, and restack them — even when an object is hidden or buried behind another on the canvas.
// Paint order is array order (front = end of the array), so rows are shown front-to-back.
export function LayersPanel({ project, selection, onSelect, onSetHidden, onSetLocked, onReorder, onClose }: LayersPanelProps) {
  const containerRows: Row[] = project.containers.map((c) => ({ ref: { type: "container", id: c.id }, name: c.name || "Untitled location", hidden: !!c.hidden, locked: !!c.locked }));
  const nodeRows: Row[] = project.nodes.map((n) => ({ ref: { type: "node", id: n.id }, name: n.name || "Untitled system", hidden: !!n.hidden, locked: !!n.locked }));

  const groups: Array<{ label: string; rows: Row[] }> = [
    { label: "Containers", rows: containerRows },
    { label: "Systems", rows: nodeRows },
  ];

  const isActive = (ref: SelectionRef) => selection?.type === ref.type && selection.id === ref.id;

  const renderRow = (row: Row) => (
    <li key={`${row.ref.type}-${row.ref.id}`} className={`layer-row ${isActive(row.ref) ? "active" : ""} ${row.hidden ? "is-hidden" : ""}`}>
      <button className="layer-eye" aria-label={row.hidden ? `Show ${row.name}` : `Hide ${row.name}`} aria-pressed={!row.hidden} title={row.hidden ? "Show" : "Hide"} onClick={() => onSetHidden([row.ref], !row.hidden)}>{row.hidden ? "◌" : "◉"}</button>
      <button className="layer-name" onClick={() => onSelect(row.ref)} title={row.name}>{row.name}</button>
      <span className="layer-actions">
        <button aria-label={`Bring ${row.name} forward`} title="Bring forward" onClick={() => onReorder(row.ref, "forward")}>▲</button>
        <button aria-label={`Send ${row.name} backward`} title="Send backward" onClick={() => onReorder(row.ref, "backward")}>▼</button>
        <button className={row.locked ? "on" : ""} aria-label={row.locked ? `Unlock ${row.name}` : `Lock ${row.name}`} aria-pressed={row.locked} title={row.locked ? "Locked" : "Unlocked"} onClick={() => onSetLocked(row.ref, !row.locked)}>{row.locked ? "🔒" : "🔓"}</button>
      </span>
    </li>
  );

  return (
    <div className="layers-panel" role="region" aria-label="Layers">
      <div className="layers-head">
        <strong>Layers</strong>
        <button className="layers-close" aria-label="Close layers" onClick={onClose}>×</button>
      </div>
      <div className="layers-body">
        {groups.map((group) => {
          const allHidden = group.rows.length > 0 && group.rows.every((row) => row.hidden);
          return (
            <section key={group.label} className="layer-group">
              <div className="layer-group-head">
                <button className="layer-eye" disabled={!group.rows.length} aria-label={allHidden ? `Show all ${group.label}` : `Hide all ${group.label}`} title={allHidden ? "Show all" : "Hide all"} onClick={() => onSetHidden(group.rows.map((row) => row.ref), !allHidden)}>{allHidden ? "◌" : "◉"}</button>
                <span>{group.label}</span>
                <b>{group.rows.length}</b>
              </div>
              {group.rows.length
                ? <ul className="layer-list">{[...group.rows].reverse().map(renderRow)}</ul>
                : <p className="layer-empty">None yet</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}

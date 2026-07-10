import type { Favorite } from "../storage";

export function Drawer({ open, favorites, onClose, onLoad, onDelete }: {
  open: boolean;
  favorites: Favorite[];
  onClose: () => void;
  onLoad: (f: Favorite) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <>
      <div className={"drawer-scrim" + (open ? " on" : "")} onClick={onClose} />
      <aside className={"drawer" + (open ? " on" : "")}>
        <div className="drawer-head">
          <h3>Library · {favorites.length}</h3>
          <button onClick={onClose}>✕</button>
        </div>
        {favorites.length === 0 && <p className="mini" style={{ padding: "0 16px" }}>No saved designs yet. Tune a gradient, then hit <b>Save</b> in the top bar.</p>}
        <div className="fav-list">
          {favorites.map((f) => (
            <div key={f.id} className="fav">
              <img src={f.thumb} alt={f.name} onClick={() => onLoad(f)} />
              <div className="fav-meta">
                <span className="fav-name" onClick={() => onLoad(f)}>{f.name}</span>
                <span className="fav-sub">{f.params.points.length} pts · {f.params.gradientMode} · {f.params.effect}</span>
              </div>
              <button className="fav-del" onClick={() => onDelete(f.id)} title="delete">×</button>
            </div>
          ))}
        </div>
      </aside>
    </>
  );
}

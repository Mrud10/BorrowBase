import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Boxes,
  ClipboardList,
  ArrowRightLeft,
  Clock3,
  History,
  LogOut,
  Plus,
  ArrowRight,
  PackageCheck,
  Menu,
  Search,
  Archive,
  Pencil,
  RefreshCw,
  ChevronRight,
  CalendarDays,
} from "lucide-react";
import {
  api,
  Brand,
  Item,
  Badge,
  date,
  late,
  status,
  initials,
} from "./shared";
import { Login, Dialog } from "./Forms";
import { downloadInventory } from "./inventory.js";
import "./style.css";

const pages = [
  "Overview",
  "Equipment",
  "Requests",
  "Active loans",
  "Overdue",
  "History",
];
const icons = [
  LayoutDashboard,
  Boxes,
  ClipboardList,
  ArrowRightLeft,
  Clock3,
  History,
];
const matches = (value, query) =>
  value.toLowerCase().includes(query.trim().toLowerCase());

function App() {
  const [data, setData] = useState(),
    [demo, setDemo] = useState(false),
    [error, setError] = useState("");
  async function reload() {
    try {
      setData(await api("workspace"));
      setError("");
    } catch (e) {
      if (e.status === 401) setData(null);
      else
        setError("Could not load your workspace. Check the server and retry.");
    }
  }
  useEffect(() => {
    api("config")
      .then((x) => setDemo(x.demo))
      .catch(() => setError("Server unavailable."));
    reload();
  }, []);
  if (error)
    return (
      <main className="login">
        <section>
          {error}
          <button onClick={() => location.reload()}>Retry</button>
        </section>
      </main>
    );
  if (data === undefined)
    return <main className="login">Loading workspace…</main>;
  return data ? (
    <Workspace {...data} reload={reload} />
  ) : (
    <Login demo={demo} reload={reload} />
  );
}
function Workspace({ user, equipment, loans, reload }) {
  const [page, setPage] = useState(0),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("All"),
    [modal, open] = useState(),
    [menu, setMenu] = useState(false),
    [toast, notify] = useState("");
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => notify(""), 3200);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  const admin = user.role === "admin";
  function go(i, f = "All") {
    setPage(i);
    setMenu(false);
    setQuery("");
    setFilter(f);
  }
  const pending = loans
    .filter((l) => l.status === "Pending")
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const active = loans
    .filter((l) => l.status === "Active")
    .sort((a, b) => Date.parse(a.dueDate) - Date.parse(b.dueDate));
  const overdue = active.filter(late);
  const history = loans.filter((l) =>
    ["Returned", "Rejected"].includes(l.status),
  );
  const available = equipment.filter((e) => status(e) === "Available").length;
  const count = equipment.filter((e) => e.busy).length;
  const total = equipment.length;
  const percent = (n) => (total ? (100 * n) / total : 0);
  const cards = [
    ["Total equipment", total, Boxes, 1],
    ["Available", available, PackageCheck, 1, "Available"],
    [admin ? "Active loans" : "My loans", active.length, ArrowRightLeft, 3],
    ["Overdue", overdue.length, Clock3, 4],
  ];
  function table(list, compact = false) {
    const rows = list.filter((l) =>
      matches(
        [
          l.equipment.name,
          l.equipment.assetId,
          l.borrower.name,
          l.borrower.email,
        ].join(" "),
        query,
      ),
    );
    if (!rows.length)
      return <p className="empty">No matching loans or requests.</p>;
    return (
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Equipment</th>
              {admin && <th>Borrower</th>}
              <th>
                {list === pending
                  ? "Duration"
                  : list === history
                    ? "Updated"
                    : "Due date"}
              </th>
              {!compact && <th>Status</th>}
              {admin && list !== history && <th>Action</th>}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, compact ? 4 : undefined).map((l) => (
              <tr key={l._id}>
                <td>
                  <Item item={l.equipment} />
                  {list === history && l.returnCondition && (
                    <small>Returned · {l.returnCondition}</small>
                  )}
                </td>
                {admin && <td>{l.borrower.name}</td>}
                <td className={late(l) ? "danger" : ""}>
                  {list === pending
                    ? l.days + " days"
                    : date(list === history ? l.updatedAt : l.dueDate)}
                </td>
                {!compact && (
                  <td>
                    <Badge value={late(l) ? "Overdue" : l.status} />
                  </td>
                )}
                {admin && list !== history && (
                  <td>
                    <button
                      className="outline"
                      onClick={() =>
                        open({
                          type:
                            list === pending
                              ? "Review request"
                              : "Record return",
                          loan: l,
                        })
                      }
                    >
                      {list === pending ? "Review" : "Return"}
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  const items = equipment.filter(
    (e) =>
      (filter === "All" || status(e) === filter) &&
      matches([e.name, e.assetId, e.category].join(" "), query),
  );
  const add = admin && page < 2;
  function heading(title, i) {
    return (
      <div className="between head">
        <h2>{title}</h2>
        <button className="link" onClick={() => go(i)}>
          View all <ArrowRight size={15} />
        </button>
      </div>
    );
  }
  return (
    <>
      {menu && <div className="shade" onClick={() => setMenu(false)} />}
      <aside className={menu ? "show" : ""}>
        <Brand />
        <small>WORKSPACE</small>
        <nav>
          {pages.map((name, i) => {
            const Icon = icons[i];
            return (
              <button
                key={name}
                className={i === page ? "selected" : ""}
                onClick={() => go(i)}
              >
                <Icon size={19} />
                {name}
                {i === 2 && pending.length > 0 && <em>{pending.length}</em>}
                {i === 4 && overdue.length > 0 && <em>{overdue.length}</em>}
              </button>
            );
          })}
        </nav>
        <div className="account">
          <span className="avatar">{initials(user.name)}</span>
          <div>
            <b>{user.name}</b>
            <small>{admin ? "Administrator" : "Member"}</small>
          </div>
          <button
            className="icon"
            title="Sign out"
            onClick={async () => {
              try {
                await api("logout", {});
                await reload();
              } catch {
                notify("Sign out failed. Try again.");
              }
            }}
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      <main className="workspace">
        <header>
          <button
            className="icon menu"
            aria-label="Menu"
            onClick={() => setMenu(true)}
          >
            <Menu />
          </button>
          Workspace <ChevronRight size={15} />
          <b>{pages[page]}</b>
          <span />
          <CalendarDays size={16} />
          {date(Date.now())}
          <button className="icon" title="Refresh" onClick={reload}>
            <RefreshCw size={16} />
          </button>
        </header>
        <article>
          <div className="between intro">
            <div>
              <h1>{page ? pages[page] : "Dashboard"}</h1>
              <p>
                {page
                  ? [
                      "",
                      "Browse and manage the equipment catalogue.",
                      "Pending borrowing requests.",
                      "Issued items, ordered by due date.",
                      "Active loans past their due date.",
                      "Completed loans and rejected requests.",
                    ][page]
                  : "Welcome back, " +
                    user.name.split(" ")[0] +
                    ". Here’s your lending overview."}
              </p>
            </div>
            <div className="row">
              {admin && page === 1 && (
                <button
                  className="light"
                  disabled={!items.length}
                  onClick={() => downloadInventory(items)}
                >
                  Export CSV
                </button>
              )}
              {add && (
                <button onClick={() => open({ type: "Add equipment" })}>
                  <Plus size={18} />
                  Add equipment
                </button>
              )}
              {!admin && !page && (
                <button onClick={() => go(1)}>Browse equipment</button>
              )}
            </div>
          </div>
          {!page ? (
            <>
              <div className="cards">
                {cards.map(([name, n, Icon, i, f]) => (
                  <button key={name} onClick={() => go(i, f)}>
                    <span>
                      <Icon size={21} />
                    </span>
                    <div>
                      {name}
                      <strong>{n}</strong>
                    </div>
                  </button>
                ))}
              </div>
              <div className="split">
                <section>
                  {heading("Pending requests", 2)}
                  {table(pending, true)}
                </section>
                <section className="chart">
                  <h2>Inventory status</h2>
                  <div
                    className="donut"
                    style={{
                      background:
                        "conic-gradient(#5364e9 " +
                        percent(available) +
                        "%, #23b8a0 0 " +
                        percent(available + count) +
                        "%, #e1e5ee 0)",
                    }}
                  >
                    <div>
                      <strong>{total}</strong>Items
                    </div>
                  </div>
                  {[
                    ["Available", available],
                    ["On loan", count],
                    ["Needs repair", total - count - available],
                  ].map(([label, n]) => (
                    <button key={label} onClick={() => go(1, label)}>
                      {label}
                      <b>{n}</b>
                    </button>
                  ))}
                </section>
              </div>
              <section>
                {heading("Upcoming returns", 3)}
                {table(active)}
              </section>
            </>
          ) : (
            <section>
              <div className="tools">
                <Search size={17} />
                <input
                  aria-label="Search"
                  placeholder={
                    page === 1
                      ? "Search equipment, ID or category"
                      : "Search equipment or borrower"
                  }
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                {page === 1 && (
                  <select
                    aria-label="Availability"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    {["All", "Available", "On loan", "Needs repair"].map(
                      (f) => (
                        <option key={f}>{f}</option>
                      ),
                    )}
                  </select>
                )}
              </div>
              {page === 1 ? (
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        {[
                          "Equipment",
                          "Category",
                          "Condition",
                          "Status",
                          "Actions",
                        ].map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => {
                        const requested = pending.some(
                          (l) => l.equipment._id === item._id,
                        );
                        return (
                          <tr key={item._id}>
                            <td>
                              <Item item={item} />
                            </td>
                            <td>{item.category}</td>
                            <td>{item.condition}</td>
                            <td>
                              <Badge value={status(item)} />
                            </td>
                            <td>
                              <div className="row">
                                {admin ? (
                                  <>
                                    <button
                                      className="icon"
                                      title="Edit"
                                      disabled={item.busy}
                                      onClick={() =>
                                        open({ type: "Edit equipment", item })
                                      }
                                    >
                                      <Pencil size={17} />
                                    </button>
                                    <button
                                      className="icon"
                                      title="Archive"
                                      disabled={item.busy}
                                      onClick={() =>
                                        open({ type: "Archive", item })
                                      }
                                    >
                                      <Archive size={17} />
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    className="outline"
                                    disabled={
                                      requested || status(item) !== "Available"
                                    }
                                    onClick={() =>
                                      open({ type: "Request equipment", item })
                                    }
                                  >
                                    {requested ? "Requested" : "Request"}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {!items.length && (
                    <p className="empty">No matching equipment.</p>
                  )}
                </div>
              ) : (
                table([pending, active, overdue, history][page - 2])
              )}
            </section>
          )}
        </article>
      </main>
      {modal && (
        <Dialog
          modal={modal}
          reload={reload}
          close={() => open(null)}
          notify={notify}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);

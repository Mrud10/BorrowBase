import React, { useState, useRef, useEffect } from "react";
import { X } from "lucide-react";
import { Brand, Item, api, date } from "./shared";
export function Login({ demo, reload }) {
  const [register, toggle] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(data) {
    setBusy(true);
    setError("");
    try {
      if (register) await api("register", data);
      await api("login", data);
      await reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login">
      <section>
        <Brand />
        <h1>{register ? "Create an account" : "Welcome back"}</h1>
        <p>
          {register
            ? "Register to borrow equipment."
            : "Sign in to your equipment workspace."}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(Object.fromEntries(new FormData(e.target)));
          }}
        >
          {register && (
            <label>
              Full name
              <input name="name" required maxLength="60" />
            </label>
          )}
          <label>
            Email
            <input type="email" name="email" required />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              required
              minLength="8"
              placeholder="At least 8 characters"
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy}>
            {register ? "Create account" : "Sign in"}
          </button>
        </form>
        <button
          className="link"
          onClick={() => {
            toggle(!register);
            setError("");
          }}
        >
          {register ? "Back to sign in" : "Create a member account"}
        </button>
        {demo && !register && (
          <>
            <hr />
            <small>EXPLORE THE LOCAL DEMO</small>
            <div className="row">
              {["Admin", "Member"].map((role) => (
                <button
                  key={role}
                  disabled={busy}
                  className="light"
                  onClick={() =>
                    submit({
                      email: role.toLowerCase() + "@demo.test",
                      password: "borrow-demo",
                    })
                  }
                >
                  {role} demo
                </button>
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
export function Dialog({ modal, close, reload, notify }) {
  const ref = useRef(null);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const opener = document.activeElement;
    ref.current.showModal();
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  const { type, item = {}, loan } = modal;
  const editing = ["Add equipment", "Edit equipment"].includes(type);
  async function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const action = event.nativeEvent.submitter.value;
    setBusy(true);
    try {
      if (editing || type === "Archive")
        await api(
          "equipment" + (item._id ? "/" + item._id : ""),
          editing ? data : { archived: true },
          item._id ? "PATCH" : "POST",
        );
      else if (type === "Request equipment")
        await api("loans", {
          ...data,
          days: Number(data.days),
          equipment: item._id,
        });
      else await api("loans/" + loan._id, { ...data, action }, "PATCH");
      close();
      notify(
        action === "approve"
          ? "Equipment issued"
          : action === "reject"
            ? "Request rejected"
            : type === "Request equipment"
              ? "Request submitted"
              : "Changes saved",
      );
      await reload();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <dialog ref={ref} onClose={close} aria-label={type}>
      <div className="between">
        <h2>{type}</h2>
        <button
          className="icon"
          aria-label="Close"
          onClick={() => ref.current.close()}
        >
          <X size={19} />
        </button>
      </div>
      <form onSubmit={submit}>
        {editing ? (
          <>
            {[
              ["name", "Equipment name", 70],
              ["assetId", "Asset ID", 32],
              ["category", "Category", 40],
            ].map(([key, label, max]) => (
              <label key={key}>
                {label}
                <input
                  required
                  name={key}
                  defaultValue={item[key]}
                  maxLength={max}
                />
              </label>
            ))}
          </>
        ) : (
          <Item item={loan?.equipment || item} />
        )}
        {type === "Archive" && (
          <p>Remove this item from inventory? Its loan history will be kept.</p>
        )}
        {type === "Request equipment" && (
          <>
            <label>
              Purpose
              <input required name="purpose" maxLength="200" />
            </label>
            <label>
              Duration in days
              <input
                name="days"
                type="number"
                min="1"
                max="30"
                defaultValue="7"
                required
              />
            </label>
          </>
        )}
        {loan && (
          <div className="detail">
            <b>{loan.borrower.name}</b>
            <small>{loan.borrower.email}</small>
            <p>{loan.purpose}</p>
            {loan.days} days · Requested {date(loan.createdAt)}
          </div>
        )}
        {type === "Review request" && (
          <p>
            Approval starts the loan now and rejects other pending requests for
            this item.
          </p>
        )}
        {(editing || type === "Record return") && (
          <label>
            Condition
            <select name="condition" defaultValue={item.condition || "Good"}>
              {["Excellent", "Good", "Fair", "Needs repair"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="row">
          {type === "Review request" && (
            <button className="light" value="reject" disabled={busy}>
              Reject
            </button>
          )}
          <button
            value={type === "Review request" ? "approve" : "return"}
            disabled={busy}
          >
            {editing
              ? "Save equipment"
              : type === "Review request"
                ? "Approve"
                : type}
          </button>
        </div>
      </form>
    </dialog>
  );
}

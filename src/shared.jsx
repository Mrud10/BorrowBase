import React from "react";
import {
  Camera,
  Laptop,
  Mic,
  Projector,
  Focus,
  Box,
  Boxes,
} from "lucide-react";
export const late = (l) =>
  l.status === "Active" && Date.parse(l.dueDate) < Date.now();
export const status = (e) =>
  e.busy
    ? "On loan"
    : e.condition === "Needs repair"
      ? e.condition
      : "Available";
export const date = (d) =>
  new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
export const initials = (name) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
export function Brand() {
  return (
    <strong className="brand">
      <span>
        <Boxes size={23} />
      </span>
      BorrowBase
    </strong>
  );
}
export function Item({ item }) {
  const Icon =
    {
      Cameras: Camera,
      Computers: Laptop,
      Audio: Mic,
      Projection: Projector,
      Lenses: Focus,
    }[item.category] || Box;
  return (
    <div className="item">
      <span className="tile">
        <Icon size={19} />
      </span>
      <div>
        <b>{item.name}</b>
        <small>{item.assetId}</small>
      </div>
    </div>
  );
}
export function Badge({ value }) {
  return (
    <span
      className={
        "badge " +
        ({
          "On loan": "blue",
          Active: "blue",
          Available: "green",
          Returned: "green",
          Rejected: "gray",
          Pending: "orange",
        }[value] || "red")
      }
    >
      {value}
    </span>
  );
}
export async function api(path, body, method = body ? "POST" : "GET") {
  const response = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok)
    throw Object.assign(Error(data.message), { status: response.status });
  return data;
}

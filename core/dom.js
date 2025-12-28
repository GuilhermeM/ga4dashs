/**
 * DOM Helpers
 * Simple utilities to reduce repetition
 */

export const $id = (id) => document.getElementById(id);
export const qs = (selector, root = document) => root.querySelector(selector);
export const qsa = (selector, root = document) => root.querySelectorAll(selector);

export function setText(id, text) {
  const el = $id(id);
  if (el) el.textContent = text;
}

export function setDisabled(id, disabled) {
  const el = $id(id);
  if (el) el.disabled = disabled;
}

export function clear(id) {
  const el = $id(id);
  if (el) el.innerHTML = "";
}

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === "className") el.className = v;
    else if (k.startsWith("on")) el[k] = v;
    else el.setAttribute(k, v);
  });
  children.forEach((child) => {
    if (typeof child === "string") el.appendChild(document.createTextNode(child));
    else if (child) el.appendChild(child);
  });
  return el;
}

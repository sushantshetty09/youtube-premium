/**
 * Lightweight in-memory DOM mock for node tests without external dependencies
 */

export class MockNode {
  constructor(nodeName) {
    this.nodeName = nodeName.toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.nextSibling = null;
    this.shadowRoot = null;
    this.isConnected = true;
    this.attributes = {};
    this.eventListeners = {};
    this.classList = {
      classes: new Set(),
      add: (c) => this.classList.classes.add(c),
      remove: (c) => this.classList.classes.delete(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (this.classList.classes.has(c)) {
            this.classList.classes.delete(c);
            return false;
          }
          this.classList.classes.add(c);
          return true;
        }
        if (force) this.classList.classes.add(c);
        else this.classList.classes.delete(c);
        return force;
      },
      contains: (c) => this.classList.classes.has(c)
    };
    this.style = {};
    this.dataset = {};
    this.videoWidth = 640;
    this.videoHeight = 360;
    this.paused = true;
    this.muted = false;
    this.readyState = 4;
  }

  appendChild(child) {
    child.parentNode = this;
    if (this.children.length > 0) {
      this.children[this.children.length - 1].nextSibling = child;
    }
    this.children.push(child);
    return child;
  }

  insertBefore(newChild, refChild) {
    newChild.parentNode = this;
    const index = this.children.indexOf(refChild);
    if (index === -1) {
      return this.appendChild(newChild);
    }
    this.children.splice(index, 0, newChild);
    newChild.nextSibling = refChild;
    return newChild;
  }

  removeChild(child) {
    const index = this.children.indexOf(child);
    if (index !== -1) {
      this.children.splice(index, 1);
      child.parentNode = null;
      child.isConnected = false;
    }
    return child;
  }

  attachShadow(options) {
    this.shadowRoot = new MockNode('#document-fragment');
    return this.shadowRoot;
  }

  getBoundingClientRect() {
    return { width: 640, height: 360, top: 100, bottom: 460, left: 100, right: 740 };
  }

  hasAttribute(name) {
    return name in this.attributes;
  }

  setAttribute(name, val) {
    this.attributes[name] = val;
  }

  removeAttribute(name) {
    delete this.attributes[name];
  }

  addEventListener(event, fn) {
    if (!this.eventListeners[event]) this.eventListeners[event] = [];
    this.eventListeners[event].push(fn);
  }

  removeEventListener(event, fn) {
    if (this.eventListeners[event]) {
      this.eventListeners[event] = this.eventListeners[event].filter(f => f !== fn);
    }
  }

  dispatchEvent(event) {
    const list = this.eventListeners[event.type] || [];
    for (const fn of list) fn(event);
  }

  querySelector(selector) {
    // Basic selector lookup for testing
    const find = (node) => {
      if (!node) return null;
      if (selector.startsWith('#')) {
        const id = selector.slice(1);
        if (node.id === id) return node;
      }
      if (node.children) {
        for (const child of node.children) {
          const res = find(child);
          if (res) return res;
        }
      }
      return null;
    };
    return find(this);
  }

  set innerHTML(html) {
    this._innerHTML = html;
    // Extract elements with id="..."
    const idMatches = html.matchAll(/id=["']([^"']+)["']/g);
    for (const match of idMatches) {
      const el = new MockNode('div');
      el.id = match[1];
      this.appendChild(el);
    }
  }

  get innerHTML() {
    return this._innerHTML || '';
  }
}

export function createMockDocument() {
  const doc = new MockNode('#document');
  doc.documentElement = new MockNode('HTML');
  doc.head = new MockNode('HEAD');
  doc.body = new MockNode('BODY');
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);
  doc.appendChild(doc.documentElement);
  doc.styleSheets = [];

  doc.createElement = (tag) => new MockNode(tag);
  return doc;
}

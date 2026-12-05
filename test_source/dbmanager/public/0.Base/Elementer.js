//@ $
window.$  = window.$ || ((e,s=document)=>s.querySelector(e))
window.$$ = window.$$ || ((e,s=document)=>Array.from(s.querySelectorAll(e)))

//@ Elementer
const Elementer = {};
Elementer.render = function(html){
    var mime = html.indexOf("xmlns=") == -1 ? "text/html" : "image/svg+xml";   
    var parsed= Elementer.render.parser.parseFromString(html, mime);
    return mime=="text/html" ? parsed.body.firstChild : parsed.firstChild;
}
Elementer.render.parser = new DOMParser();
Elementer.when = function(selector, process, order = 0, type = "on") {
  if (!Elementer.when.observer) {
    Elementer.when.triggers = [];
    Elementer.when.check = function(nodes) {
      for (const node of nodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        for (const trigger of [...Elementer.when.triggers]) {
          if (node.matches(trigger.selector)) {
            trigger.process.call(node, node);
            if (trigger.type === "once") {
              Elementer.when.triggers.splice(Elementer.when.triggers.indexOf(trigger),1);
            }
          }
          for (const el of node.querySelectorAll(trigger.selector)) {
            trigger.process.call(el, el);
            if (trigger.type === "once") {
              Elementer.when.triggers.splice(Elementer.when.triggers.indexOf(trigger),1);
            }
          }
        }
      }
    };

    Elementer.when.observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "childList") {
          Elementer.when.check(mutation.addedNodes);
        }
      }
    });

    Elementer.when.observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });

    const init = () => Elementer.when.check([document.documentElement]);

    if ( document.readyState === "interactive" || document.readyState === "complete" ) {
      init();
    } else {
      document.addEventListener("DOMContentLoaded", init);
    }
  }

  Elementer.when.triggers.push({
    selector,
    process,
    order,
    type
  });
};


Elementer.then = function(selector, process, order = 0, type = "on") {
  if (!Elementer.then.observer) {
    Elementer.then.triggers = [];
    Elementer.then.check = function(nodes) {
      for (const node of nodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        for (const trigger of [...Elementer.then.triggers]) {
          if (node.matches(trigger.selector)) {
            trigger.process.call(node, node);
            if (trigger.type === "once") {
              Elementer.then.triggers.splice(Elementer.then.triggers.indexOf(trigger),1);
            }
          }

          for (const el of node.querySelectorAll(trigger.selector)) {
            trigger.process.call(el, el);
            if (trigger.type === "once") {
              Elementer.then.triggers.splice(Elementer.then.triggers.indexOf(trigger),1);
            }
          }
        }
      }
    };

    Elementer.then.observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "childList") {
          Elementer.then.check(mutation.removedNodes);
        }
      }
    });

    Elementer.then.observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  Elementer.then.triggers.push({
    selector,
    process,
    order,
    type
  });
};



Element.prototype.addNext = function (element) {
  if (!this.parentNode) return;
  this.parentNode.insertBefore(element, this.nextSibling);
  return this
};

Element.prototype.addPrev = function (element) {
  if (!this.parentNode) return;
  this.parentNode.insertBefore(element, this);
  return this
};

Element.prototype.index = function (index) {
  const parent = this.parentNode;
  if (!parent) return index === undefined ? -1 : this;
  if (index === undefined) {
    let i = 0;
    let node = this.previousElementSibling;
    while (node) {
      i++;
      node = node.previousElementSibling;
    }
    return i;
  }
  if (typeof index !== "number" || index < 0) return this;
  let target = parent.children[index];
  if (target !== this) {
    if (target) {
      parent.insertBefore(this, target);
    } else {
      parent.appendChild(this);
    }
  }
  return this;
};

Element.prototype.empty = function () {
  this.replaceChildren();
  return this;
};

Element.prototype.attr = function (name, value) {
  if (value === undefined) {
    return this.getAttribute(name);
  }
  this.setAttribute(name, value);
  return this;
};

Element.prototype.parent = function () {
  return this.parentElement;
};

Element.prototype.prev = function () {
  return this.previousElementSibling;
};

Element.prototype.next = function () {
  return this.nextElementSibling;
};

Element.prototype.child = function (index) {
  return this.children[index] || null;
};

Element.prototype.first = function () {
  return this.firstElementChild;
};

Element.prototype.last = function () {
  return this.lastElementChild;
};

Element.prototype.toggle = function(val){
  return this.classList.toggle(val)
}

Element.prototype.css = function(val){
  for( let key in val ){
    this.style[key] = val[key]
  }
  return this
}

Element.prototype.html = function(val) {
  if (val === undefined) {
    return this.innerHTML;
  }

  this.innerHTML = val;
  return this;
};

Element.prototype.out = function(val) {
  if (val === undefined) {
    return this.outerHTML;
  }

  this.innerHTML = val;
  return this;
};



Object.defineProperty(Window.prototype, "body", {
  get() {
    return this.document.body;
  }
});

Object.defineProperty(Window.prototype, "isDesktop", {
  get() {
    return window.innerWidth > 960
  }
});
Object.defineProperty(Window.prototype, "isTablet", {
  get() {
    return window.innerWidth > 540 && window.innerWidth <= 960
  }
});
Object.defineProperty(Window.prototype, "isMobile", {
  get() {
    return window.innerWidth <= 540;
  }
});
Object.defineProperty(Window.prototype, "isNotMobile", {
  get() {
    return window.innerWidth > 540;
  }
});
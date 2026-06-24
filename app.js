/* ===== Telegram Web App ===== */
const tg = window.Telegram ? window.Telegram.WebApp : null;
if (tg) { tg.ready(); tg.expand(); }

/* ===== Состояние ===== */
let DATA = { categories: [], products: [] };
let cart = {};            // id -> qty
let favorites = new Set();
let activeCat = "all";
let promo = "";
const PROMO_CODE = "КОНТРАБАНДА1";
const PROMO_DISCOUNT = 0.05;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const money = n => n.toLocaleString("ru-RU") + " ₽";
const byId = id => DATA.products.find(p => p.id === id);

/* ===== Загрузка каталога ===== */
async function load() {
  try {
    const res = await fetch("products.json?v=" + Date.now());
    DATA = await res.json();
  } catch (e) {
    DATA = { categories: [], products: [] };
  }
  renderCategories();
  renderCatalog();
  if (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) {
    $("#profile-name").textContent = tg.initDataUnsafe.user.first_name || "Профиль";
  }
}

/* ===== Категории ===== */
function renderCategories() {
  const box = $("#categories");
  const cats = [{ id: "all", title: "Все" }, ...DATA.categories];
  box.innerHTML = cats.map(c =>
    `<div class="chip ${c.id === activeCat ? "active" : ""}" data-cat="${c.id}">${c.title}</div>`
  ).join("");
  $$(".chip", box).forEach(ch => ch.onclick = () => {
    activeCat = ch.dataset.cat;
    renderCategories(); renderCatalog();
  });
}
$("#cat-toggle").onclick = () => {
  const box = $("#categories");
  const expanded = box.classList.toggle("expanded");
  box.classList.toggle("collapsed", !expanded);
  $("#cat-toggle").textContent = expanded ? "Свернуть ▴" : "Развернуть ▾";
};

/* ===== Каталог ===== */
function productList() {
  const q = $("#search").value.trim().toLowerCase();
  return DATA.products.filter(p => {
    const okCat = activeCat === "all" || p.category === activeCat;
    const okQ = !q || p.name.toLowerCase().includes(q);
    return okCat && okQ;
  });
}
function cardHTML(p) {
  const fav = favorites.has(p.id) ? "on" : "";
  return `<div class="pcard" data-open="${p.id}">
    <div class="ph" style="background-image:url('${p.image}')"></div>
    <div class="fav ${fav}" data-fav="${p.id}">${favorites.has(p.id) ? "❤️" : "🤍"}</div>
    <div class="pname">${p.name}</div>
    <div class="pprice">${money(p.price)}</div>
    <button class="add" data-add="${p.id}">${cart[p.id] ? "В корзине ✓" : "Добавить"}</button>
  </div>`;
}
function renderCatalog() {
  const list = productList();
  $("#catalog").innerHTML = list.length
    ? list.map(cardHTML).join("")
    : `<p class="muted" style="grid-column:1/3;padding:20px">Ничего не найдено</p>`;
  bindCards($("#catalog"));
}
function bindCards(root) {
  $$("[data-open]", root).forEach(el => el.onclick = e => {
    if (e.target.closest("[data-add]") || e.target.closest("[data-fav]")) return;
    openProduct(el.dataset.open);
  });
  $$("[data-add]", root).forEach(b => b.onclick = e => { e.stopPropagation(); addToCart(b.dataset.add); });
  $$("[data-fav]", root).forEach(b => b.onclick = e => { e.stopPropagation(); toggleFav(b.dataset.fav); });
}
$("#search").oninput = renderCatalog;

/* ===== Карточка товара ===== */
let detailQty = 1;
function openProduct(id) {
  const p = byId(id);
  if (!p) return;
  detailQty = cart[id] || 1;
  const fav = favorites.has(id) ? "on" : "";
  $("#product-body").innerHTML = `
    <div class="hero" style="background-image:url('${p.image}')"></div>
    <div class="p-detail">
      <div class="top">
        <div>
          <h1>${p.name}</h1>
          <div class="price">${money(p.price)}</div>
        </div>
        <div class="fav ${fav}" id="d-fav">${favorites.has(id) ? "❤️" : "🤍"}</div>
      </div>
      <h3>О товаре</h3>
      <p class="desc">${p.description || ""}</p>
    </div>
    <div class="p-actions">
      <div class="qty">
        <button id="d-minus">−</button><span id="d-qty">${detailQty} шт.</span><button id="d-plus">+</button>
      </div>
      <button class="btn btn-blue" id="d-add">Добавить</button>
    </div>`;
  $("#d-minus").onclick = () => { detailQty = Math.max(1, detailQty - 1); $("#d-qty").textContent = detailQty + " шт."; };
  $("#d-plus").onclick = () => { detailQty++; $("#d-qty").textContent = detailQty + " шт."; };
  $("#d-add").onclick = () => { cart[id] = detailQty; saveCart(); haptic(); show("catalog"); };
  $("#d-fav").onclick = () => { toggleFav(id); openProduct(id); };
  show("product");
}

/* ===== Корзина ===== */
function addToCart(id) { cart[id] = (cart[id] || 0) + 1; saveCart(); haptic(); renderCatalog(); }
function setQty(id, q) { if (q <= 0) delete cart[id]; else cart[id] = q; saveCart(); renderCart(); }
function saveCart() { updateBadge(); }
function cartEntries() { return Object.keys(cart).map(id => ({ p: byId(id), q: cart[id] })).filter(x => x.p); }
function goodsSum() { return cartEntries().reduce((s, x) => s + x.p.price * x.q, 0); }
function discountSum() {
  if (promo !== PROMO_CODE) return 0;
  // скидка на всё, кроме наборов
  const base = cartEntries().filter(x => x.p.category !== "sets").reduce((s, x) => s + x.p.price * x.q, 0);
  return Math.round(base * PROMO_DISCOUNT);
}
function updateBadge() {
  const n = Object.values(cart).reduce((a, b) => a + b, 0);
  const badge = $("#cart-badge");
  badge.textContent = n;
  badge.classList.toggle("hidden", n === 0);
}
function renderCart() {
  const entries = cartEntries();
  const empty = entries.length === 0;
  $("#cart-empty").classList.toggle("hidden", !empty);
  $("#cart-bottom").classList.toggle("hidden", empty);
  $("#cart-clear").classList.toggle("hidden", empty);

  const count = entries.reduce((a, x) => a + x.q, 0);
  $("#cart-summary").textContent = empty ? "" : `В корзине ${count} товаров на ${money(goodsSum())}`;

  $("#cart-items").innerHTML = entries.map(({ p, q }) => `
    <div class="citem">
      <div class="ph" style="background-image:url('${p.image}')"></div>
      <div class="info">
        <div class="cname">${p.name}</div>
        <div class="csku">${p.sku || ""}</div>
        <div class="crow">
          <div class="qty">
            <button data-minus="${p.id}">−</button><span>${q} шт.</span><button data-plus="${p.id}">+</button>
          </div>
          <div class="cprice">${money(p.price * q)}</div>
        </div>
        <button class="del" data-del="${p.id}">🗑</button>
      </div>
    </div>`).join("");

  $$("[data-minus]").forEach(b => b.onclick = () => setQty(b.dataset.minus, cart[b.dataset.minus] - 1));
  $$("[data-plus]").forEach(b => b.onclick = () => setQty(b.dataset.plus, cart[b.dataset.plus] + 1));
  $$("[data-del]").forEach(b => b.onclick = () => setQty(b.dataset.del, 0));

  const disc = discountSum();
  $("#sum-goods").textContent = money(goodsSum());
  $("#sum-total").textContent = money(goodsSum() - disc);
  $("#sum-discount").textContent = "−" + money(disc);
  $("#discount-row").classList.toggle("hidden", disc === 0);
  updateBadge();
}

$("#cart-clear").onclick = () => { cart = {}; saveCart(); renderCart(); };
$("#promo-btn").onclick = () => $("#promo-row").classList.toggle("hidden");
$("#promo-apply").onclick = () => {
  promo = $("#promo-input").value.trim().toUpperCase();
  renderCart();
  alert(promo === PROMO_CODE ? "Промокод применён ✓" : "Промокод не найден");
};

/* ===== Избранное ===== */
function toggleFav(id) {
  favorites.has(id) ? favorites.delete(id) : favorites.add(id);
  renderCatalog(); renderFav();
}
function renderFav() {
  const list = [...favorites].map(byId).filter(Boolean);
  $("#fav-list").innerHTML = list.length
    ? list.map(cardHTML).join("")
    : `<p class="muted" style="grid-column:1/3;padding:0 4px">В избранном пока пусто</p>`;
  bindCards($("#fav-list"));
}
function toggleFavSection() {
  const hidden = $("#fav-list").classList.toggle("hidden");
  $("#fav-title").classList.toggle("hidden", hidden);
  if (!hidden) {
    renderFav();
    $("#fav-title").scrollIntoView({ behavior: "smooth" });
  }
}

/* ===== Оформление заказа ===== */
function validate() {
  const name = $("#f-name").value.trim();
  const phone = $("#f-phone").value.trim();
  const address = $("#f-address").value.trim();
  const checks = {
    name: name.length >= 2,
    phone: phone.replace(/\D/g, "").length >= 11,
    address: address.length >= 5,
  };
  for (const k in checks) {
    $(`.field:has(#f-${k})`).classList.toggle("invalid", !checks[k]);
  }
  return Object.values(checks).every(Boolean);
}
$("#checkout").onclick = () => {
  if (cartEntries().length === 0) { alert("Корзина пуста"); return; }
  if (!validate()) return;
  const order = {
    items: cartEntries().map(({ p, q }) => ({ id: p.id, name: p.name, price: p.price, qty: q })),
    total: goodsSum() - discountSum(),
    promo: promo === PROMO_CODE ? promo : "",
    buyer: {
      name: $("#f-name").value.trim(),
      phone: $("#f-phone").value.trim(),
      address: $("#f-address").value.trim(),
      comment: $("#f-comment").value.trim(),
    },
  };

  // Отправляем заказ боту СРАЗУ (сработает, если апка открыта
  // через кнопку «Открыть каталог» в приложении Telegram).
  if (tg && tg.sendData) {
    try { tg.sendData(JSON.stringify(order)); } catch (e) {}
  }
  // Подтверждение в апке (в приложении апка закроется сама ещё раньше).
  $("#thanks-text").textContent =
    `Спасибо, ${order.buyer.name}! Ваш заказ на ${money(order.total)} принят.`;
  $("#thanks").classList.remove("hidden");
};
// кнопка «Готово» на экране благодарности (актуально в браузере, где апка не закрывается)
$("#thanks-close").onclick = () => {
  $("#thanks").classList.add("hidden");
  cart = {}; promo = "";
  $("#f-name").value = ""; $("#f-phone").value = "+7";
  $("#f-address").value = ""; $("#f-comment").value = "";
  renderCart(); renderCatalog();
  show("catalog");
};

/* ===== Навигация ===== */
function show(screen) {
  $$(".screen").forEach(s => s.classList.remove("active"));
  $("#screen-" + screen).classList.add("active");
  $$(".tab").forEach(t => t.classList.toggle("active", t.dataset.tab === screen));
  if (screen === "cart") renderCart();
  if (screen === "profile") {           // при входе в профиль избранное скрыто
    $("#fav-list").classList.add("hidden");
    $("#fav-title").classList.add("hidden");
  }
  window.scrollTo(0, 0);
}
$$(".tab").forEach(t => t.onclick = () => show(t.dataset.tab));
$$("[data-go='fav']").forEach(el => el.onclick = () => toggleFavSection());

function haptic() {
  try { if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred("light"); } catch (e) {}
}

load();

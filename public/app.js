let products=[], cart=JSON.parse(localStorage.getItem("cart")||"[]"), currentFilter="الكل";
const $=s=>document.querySelector(s);
async function load(){ products=await fetch("/api/products").then(r=>r.json()); renderFilters(); render(); updateCart(); connectWS(); heartbeat(); }
function money(n){return new Intl.NumberFormat("ar-EG").format(n)+" ج.م";}
function renderFilters(){
 const cats=["الكل",...new Set(products.map(p=>p.category))];
 $("#filters").innerHTML=cats.map(c=>`<button class="${c===currentFilter?"active":""}" onclick="setFilter('${c.replaceAll("'","\\'")}')">${c}</button>`).join("");
}
function setFilter(c){currentFilter=c;renderFilters();render();}
function render(){
 const q=$("#search").value.trim().toLowerCase();
 const list=products.filter(p=>(currentFilter==="الكل"||p.category===currentFilter)&&[p.name,p.brand,p.processor,p.category].join(" ").toLowerCase().includes(q));
 $("#productCount").textContent=list.length;
 $("#grid").innerHTML=list.map(p=>`<article class="product" onclick="openProduct(${p.id})">
 <div class="product-img"><img src="${p.image}" alt="${p.name}" loading="lazy"><span>${p.stock>0?"متوفر":"نفد"}</span></div>
 <div class="product-body"><small>${p.brand} • ${p.category}</small><h3>${p.name}</h3><p>${p.processor} • ${p.ram}GB RAM • ${p.storage}GB SSD</p><div class="price">${money(p.price)}</div><button onclick="event.stopPropagation();addToCart(${p.id})">أضف للسلة</button></div>
 </article>`).join("")||`<div class="empty">مفيش نتائج مطابقة.</div>`;
}
function openProduct(id){const p=products.find(x=>x.id===id);if(!p)return;
 $("#modalBody").innerHTML=`<div class="detail"><img src="${p.image}" alt="${p.name}"><div><small>${p.brand} • ${p.category}</small><h2>${p.name}</h2><div class="detail-price">${money(p.price)}</div><p>${p.description}</p><div class="specs"><b>المعالج <span>${p.processor}</span></b><b>RAM <span>${p.ram} GB</span></b><b>SSD <span>${p.storage} GB</span></b><b>الشاشة <span>${p.screen}"</span></b><b>النظام <span>${p.os}</span></b><b>المخزون <span>${p.stock}</span></b></div><button onclick="addToCart(${p.id});closeModal()">أضف للسلة</button></div></div>`;
 $("#modal").classList.remove("hidden");
}
function closeModal(){$("#modal").classList.add("hidden")}
function addToCart(id){const p=products.find(x=>x.id===id);if(!p||p.stock<1)return toast("المنتج غير متوفر");const x=cart.find(i=>i.productId===id);if(x)x.qty=Math.min(x.qty+1,p.stock);else cart.push({productId:id,qty:1});localStorage.setItem("cart",JSON.stringify(cart));updateCart();toast("اتضاف للسلة ✓");}
function updateCart(){$("#cartCount").textContent=cart.reduce((s,x)=>s+x.qty,0);}
function openCart(){const items=cart.map(i=>({...i,p:products.find(p=>p.id===i.productId)})).filter(x=>x.p);const total=items.reduce((s,x)=>s+x.p.price*x.qty,0);$("#modalBody").innerHTML=`<h2>السلة</h2>${items.map(x=>`<div class="cart-line"><span>${x.p.name} × ${x.qty}</span><b>${money(x.p.price*x.qty)}</b></div>`).join("")||"<p>السلة فاضية.</p>"}${items.length?`<hr><h3>الإجمالي: ${money(total)}</h3><form onsubmit="placeOrder(event)" class="order-form"><input id="customer" placeholder="اسمك" required><input id="phone" placeholder="رقم الموبايل" required><input id="address" placeholder="العنوان"><button>تأكيد الطلب وفتح واتساب</button></form>`:""} `;$("#modal").classList.remove("hidden");}
async function placeOrder(e){e.preventDefault();const items=cart;const body={customerName:$("#customer").value,phone:$("#phone").value,address:$("#address").value,items};const r=await fetch("/api/orders",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)return toast(d.error||"حصل خطأ");cart=[];localStorage.setItem("cart","[]");updateCart();location.href=d.whatsapp;}
function connectWS(){const proto=location.protocol==="https:"?"wss":"ws";const ws=new WebSocket(`${proto}://${location.host}/ws`);ws.onopen=()=>$("#liveDot").textContent="●";ws.onclose=()=>{ $("#liveDot").textContent="○";setTimeout(connectWS,1500)};ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.type==="product_updated"){const i=products.findIndex(p=>p.id===m.data.id);if(i>=0)products[i]=m.data;render();updateCart();toast("تحديث جديد للمخزون ✓");} if(m.type==="products_bulk_updated"){products=m.data;render();updateCart();}}}
function heartbeat(){let id=localStorage.getItem("visitorId");if(!id){id=crypto.randomUUID();localStorage.setItem("visitorId",id)};fetch("/api/visitor/heartbeat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({visitorId:id})}).catch(()=>{});setInterval(()=>fetch("/api/visitor/heartbeat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({visitorId:id})}).catch(()=>{}),15000);}
function toast(t){$("#toast").textContent=t;$("#toast").classList.add("show");setTimeout(()=>$("#toast").classList.remove("show"),1800);}
$("#search").addEventListener("input",render);$("#cartBtn").onclick=openCart;$("#modal").addEventListener("click",e=>{if(e.target.id==="modal")closeModal()});load();

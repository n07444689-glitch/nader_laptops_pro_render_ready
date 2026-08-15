const express = require("express");
const http = require("http");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const rateLimit = require("express-rate-limit");
const helmet = require("helmet");
const { Pool } = require("pg");
const { WebSocketServer } = require("ws");

const PORT = Number(process.env.PORT || 10000);
const JWT_SECRET = process.env.JWT_SECRET || "dev-only-change-me";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "نور نادر";
const WA = process.env.WHATSAPP_NUMBER || "201202968624";
const DATA_FILE = path.join(__dirname, "local-data.json");
const USE_PG = Boolean(process.env.DATABASE_URL);

const app = express();
const server = http.createServer(app);

app.set("trust proxy", 1);
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false }));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false
});

const pool = USE_PG ? new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false,
  max: 10
}) : null;

const sampleProducts = [
  ["MacBook Air M3 13", "Apple", "Ultrabook", 54999, 7, "Apple M3", 16, 512, 13.6, "macOS", "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=1000&q=85"],
  ["MacBook Pro 14 M3 Pro", "Apple", "Pro", 89999, 4, "Apple M3 Pro", 18, 512, 14.2, "macOS", "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=1000&q=80"],
  ["MacBook Pro 16 M3 Pro", "Apple", "Pro", 109999, 3, "Apple M3 Pro", 36, 1024, 16.2, "macOS", "https://images.unsplash.com/photo-1541807084-5c52b6b3adef?auto=format&fit=crop&w=1000&q=85"],
  ["Dell XPS 13 Plus", "Dell", "Ultrabook", 69999, 6, "Intel Core Ultra 7", 32, 1024, 13.4, "Windows 11", "https://images.unsplash.com/photo-1593642702821-c8da6771f0c6?auto=format&fit=crop&w=1000&q=85"],
  ["Dell XPS 15", "Dell", "Creator", 82999, 5, "Intel Core i7", 32, 1024, 15.6, "Windows 11", "https://images.unsplash.com/photo-1593642702749-b7d5b8a0b7c7?auto=format&fit=crop&w=1000&q=85"],
  ["Lenovo Legion 5", "Lenovo", "Gaming", 61999, 8, "Ryzen 7", 16, 1024, 15.6, "Windows 11", "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&w=1000&q=85"],
  ["Lenovo Legion Pro 5", "Lenovo", "Gaming", 78999, 4, "Core i9", 32, 1024, 16, "Windows 11", "https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=1000&q=85"],
  ["Lenovo ThinkPad X1 Carbon", "Lenovo", "Business", 74999, 5, "Intel Core Ultra 7", 32, 1024, 14, "Windows 11 Pro", "https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=1000&q=85"],
  ["HP Spectre x360 14", "HP", "Ultrabook", 73999, 4, "Intel Core Ultra 7", 16, 1024, 14, "Windows 11", "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=1000&q=85"],
  ["HP Omen 16", "HP", "Gaming", 67999, 6, "Core i7", 16, 1024, 16.1, "Windows 11", "https://images.unsplash.com/photo-1593642634367-d91a135587b5?auto=format&fit=crop&w=1000&q=85"],
  ["ASUS ROG Zephyrus G14", "ASUS", "Gaming", 79999, 3, "Ryzen 9", 32, 1024, 14, "Windows 11", "https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=1000&q=85"],
  ["ASUS TUF Gaming A15", "ASUS", "Gaming", 52999, 9, "Ryzen 7", 16, 512, 15.6, "Windows 11", "https://images.unsplash.com/photo-1593642702749-b7d5b8a0b7c7?auto=format&fit=crop&w=1000&q=85"],
  ["Acer Swift Go 14", "Acer", "Ultrabook", 46999, 7, "Core Ultra 5", 16, 512, 14, "Windows 11", "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=1000&q=85"],
  ["Acer Nitro V 15", "Acer", "Gaming", 49999, 8, "Core i7", 16, 512, 15.6, "Windows 11", "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&w=1000&q=85"],
  ["MSI Katana 15", "MSI", "Gaming", 55999, 5, "Core i7", 16, 1024, 15.6, "Windows 11", "https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=1000&q=85"],
  ["MSI Creator Z16", "MSI", "Creator", 92999, 2, "Core i9", 32, 2048, 16, "Windows 11 Pro", "https://images.unsplash.com/photo-1541807084-5c52b6b3adef?auto=format&fit=crop&w=1000&q=85"],
  ["Microsoft Surface Laptop 7", "Microsoft", "Ultrabook", 67999, 4, "Snapdragon X Elite", 16, 512, 15, "Windows 11", "https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=1000&q=85"],
  ["Samsung Galaxy Book4 Pro", "Samsung", "Ultrabook", 71999, 4, "Core Ultra 7", 16, 1024, 16, "Windows 11", "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=1000&q=85"],
  ["Razer Blade 15", "Razer", "Gaming", 119999, 2, "Core i9", 32, 1024, 15.6, "Windows 11", "https://images.unsplash.com/photo-1593642702821-c8da6771f0c6?auto=format&fit=crop&w=1000&q=85"],
  ["Framework Laptop 13", "Framework", "Developer", 64999, 5, "Ryzen 7", 32, 1024, 13.5, "Windows / Linux", "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=1000&q=85"]
].map((p, i) => ({
  id: i + 1, name:p[0], brand:p[1], category:p[2], price:p[3], stock:p[4],
  processor:p[5], ram:p[6], storage:p[7], screen:p[8], os:p[9], image:p[10],
  description:`${p[0]} — جهاز مختار بعناية للأداء اليومي والعمل الاحترافي.`
}));

let local = { products: sampleProducts, orders: [], visitors: {}, views: 0, productViews: {} };
if (!USE_PG && fs.existsSync(DATA_FILE)) {
  try { local = JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); } catch {}
}
function saveLocal() {
  if (!USE_PG) fs.writeFileSync(DATA_FILE, JSON.stringify(local, null, 2));
}

async function dbQuery(text, params=[]) {
  if (!pool) throw new Error("PostgreSQL is not configured");
  return pool.query(text, params);
}

async function initDb() {
  if (!USE_PG) return;
  await dbQuery(`
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      brand TEXT NOT NULL,
      category TEXT NOT NULL,
      price NUMERIC(12,2) NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      processor TEXT,
      ram INTEGER,
      storage INTEGER,
      screen NUMERIC(5,1),
      os TEXT,
      image TEXT,
      description TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS orders (
      id UUID PRIMARY KEY,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT,
      items JSONB NOT NULL,
      total NUMERIC(12,2) NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS visitors (
      visitor_id TEXT PRIMARY KEY,
      last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS page_views (
      id BIGSERIAL PRIMARY KEY,
      product_id INTEGER,
      viewed_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_visitors_last_seen ON visitors(last_seen);
    CREATE INDEX IF NOT EXISTS idx_page_views_time ON page_views(viewed_at);
  `);
  const count = await dbQuery("SELECT COUNT(*)::int AS n FROM products");
  if (count.rows[0].n === 0) {
    for (const p of sampleProducts) {
      await dbQuery(
        `INSERT INTO products
        (id,name,brand,category,price,stock,processor,ram,storage,screen,os,image,description)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [p.id,p.name,p.brand,p.category,p.price,p.stock,p.processor,p.ram,p.storage,p.screen,p.os,p.image,p.description]
      );
    }
  }
}

async function getProducts() {
  if (!USE_PG) return local.products;
  const r = await dbQuery("SELECT * FROM products ORDER BY id ASC");
  return r.rows;
}
async function getProduct(id) {
  if (!USE_PG) return local.products.find(x => x.id === Number(id));
  const r = await dbQuery("SELECT * FROM products WHERE id=$1", [id]);
  return r.rows[0];
}
function normalizeProduct(p) {
  return {
    id: Number(p.id), name:p.name, brand:p.brand, category:p.category,
    price:Number(p.price), stock:Number(p.stock), processor:p.processor,
    ram:Number(p.ram), storage:Number(p.storage), screen:Number(p.screen),
    os:p.os, image:p.image, description:p.description
  };
}

async function broadcast(message) {
  const payload = JSON.stringify(message);
  for (const ws of wss.clients) {
    if (ws.readyState === 1) ws.send(payload);
  }
}
async function notifyUpdate(type, data) {
  if (USE_PG) {
    try { await dbQuery("SELECT pg_notify('store_updates', $1)", [JSON.stringify({type,data})]); } catch {}
  } else {
    await broadcast({type,data});
  }
}

const auth = (req,res,next) => {
  const token = (req.headers.authorization || "").replace("Bearer ","");
  try {
    req.admin = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({error:"غير مصرح"});
  }
};

app.get("/api/health", async (req,res) => {
  let db = "local-json";
  if (USE_PG) {
    try { await dbQuery("SELECT 1"); db = "postgresql"; } catch { db = "postgresql-error"; }
  }
  res.json({ok:true, db, time:new Date().toISOString()});
});

app.get("/api/config", (req,res) => res.json({whatsapp:WA}));

app.post("/api/admin/login", loginLimiter, async (req,res) => {
  const password = String(req.body.password || "");
  const hash = process.env.ADMIN_PASSWORD_HASH;
  let ok = false;
  if (hash) ok = await bcrypt.compare(password, hash);
  else ok = password === ADMIN_PASSWORD;
  if (!ok) return res.status(401).json({error:"كلمة المرور غير صحيحة"});
  const token = jwt.sign({role:"admin"}, JWT_SECRET, {expiresIn:"12h"});
  res.json({token});
});

app.get("/api/products", async (req,res) => {
  try {
    const products = await getProducts();
    res.json(products.map(normalizeProduct));
  } catch (e) { res.status(500).json({error:e.message}); }
});

app.get("/api/products/:id", async (req,res) => {
  try {
    const p = await getProduct(req.params.id);
    if (!p) return res.status(404).json({error:"المنتج غير موجود"});
    if (USE_PG) await dbQuery("INSERT INTO page_views(product_id) VALUES($1)", [req.params.id]);
    else { local.views++; local.productViews[req.params.id]=(local.productViews[req.params.id]||0)+1; saveLocal(); }
    res.json(normalizeProduct(p));
  } catch (e) { res.status(500).json({error:e.message}); }
});

app.put("/api/products/:id", auth, async (req,res) => {
  try {
    const body = req.body;
    const fields = ["name","brand","category","price","stock","processor","ram","storage","screen","os","image","description"];
    if (USE_PG) {
      const sets=[]; const vals=[];
      for (const f of fields) if (body[f] !== undefined) { vals.push(body[f]); sets.push(`${f}=$${vals.length}`); }
      if (!sets.length) return res.status(400).json({error:"لا توجد تغييرات"});
      vals.push(req.params.id);
      const r=await dbQuery(`UPDATE products SET ${sets.join(",")}, updated_at=NOW() WHERE id=$${vals.length} RETURNING *`, vals);
      if (!r.rows[0]) return res.status(404).json({error:"المنتج غير موجود"});
      const p=normalizeProduct(r.rows[0]);
      await notifyUpdate("product_updated",p);
      res.json(p);
    } else {
      const p=local.products.find(x=>x.id===Number(req.params.id));
      if(!p) return res.status(404).json({error:"المنتج غير موجود"});
      for(const f of fields) if(body[f]!==undefined) p[f]=body[f];
      saveLocal(); await notifyUpdate("product_updated",p); res.json(normalizeProduct(p));
    }
  } catch(e){res.status(500).json({error:e.message});}
});

app.post("/api/orders", async (req,res) => {
  try {
    const {customerName, phone, address, items} = req.body;
    if (!customerName || !phone || !Array.isArray(items) || !items.length) return res.status(400).json({error:"بيانات الطلب ناقصة"});
    const products = await getProducts();
    let total=0; const clean=[];
    for (const item of items) {
      const p=products.find(x=>Number(x.id)===Number(item.productId));
      const qty=Math.max(1,Number(item.qty||1));
      if(!p) return res.status(400).json({error:"منتج غير موجود"});
      if(Number(p.stock)<qty) return res.status(400).json({error:`المخزون غير كافٍ: ${p.name}`});
      total += Number(p.price)*qty;
      clean.push({productId:Number(p.id), name:p.name, price:Number(p.price), qty});
    }
    const orderId=crypto.randomUUID();
    if(USE_PG){
      const client=await pool.connect();
      try{
        await client.query("BEGIN");
        for(const it of clean){
          const r=await client.query("UPDATE products SET stock=stock-$1, updated_at=NOW() WHERE id=$2 AND stock >= $1 RETURNING *",[it.qty,it.productId]);
          if(!r.rows[0]) throw new Error("المخزون تغير قبل تأكيد الطلب");
        }
        await client.query(
          "INSERT INTO orders(id,customer_name,phone,address,items,total) VALUES($1,$2,$3,$4,$5,$6)",
          [orderId,customerName,phone,address||"",JSON.stringify(clean),total]
        );
        await client.query("COMMIT");
      }catch(e){await client.query("ROLLBACK"); throw e;} finally{client.release();}
      for(const it of clean){ const p=await getProduct(it.productId); await notifyUpdate("product_updated",normalizeProduct(p));}
    } else {
      for(const it of clean){const p=local.products.find(x=>x.id===it.productId); p.stock-=it.qty;}
      local.orders.push({id:orderId,customerName,phone,address,items:clean,total,status:"pending",createdAt:new Date().toISOString()}); saveLocal();
      await notifyUpdate("products_bulk_updated", local.products.map(normalizeProduct));
    }
    const text=`طلب جديد من ${customerName} | ${clean.map(x=>`${x.name} x${x.qty}`).join(", ")} | الإجمالي ${total.toLocaleString()} جنيه`;
    res.json({ok:true,orderId,whatsapp:`https://wa.me/${WA}?text=${encodeURIComponent(text)}`});
  }catch(e){res.status(400).json({error:e.message});}
});

app.get("/api/admin/analytics", auth, async (req,res) => {
  try {
    if(!USE_PG){
      const active=Object.values(local.visitors).filter(t=>Date.now()-t<45000).length;
      const todayOrders=local.orders.filter(o=>o.createdAt.slice(0,10)===new Date().toISOString().slice(0,10));
      return res.json({
        activeVisitors:active, totalViews:local.views, todayViews:local.views,
        ordersToday:todayOrders.length, salesToday:todayOrders.reduce((s,o)=>s+o.total,0),
        totalOrders:local.orders.length, topProducts:Object.entries(local.productViews).sort((a,b)=>b[1]-a[1]).slice(0,5)
      });
    }
    const active=await dbQuery("SELECT COUNT(*)::int AS n FROM visitors WHERE last_seen > NOW() - INTERVAL '45 seconds'");
    const views=await dbQuery("SELECT COUNT(*)::int AS n FROM page_views");
    const todayViews=await dbQuery("SELECT COUNT(*)::int AS n FROM page_views WHERE viewed_at::date=CURRENT_DATE");
    const orders=await dbQuery("SELECT COUNT(*)::int AS n, COALESCE(SUM(total),0)::numeric AS sales FROM orders WHERE created_at::date=CURRENT_DATE");
    const totalOrders=await dbQuery("SELECT COUNT(*)::int AS n FROM orders");
    const top=await dbQuery(`SELECT p.name, COUNT(v.id)::int AS views
      FROM page_views v JOIN products p ON p.id=v.product_id
      WHERE v.viewed_at > NOW()-INTERVAL '30 days'
      GROUP BY p.id,p.name ORDER BY views DESC LIMIT 5`);
    res.json({
      activeVisitors:active.rows[0].n,totalViews:views.rows[0].n,todayViews:todayViews.rows[0].n,
      ordersToday:orders.rows[0].n,salesToday:Number(orders.rows[0].sales),totalOrders:totalOrders.rows[0].n,
      topProducts:top.rows
    });
  }catch(e){res.status(500).json({error:e.message});}
});

app.get("/api/admin/orders", auth, async (req,res) => {
  try {
    if(!USE_PG) return res.json(local.orders.slice().reverse());
    const r=await dbQuery("SELECT * FROM orders ORDER BY created_at DESC LIMIT 200");
    res.json(r.rows);
  }catch(e){res.status(500).json({error:e.message});}
});

app.patch("/api/admin/orders/:id", auth, async (req,res) => {
  const allowed=["pending","confirmed","shipped","delivered","cancelled"];
  if(!allowed.includes(req.body.status)) return res.status(400).json({error:"حالة غير صحيحة"});
  try{
    if(!USE_PG){
      const o=local.orders.find(x=>x.id===req.params.id); if(!o)return res.status(404).json({error:"الطلب غير موجود"});
      o.status=req.body.status; saveLocal(); return res.json(o);
    }
    const r=await dbQuery("UPDATE orders SET status=$1 WHERE id=$2 RETURNING *",[req.body.status,req.params.id]);
    if(!r.rows[0])return res.status(404).json({error:"الطلب غير موجود"});
    res.json(r.rows[0]);
  }catch(e){res.status(500).json({error:e.message});}
});

app.post("/api/visitor/heartbeat", async (req,res) => {
  const visitorId=String(req.body.visitorId||"").slice(0,80);
  if(!visitorId) return res.status(400).json({error:"visitorId required"});
  try{
    if(USE_PG) await dbQuery(
      "INSERT INTO visitors(visitor_id,last_seen) VALUES($1,NOW()) ON CONFLICT(visitor_id) DO UPDATE SET last_seen=NOW()",
      [visitorId]
    );
    else {local.visitors[visitorId]=Date.now(); for(const [k,t] of Object.entries(local.visitors)) if(Date.now()-t>120000)delete local.visitors[k]; saveLocal();}
    res.json({ok:true});
  }catch(e){res.status(500).json({error:e.message});}
});

app.use(express.static(path.join(__dirname,"public")));
app.get("/admin", (req,res) => res.sendFile(path.join(__dirname,"public","admin.html")));
app.get("/{*splat}", (req,res) => res.sendFile(path.join(__dirname,"public","index.html")));

const wss = new WebSocketServer({server, path:"/ws"});
wss.on("connection",(ws)=>{
  ws.send(JSON.stringify({type:"connected"}));
  ws.on("error",()=>{});
});

async function start() {
  await initDb();
  if(USE_PG){
    const listener = await pool.connect();
    await listener.query("LISTEN store_updates");
    listener.on("notification", msg=>{
      try { broadcast(JSON.parse(msg.payload)); } catch {}
    });
    setInterval(()=>listener.query("SELECT 1").catch(()=>{}), 20000);
    setInterval(()=>dbQuery("DELETE FROM visitors WHERE last_seen < NOW()-INTERVAL '5 minutes'").catch(()=>{}), 60000);
  }
  server.listen(PORT,"0.0.0.0",()=>console.log(`NADER LAPTOPS PRO running on http://localhost:${PORT} | DB=${USE_PG?"PostgreSQL":"Local JSON"}`));
}
start().catch(err=>{console.error(err);process.exit(1);});

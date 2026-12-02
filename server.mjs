import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { createInitialDatabase } from "./data/seed.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PUBLIC_DIR = path.join(__dirname, "public");
const DATA_DIR = path.join(__dirname, "data");
const DB_PATH = path.join(DATA_DIR, "db.json");
const UPLOAD_DIR = path.join(PUBLIC_DIR, "uploads");

const PORT = Number(process.env.PORT || 4321);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".ico": "image/x-icon"
};

let dbCache = null;

async function ensureDirs() {
  await fsp.mkdir(DATA_DIR, { recursive: true });
  await fsp.mkdir(UPLOAD_DIR, { recursive: true });
}

async function loadDb() {
  if (dbCache) return dbCache;
  await ensureDirs();
  try {
    const raw = await fsp.readFile(DB_PATH, "utf8");
    dbCache = JSON.parse(raw);
  } catch {
    dbCache = createInitialDatabase();
    await saveDb(dbCache);
  }
  return dbCache;
}

async function saveDb(db) {
  dbCache = db;
  const tmpPath = `${DB_PATH}.tmp`;
  await fsp.writeFile(tmpPath, JSON.stringify(db, null, 2), "utf8");
  await fsp.rename(tmpPath, DB_PATH);
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function readRequestBody(req, maxBytes = 25 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function filterProperties(properties, searchParams) {
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const mode = (searchParams.get("mode") || "all").toLowerCase();
  const category = (searchParams.get("category") || "All").trim();
  const minPrice = Number(searchParams.get("minPrice") || 0);
  const maxPrice = Number(searchParams.get("maxPrice") || 0);
  const guests = Number(searchParams.get("guests") || 0);
  const amenitiesParam = (searchParams.get("amenities") || "").trim();
  const amenities = amenitiesParam ? amenitiesParam.split(",").map((s) => s.trim()).filter(Boolean) : [];
  const sort = searchParams.get("sort") || "recommended";

  let list = properties.filter((p) => {
    if (mode === "rent" && p.mode === "buy") return false;
    if (mode === "buy" && p.mode === "rent") return false;
    if (category && category !== "All" && p.category !== category) return false;
    if (guests > 0 && p.maxGuests < guests) return false;

    if (q) {
      const hay = `${p.title} ${p.location} ${p.country} ${p.category} ${p.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    if (amenities.length > 0) {
      const propAmenities = new Set(p.amenities || []);
      for (const a of amenities) {
        if (!propAmenities.has(a)) return false;
      }
    }

    // Price filtering respects active mode
    const effectivePrice =
      mode === "buy"
        ? p.salePrice
        : mode === "rent"
        ? p.pricePerNight
        : p.pricePerNight ?? (p.salePrice ? Math.round(p.salePrice / 4000) : 0);

    if (minPrice > 0 && (effectivePrice == null || effectivePrice < minPrice)) return false;
    if (maxPrice > 0 && effectivePrice != null && effectivePrice > maxPrice) return false;

    return true;
  });

  if (sort === "price-asc") {
    list = [...list].sort((a, b) => {
      const pa = mode === "buy" ? (a.salePrice ?? Infinity) : (a.pricePerNight ?? a.salePrice ?? Infinity);
      const pb = mode === "buy" ? (b.salePrice ?? Infinity) : (b.pricePerNight ?? b.salePrice ?? Infinity);
      return pa - pb;
    });
  } else if (sort === "price-desc") {
    list = [...list].sort((a, b) => {
      const pa = mode === "buy" ? (a.salePrice ?? 0) : (a.pricePerNight ?? a.salePrice ?? 0);
      const pb = mode === "buy" ? (b.salePrice ?? 0) : (b.pricePerNight ?? b.salePrice ?? 0);
      return pb - pa;
    });
  } else if (sort === "rating") {
    list = [...list].sort((a, b) => (b.rating || 0) - (a.rating || 0));
  } else if (sort === "newest") {
    list = [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  return list;
}

function datesOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

async function serveStatic(req, res, pathname) {
  let cleanPath = decodeURIComponent(pathname);
  if (cleanPath === "/") cleanPath = "/index.html";
  const filePath = path.normalize(path.join(PUBLIC_DIR, cleanPath));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  let stat;
  try {
    stat = await fsp.stat(filePath);
    if (stat.isDirectory()) {
      const indexFile = path.join(filePath, "index.html");
      stat = await fsp.stat(indexFile);
      return streamFile(req, res, indexFile, stat);
    }
  } catch {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  return streamFile(req, res, filePath, stat);
}

function streamFile(req, res, filePath, stat) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const total = stat.size;
  const range = req.headers.range;

  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    if (match) {
      const start = match[1] ? parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
      if (start >= total || start > end) {
        res.writeHead(416, { "Content-Range": `bytes */${total}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        "Content-Range": `bytes ${start}-${end}/${total}`,
        "Accept-Ranges": "bytes",
        "Content-Length": end - start + 1,
        "Content-Type": contentType
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }
  }

  res.writeHead(200, {
    "Content-Length": total,
    "Content-Type": contentType,
    "Accept-Ranges": "bytes"
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const pathname = url.pathname;
    const method = req.method || "GET";

    if (!pathname.startsWith("/api/")) {
      return await serveStatic(req, res, pathname);
    }

    const db = await loadDb();

    if (method === "GET" && pathname === "/api/health") {
      return sendJson(res, 200, { ok: true, properties: db.properties.length });
    }

    // User profile
    if (method === "GET" && pathname === "/api/user") {
      return sendJson(res, 200, { user: db.user });
    }
    if (method === "POST" && pathname === "/api/user") {
      const body = await readRequestBody(req);
      const name = String(body.name || "").trim();
      const email = String(body.email || "").trim();
      if (!name || !email) {
        return sendJson(res, 400, { error: "Name and email are required." });
      }
      const initials = name
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || "")
        .join("");
      db.user = {
        ...db.user,
        name,
        email,
        initials: initials || "GU",
        bio: String(body.bio ?? db.user.bio ?? "").trim()
      };
      await saveDb(db);
      return sendJson(res, 200, { user: db.user });
    }

    // Media upload (base64 data URI -> saved in public/uploads)
    if (method === "POST" && pathname === "/api/upload") {
      const body = await readRequestBody(req, 30 * 1024 * 1024);
      const { filename, dataUrl } = body;
      if (!dataUrl || typeof dataUrl !== "string") {
        return sendJson(res, 400, { error: "Missing file data." });
      }
      const match = /^data:([\w/+.-]+);base64,(.+)$/.exec(dataUrl);
      if (!match) {
        return sendJson(res, 400, { error: "Invalid base64 media payload." });
      }
      const mime = match[1];
      const buffer = Buffer.from(match[2], "base64");
      const extMap = {
        "image/png": ".png",
        "image/jpeg": ".jpg",
        "image/webp": ".webp",
        "video/mp4": ".mp4",
        "video/webm": ".webm",
        "video/quicktime": ".mov"
      };
      const ext = extMap[mime] || path.extname(filename || "") || ".bin";
      const safeName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;
      await fsp.writeFile(path.join(UPLOAD_DIR, safeName), buffer);
      return sendJson(res, 201, { url: `/uploads/${safeName}`, mime });
    }

    // Properties list & create
    if (method === "GET" && pathname === "/api/properties") {
      const list = filterProperties(db.properties, url.searchParams);
      return sendJson(res, 200, {
        properties: list,
        total: list.length,
        favorites: db.favorites
      });
    }

    if (method === "POST" && pathname === "/api/properties") {
      const body = await readRequestBody(req);
      const title = String(body.title || "").trim();
      const location = String(body.location || "").trim();
      const mode = ["rent", "buy", "both"].includes(body.mode) ? body.mode : "rent";
      const category = String(body.category || "Homes").trim();
      const pricePerNight = body.pricePerNight ? Number(body.pricePerNight) : null;
      const salePrice = body.salePrice ? Number(body.salePrice) : null;

      if (!title || !location) {
        return sendJson(res, 400, { error: "Title and location are required." });
      }
      if ((mode === "rent" || mode === "both") && (!pricePerNight || pricePerNight <= 0)) {
        return sendJson(res, 400, { error: "Nightly rental price must be greater than 0." });
      }
      if ((mode === "buy" || mode === "both") && (!salePrice || salePrice <= 0)) {
        return sendJson(res, 400, { error: "Sale price must be greater than 0." });
      }

      const defaultImages = {
        Villas: "/images/villa-limestone.jpg",
        Cabins: "/images/cabin-nordic.jpg",
        Lofts: "/images/loft-scandi.jpg",
        Homes: "/images/coastal-pavilion.jpg",
        Studios: "/images/kyoto-machiya.jpg"
      };
      const defaultVideos = {
        Villas: "/videos/tour-villa.mp4",
        Cabins: "/videos/tour-cabin.mp4",
        Lofts: "/videos/tour-loft.mp4",
        Homes: "/videos/tour-coastal.mp4",
        Studios: "/videos/hero-ambient.mp4"
      };

      const imageUrl = body.imageUrl || defaultImages[category] || "/images/villa-limestone.jpg";
      const videoUrl = body.videoUrl || defaultVideos[category] || "/videos/hero-ambient.mp4";
      const parts = location.split(",");
      const country = parts.length > 1 ? parts[parts.length - 1].trim() : "International";

      const newProp = {
        id: `prop-${Date.now().toString(36)}`,
        title,
        location,
        country,
        mode,
        category,
        pricePerNight,
        salePrice,
        bedrooms: Math.max(1, Number(body.bedrooms || 2)),
        bathrooms: Math.max(1, Number(body.bathrooms || 1)),
        maxGuests: Math.max(1, Number(body.maxGuests || 4)),
        sqft: Math.max(300, Number(body.sqft || 1400)),
        yearBuilt: Number(body.yearBuilt || 2024),
        rating: 5.0,
        reviewCount: 0,
        amenities: Array.isArray(body.amenities) ? body.amenities : ["Workspace", "Garden"],
        imageUrl,
        gallery: [imageUrl, "/images/loft-scandi.jpg"],
        videoUrl,
        videoChapters: [
          { label: "Exterior", time: 0 },
          { label: "Living Area", time: 1.8 },
          { label: "Daylight Tour", time: 3.4 }
        ],
        coordinates: {
          x: 20 + Math.floor(Math.random() * 62),
          y: 22 + Math.floor(Math.random() * 52)
        },
        host: {
          name: db.user.name,
          role: mode === "buy" ? "Property Seller" : "Property Host",
          since: "2026",
          responseTime: "Within 1 hour"
        },
        description:
          String(body.description || "").trim() ||
          "Thoughtfully proportioned minimalist residence bathed in gentle natural light.",
        highlights: [
          "Quiet low-contrast architectural palette",
          "Verified listing ready for immediate inquiries"
        ],
        ownerId: db.user.id,
        createdAt: new Date().toISOString(),
        reviews: []
      };

      db.properties.unshift(newProp);
      await saveDb(db);
      return sendJson(res, 201, { property: newProp });
    }

    // Property single, update, delete, review
    const propMatch = /^\/api\/properties\/([^/]+)(\/reviews)?$/.exec(pathname);
    if (propMatch) {
      const propId = propMatch[1];
      const isReviews = Boolean(propMatch[2]);
      const propIndex = db.properties.findIndex((p) => p.id === propId);
      if (propIndex === -1) {
        return sendJson(res, 404, { error: "Property not found." });
      }
      const prop = db.properties[propIndex];

      if (method === "GET" && !isReviews) {
        const activeBookings = db.bookings.filter((b) => b.propertyId === propId && b.status === "confirmed");
        return sendJson(res, 200, { property: prop, bookedRanges: activeBookings.map((b) => ({ checkIn: b.checkIn, checkOut: b.checkOut })) });
      }

      if (method === "PATCH" && !isReviews) {
        const body = await readRequestBody(req);
        const updated = {
          ...prop,
          title: body.title !== undefined ? String(body.title).trim() : prop.title,
          location: body.location !== undefined ? String(body.location).trim() : prop.location,
          mode: ["rent", "buy", "both"].includes(body.mode) ? body.mode : prop.mode,
          pricePerNight: body.pricePerNight !== undefined ? (body.pricePerNight ? Number(body.pricePerNight) : null) : prop.pricePerNight,
          salePrice: body.salePrice !== undefined ? (body.salePrice ? Number(body.salePrice) : null) : prop.salePrice,
          description: body.description !== undefined ? String(body.description).trim() : prop.description
        };
        db.properties[propIndex] = updated;
        await saveDb(db);
        return sendJson(res, 200, { property: updated });
      }

      if (method === "DELETE" && !isReviews) {
        db.properties.splice(propIndex, 1);
        db.favorites = db.favorites.filter((id) => id !== propId);
        db.bookings = db.bookings.filter((b) => b.propertyId !== propId);
        db.offers = db.offers.filter((o) => o.propertyId !== propId);
        await saveDb(db);
        return sendJson(res, 200, { deleted: true });
      }

      if (method === "POST" && isReviews) {
        const body = await readRequestBody(req);
        const rating = Math.min(5, Math.max(1, Number(body.rating || 5)));
        const comment = String(body.comment || "").trim();
        if (!comment) {
          return sendJson(res, 400, { error: "Please share a brief review comment." });
        }
        const review = {
          id: `rev-${Date.now().toString(36)}`,
          author: String(body.author || db.user.name).trim(),
          rating,
          date: new Date().toISOString().slice(0, 10),
          comment
        };
        prop.reviews = [review, ...(prop.reviews || [])];
        const avg = prop.reviews.reduce((sum, r) => sum + Number(r.rating), 0) / prop.reviews.length;
        prop.rating = Number(avg.toFixed(2));
        prop.reviewCount = prop.reviews.length;
        await saveDb(db);
        return sendJson(res, 201, { review, property: prop });
      }
    }

    // Favorites
    if (method === "GET" && pathname === "/api/favorites") {
      return sendJson(res, 200, { favorites: db.favorites });
    }
    if (method === "POST" && pathname === "/api/favorites/toggle") {
      const body = await readRequestBody(req);
      const propertyId = String(body.propertyId || "");
      const idx = db.favorites.indexOf(propertyId);
      let saved;
      if (idx >= 0) {
        db.favorites.splice(idx, 1);
        saved = false;
      } else {
        db.favorites.push(propertyId);
        saved = true;
      }
      await saveDb(db);
      return sendJson(res, 200, { saved, favorites: db.favorites });
    }

    // Bookings (Rent)
    if (method === "GET" && pathname === "/api/bookings") {
      const enriched = db.bookings.map((b) => ({
        ...b,
        property: db.properties.find((p) => p.id === b.propertyId) || null
      }));
      return sendJson(res, 200, { bookings: enriched });
    }
    if (method === "POST" && pathname === "/api/bookings") {
      const body = await readRequestBody(req);
      const { propertyId, checkIn, checkOut, guests } = body;
      const prop = db.properties.find((p) => p.id === propertyId);
      if (!prop || (prop.mode !== "rent" && prop.mode !== "both")) {
        return sendJson(res, 400, { error: "This property is not available for rental." });
      }
      if (!checkIn || !checkOut || checkIn >= checkOut) {
        return sendJson(res, 400, { error: "Check-out date must be after check-in date." });
      }
      const guestCount = Math.max(1, Number(guests || 1));
      if (guestCount > prop.maxGuests) {
        return sendJson(res, 400, { error: `Maximum ${prop.maxGuests} guests allowed.` });
      }

      const conflict = db.bookings.find(
        (b) =>
          b.propertyId === propertyId &&
          b.status === "confirmed" &&
          datesOverlap(checkIn, checkOut, b.checkIn, b.checkOut)
      );
      if (conflict) {
        return sendJson(res, 409, {
          error: `Dates overlap with an existing reservation (${conflict.checkIn} to ${conflict.checkOut}).`
        });
      }

      const msPerDay = 86400000;
      const nights = Math.round((new Date(checkOut) - new Date(checkIn)) / msPerDay);
      const subtotal = nights * prop.pricePerNight;
      const serviceFee = Math.round(subtotal * 0.08);
      const totalPrice = subtotal + serviceFee;

      const booking = {
        id: `bk-${Date.now().toString(36)}`,
        propertyId,
        guestName: String(body.guestName || db.user.name).trim(),
        guestEmail: String(body.guestEmail || db.user.email).trim(),
        checkIn,
        checkOut,
        guests: guestCount,
        nights,
        nightlyRate: prop.pricePerNight,
        serviceFee,
        totalPrice,
        status: "confirmed",
        createdAt: new Date().toISOString()
      };

      db.bookings.unshift(booking);
      await saveDb(db);
      return sendJson(res, 201, { booking: { ...booking, property: prop } });
    }

    const bookingDeleteMatch = /^\/api\/bookings\/([^/]+)$/.exec(pathname);
    if (method === "DELETE" && bookingDeleteMatch) {
      const id = bookingDeleteMatch[1];
      const idx = db.bookings.findIndex((b) => b.id === id);
      if (idx === -1) return sendJson(res, 404, { error: "Booking not found." });
      db.bookings.splice(idx, 1);
      await saveDb(db);
      return sendJson(res, 200, { cancelled: true });
    }

    // Offers & Viewing Tours (Buy)
    if (method === "GET" && pathname === "/api/offers") {
      const enriched = db.offers.map((o) => ({
        ...o,
        property: db.properties.find((p) => p.id === o.propertyId) || null
      }));
      return sendJson(res, 200, { offers: enriched });
    }
    if (method === "POST" && pathname === "/api/offers") {
      const body = await readRequestBody(req);
      const { propertyId, type, preferredDate, preferredTime, offerAmount, financing, notes } = body;
      const prop = db.properties.find((p) => p.id === propertyId);
      if (!prop || (prop.mode !== "buy" && prop.mode !== "both")) {
        return sendJson(res, 400, { error: "This property is not listed for sale." });
      }
      const offerType = type === "offer" ? "offer" : "tour";
      if (offerType === "tour" && !preferredDate) {
        return sendJson(res, 400, { error: "Please choose a preferred viewing date." });
      }
      if (offerType === "offer" && (!offerAmount || Number(offerAmount) <= 0)) {
        return sendJson(res, 400, { error: "Please enter a valid offer amount." });
      }

      const offer = {
        id: `of-${Date.now().toString(36)}`,
        propertyId,
        type: offerType,
        buyerName: String(body.buyerName || db.user.name).trim(),
        buyerEmail: String(body.buyerEmail || db.user.email).trim(),
        preferredDate: preferredDate || null,
        preferredTime: preferredTime || "11:00",
        offerAmount: offerType === "offer" ? Number(offerAmount) : null,
        financing: String(financing || (offerType === "tour" ? "Private Viewing" : "Pre-approved Mortgage")),
        notes: String(notes || "").trim(),
        status: offerType === "offer" ? "submitted" : "scheduled",
        createdAt: new Date().toISOString()
      };

      db.offers.unshift(offer);
      await saveDb(db);
      return sendJson(res, 201, { offer: { ...offer, property: prop } });
    }

    const offerDeleteMatch = /^\/api\/offers\/([^/]+)$/.exec(pathname);
    if (method === "DELETE" && offerDeleteMatch) {
      const id = offerDeleteMatch[1];
      const idx = db.offers.findIndex((o) => o.id === id);
      if (idx === -1) return sendJson(res, 404, { error: "Request not found." });
      db.offers.splice(idx, 1);
      await saveDb(db);
      return sendJson(res, 200, { removed: true });
    }

    // Messages to host / seller
    if (method === "GET" && pathname === "/api/messages") {
      const enriched = db.messages.map((m) => ({
        ...m,
        property: db.properties.find((p) => p.id === m.propertyId) || null
      }));
      return sendJson(res, 200, { messages: enriched });
    }
    if (method === "POST" && pathname === "/api/messages") {
      const body = await readRequestBody(req);
      const { propertyId, text } = body;
      const prop = db.properties.find((p) => p.id === propertyId);
      if (!prop) return sendJson(res, 404, { error: "Property not found." });
      if (!String(text || "").trim()) {
        return sendJson(res, 400, { error: "Message text cannot be empty." });
      }
      const msg = {
        id: `msg-${Date.now().toString(36)}`,
        propertyId,
        senderName: db.user.name,
        recipientName: prop.host.name,
        text: String(text).trim(),
        reply: `Thank you for reaching out about ${prop.title}. ${prop.host.name} typically replies ${prop.host.responseTime.toLowerCase()}.`,
        createdAt: new Date().toISOString()
      };
      db.messages.unshift(msg);
      await saveDb(db);
      return sendJson(res, 201, { message: { ...msg, property: prop } });
    }

    return sendJson(res, 404, { error: "API route not found." });
  } catch (err) {
    console.error("Server error:", err);
    return sendJson(res, 500, { error: err.message || "Internal server error" });
  }
});

loadDb().then(() => {
  server.listen(PORT, () => {
    console.log(`haven. server running at http://localhost:${PORT}`);
  });
});

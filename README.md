@'
# Basera — Full-Stack AI-Powered Stay Marketplace

![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-24-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB_Atlas-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white)
![Gemini AI](https://img.shields.io/badge/Google_Gemini-3.5_Flash_Lite-4285F4?style=for-the-badge&logo=google&logoColor=white)

**Basera** is a full-stack vacation rental and stay marketplace built on the MERN stack and integrated with Google Gemini function calling. Users can browse categorized stays, filter via standard or AI semantic search, manage bookings and reviews, and interact with an **AI Trip Concierge** capable of querying live MongoDB inventory and checking real-time date availability.

* **Live Frontend (Vercel):** [https://basera-theta.vercel.app](https://basera-theta.vercel.app)
* **Live Backend API (Render):** [https://basera-api-mz9n.onrender.com](https://basera-api-mz9n.onrender.com)

> **Note:** The backend is hosted on Render's free tier and spins down after 15 minutes of inactivity. The first request after an idle period may take ~30–50 seconds for cold-start initialization.

---

## Key Features

* **AI Trip Concierge (Gemini Function Calling):** Conversational assistant powered by `@google/genai` (`gemini-3.5-flash-lite`) equipped with backend tools to search listings by city, price cap, guest count, and amenities, as well as verify booking date conflicts directly against MongoDB.
* **Hybrid Search & Filtering:** Supports traditional query/category/price/guest filtering alongside AI-powered semantic intent search.
* **Stateless Cross-Domain Authentication:** JWT-based signup, login, and session persistence using `httpOnly`, `SameSite=None`, `Secure` cookies across separate Vercel and Render origins, with `bcryptjs` password hashing.
* **Full CRUD & Booking Lifecycle:** Host property creation, editing, and deletion with Cloudinary media uploads (`multer`), date-conflict-validated reservations, and authenticated user reviews.
* **Production Hardening:** Express `trust proxy` configuration, strict CORS origin allowlisting, Mongoose indexing, and centralized error-handling middleware.

---

## System Architecture

```text
┌──────────────────────────┐        HTTPS / JSON + Cookies        ┌──────────────────────────────┐
│   React + Vite Client    │ ◄──────────────────────────────────► │    Node.js + Express API     │
│  (basera-theta.vercel)   │      CORS (credentials: true)        │  (basera-api-mz9n.onrender)  │
└──────────────────────────┘                                      └──────────────┬───────────────┘
                                                                                 │
                                                     ┌───────────────────────────┼───────────────────────────┐
                                                     ▼                           ▼                           ▼
                                       ┌──────────────────────────┐┌──────────────────────────┐┌──────────────────────────┐
                                       │      MongoDB Atlas       ││    Google Gemini API     ││     Cloudinary CDN       │
                                       │ (Users, Listings,        ││ (gemini-3.5-flash-lite   ││ (Listing Image Storage   │
                                       │  Bookings, Reviews)      ││  + Tool Execution Loop)  ││  & Optimization)         │
                                       └──────────────────────────┘└──────────────────────────┘└──────────────────────────┘
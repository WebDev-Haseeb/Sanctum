# 🕯️ Sanctum — The Small Internet for Two

[![Vite](https://img.shields.io/badge/vite-%23646CFF.svg?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![React 19](https://img.shields.io/badge/react-19.0.0-%2320232a.svg?style=for-the-badge&logo=react&logoColor=%2361DAFB)](https://react.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/tailwindcss-%2338B2AC.svg?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![TypeScript](https://img.shields.io/badge/typescript-%23007ACC.svg?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

**Sanctum** is a private, candlelit digital room built exclusively for two people. It is a sanctuary away from the noise of public social media, algorithms, and explore tabs—designed to let you watch, talk, react, and spend high-fidelity time together in lockstep, no matter the distance.

---

## ✨ Features

* **📺 Real-time YouTube Sync**: Queue, play, pause, seek, and adjust playback rates in absolute synchronization. When you pause or seek, it reflects on the other screen instantly.
* **💬 Whispers (Quiet Chat)**: A direct, secure, and private chat thread built for two. Includes typing indicators, real-time read receipts, and native emoji selection.
* **🎭 Floating Reactions**: Express yourself with floating, animated emoji reactions that drift up on both screens in real time.
* **📞 Low-latency Voice Calling**: Step inside a voice channel seamlessly with one click, letting you converse naturally while watching together.
* **🔐 Intimate Security**: Enforced 2-person capacity limits on rooms via database triggers, invitation PIN codes, and fully secured Row-Level Security (RLS).
* **🎨 Brutalist Paper-and-Ink Aesthetic**: A custom, high-contrast visual design incorporating light paper backgrounds, gridlines, bold borders, and smooth micro-animations.

---

## 🛠️ Technology Stack

* **Meta-Framework**: [TanStack Start](https://tanstack.com/router/v1/docs/start/overview) (React 19, SSR, and File-Based Routing)
* **Styling**: [Tailwind CSS v4](https://tailwindcss.com/) with native CSS-first architecture
* **Realtime Sync & Database**: [Supabase](https://supabase.com/) (PostgreSQL database, Row Level Security, Presence state tracking, and WebSocket Broadcast channels)
* **Voice RTC**: WebRTC Voice Integration
* **Animations**: `tw-animate-css` for modern Tailwind-native micro-animations

---

## 🚀 Getting Started

### 📋 Prerequisites

* Node.js (version `>= 20.19.0` recommended)
* npm or bun

### ⚙️ Environment Configuration

Create a `.env` file in the root directory and add your Supabase credentials:

```env
VITE_SUPABASE_URL=your-supabase-project-url
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 📦 Installation

Install the project dependencies:

```bash
npm install
```

### 💻 Running Locally

Start the development server:

```bash
npm run dev
```

Your app will be running at [http://localhost:3000](http://localhost:3000).

### 🏗️ Production Build

To compile a production-ready, highly optimized SSR build:

```bash
npm run build
```

Preview the production build locally:

```bash
npx vite preview
```

---

## 🔒 Security & Database Architecture

Sanctum enforces absolute privacy at the database level:
* **Row-Level Security (RLS)**: Policies ensure that only authenticated room members can select or modify database tables (`messages`, `queue`, `rooms`).
* **2-Person Cap**: A PostgreSQL database trigger `enforce_room_capacity` runs before insertion on `room_members`, guaranteeing that rooms can never exceed two participants.
* **Encrypted Invitations**: Rooms generate unique, secure 6-digit invitation PIN codes.

---

## 📖 License

This project is private and proprietary. All rights reserved.

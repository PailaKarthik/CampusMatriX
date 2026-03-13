# 🧭 Campus Matrix
### 📍 Interactive Campus Mapping & Navigation Platform

<p align="center">
  <b>Design • Manage • Explore Campus Maps in Real Time</b>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Frontend-React-blue?logo=react"/>
  <img src="https://img.shields.io/badge/Backend-Node.js-green?logo=node.js"/>
  <img src="https://img.shields.io/badge/Database-MySQL-orange?logo=mysql"/>
  <img src="https://img.shields.io/badge/AI-RAG-purple"/>
  <img src="https://img.shields.io/badge/License-MIT-success"/>
</p>

---

# 📌 Overview

**Campus Matrix** is a modern **digital campus navigation platform** that allows administrators to visually design campus layouts and share them with students, visitors, and staff.

Instead of relying on outdated printed maps or confusing directions, users can explore buildings, floors, classrooms, and facilities directly from their devices using an **interactive campus map**.

---

# ❗ Problem

Large campuses often face navigation issues:

- 🏫 Visitors cannot easily locate buildings
- 📚 Students struggle to find classrooms and labs
- 🔄 Departments frequently change locations
- 🗺 Printed maps quickly become outdated
- 🔍 Searching for rooms or schedules is inefficient

---

# 💡 Solution

**Campus Matrix replaces static campus maps with a dynamic digital navigation system.**

Administrators create and manage the campus structure visually, while visitors access the updated campus map through a public link.

Every update made by admins is reflected instantly across the platform.

---

# 🚀 Key Features

## 🧑‍💻 Admin Campus Designer

Administrators can design and manage campus maps using a visual editor.

**Capabilities**

- 🏢 Create campus buildings and blocks  
- 🏗 Define floors inside buildings  
- 🚪 Design rooms and assign types  
- 📅 Add classroom timetable information  
- 🔗 Generate shareable public map links  

---

## 🗺 Interactive Campus Map

Campus Matrix provides a smooth map experience using a canvas rendering engine.

**Features**

- 🔍 Zoom and pan the campus map
- 🏢 Highlight buildings and rooms
- 🧭 Navigate blocks and floors
- 📋 View room details instantly

---

## 📍 GPS Location Tracking

Users can view their **real-time position on the campus map**.

```
User opens campus link
        ↓
Browser requests GPS permission
        ↓
Location detected
        ↓
Converted to campus coordinates
        ↓
📍 "You Are Here" marker appears
```

This helps visitors understand their location relative to campus buildings.

---

## 🔎 AI Powered Search (RAG)

Users can ask natural language questions about campus locations.

**Example Queries**

```
Where is the CSE Computer Lab?
Which class is happening in CSE101?
Where is the library?
```

Campus Matrix retrieves relevant data and generates accurate answers using **Retrieval Augmented Generation (RAG)**.

---

## 📱 Mobile Friendly Viewer

The viewer interface is designed primarily for mobile users.

**Two simple tabs**

| Tab | Purpose |
|-----|--------|
| 📍 Map | Explore campus visually |
| 🔎 Search | Ask questions about rooms and locations |

---

# 🏗 System Architecture

```
        ┌────────────────────┐
        │   React Frontend   │
        │   (Campus Matrix)  │
        └──────────┬─────────┘
                   │
                   ▼
           ┌─────────────────┐
           │  Node.js Server │
           │   Express API   │
           └────────┬────────┘
                    │
        ┌───────────┴───────────┐
        ▼                       ▼
   MySQL Database          ML Service
     (Railway)              (RAG AI)
```

---

# 🧩 Tech Stack

## 🎨 Frontend

| Technology | Purpose |
|------------|--------|
| ⚛ React | UI framework |
| 🧠 Redux Toolkit | State management |
| 🗺 React Konva | Canvas-based map engine |
| 🎨 TailwindCSS | Styling |
| 🔗 Axios | API communication |

---

## 🖥 Backend

| Technology | Purpose |
|------------|--------|
| 🟢 Node.js | Backend runtime |
| 🚏 Express.js | REST API |
| 🗄 MySQL (Railway) | Database |
| 🔐 JWT | Authentication |

---

## 🤖 AI Layer

| Technology | Purpose |
|------------|--------|
| 🧠 RAG Architecture | Context-based AI search |
| ⚙ ML Service | Natural language query handling |

---

# 📂 Project Structure

```
campus-matrix
│
├── client
│   ├── components
│   ├── pages
│   ├── redux
│   ├── hooks
│   └── utils
│
├── server
│   ├── controllers
│   ├── routes
│   ├── models
│   ├── middleware
│   ├── services
│   └── config
│
├── ml-service
│   └── rag-engine
│
└── README.md
```

---

# ⚙ Installation

## 1️⃣ Clone Repository

```bash
git clone https://github.com/yourusername/campus-matrix.git
cd campus-matrix
```

---

## 2️⃣ Install Dependencies

### Frontend

```bash
cd client
npm install
```

### Backend

```bash
cd server
npm install
```

---

## 3️⃣ Configure Environment Variables

Create `.env` file inside the server folder.

```
PORT=5000

DB_HOST=
DB_USER=
DB_PASSWORD=
DB_NAME=
DB_PORT=

JWT_SECRET=

ML_SERVICE_URL=http://localhost:8000
```

---

## 4️⃣ Run Backend

```bash
npm run dev
```

---

## 5️⃣ Run Frontend

```bash
npm run dev
```

---

# 🔗 Example API Endpoints

### 🔐 Authentication

```
POST /api/auth/register
POST /api/auth/login
```

---

### 🏢 Projects

```
POST /api/projects
GET /api/projects
PUT /api/projects/:id/bounds
POST /api/projects/:id/publish
```

---

### 🗺 Map Data

```
GET /api/public/:token
GET /api/public/block/:blockId
GET /api/public/floor/:floorId
```

---

### 🤖 AI Search

```
POST /api/search
```

Example request:

```json
{
  "query": "Where is the CSE Computer Lab?"
}
```

---

# 📈 Scalability

Campus Matrix is designed with scalability in mind.

- 🏫 Supports multiple campuses
- ⚙ Modular frontend and backend architecture
- 🤖 AI search handled by separate ML service
- 🗺 Efficient canvas rendering for large maps
- 📱 Mobile-first viewer experience

---

# 🔒 Security

Security features implemented:

- 🔐 JWT authentication for admin access
- 🔑 Password hashing using bcrypt
- 📖 Public map links are read-only
- 🛡 Input validation on API requests

---

# 🌟 Future Improvements

Possible future enhancements:

- 🧭 Indoor navigation routes
- 🥽 AR campus navigation
- 📅 Room booking system
- 🎉 Event discovery features
- 📊 Campus analytics dashboard

---

# 🤝 Contributing

Contributions are welcome!

```
1. Fork the repository
2. Create a new branch
3. Commit your changes
4. Open a pull request
```

---

# 📜 License

MIT License

---

# ⭐ Support

If you like this project, consider giving it a **star ⭐ on GitHub**.

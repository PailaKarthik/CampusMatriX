🧭 Campus Matrix
Interactive Campus Mapping & Navigation Platform
<p align="center"> <img src="https://img.shields.io/badge/React-Frontend-blue?logo=react"/> <img src="https://img.shields.io/badge/Node.js-Backend-green?logo=node.js"/> <img src="https://img.shields.io/badge/MySQL-Database-orange?logo=mysql"/> <img src="https://img.shields.io/badge/AI-RAG-purple"/> <img src="https://img.shields.io/badge/Status-Active-success"/> </p>

Campus Matrix is a platform that allows administrators to design interactive campus maps and share them publicly so students and visitors can easily explore buildings, floors, rooms, and class schedules.

📌 Problem Statement

Universities and campuses frequently face these challenges:

❌ Visitors cannot find buildings easily

❌ Students struggle to locate classrooms and labs

❌ Departments move between blocks regularly

❌ Printed campus maps become outdated quickly

❌ Searching for rooms or classes is inefficient

💡 Solution

Campus Matrix solves these issues by providing:

🗺️ Interactive campus map designer

🏢 Block → Floor → Room hierarchy

📍 Real-time GPS tracking

🔎 AI-powered search using RAG

📱 Mobile-friendly viewer interface

🔗 Shareable public campus links

Admins build the campus map once — everyone can access the updated version instantly.

🚀 Key Features
🧑‍💻 Admin Editor

Admins can design and manage the campus layout visually.

✨ Capabilities

Drag & drop campus components

Create buildings, blocks, parks, roads

Configure floors and rooms

Manage room details and timetables

Publish maps with a shareable public link

🗺️ Interactive Map Engine

Powered by React Konva canvas rendering.

Features:

Zoom & pan campus map

Highlight buildings and rooms

Dynamic canvas rendering

High performance even with large campuses

📍 GPS Based Positioning

Campus Matrix can show where the user currently is.

Flow:

User opens public link
        ↓
Browser requests GPS permission
        ↓
Location converted to map coordinates
        ↓
📍 "You Are Here" marker appears
🔎 AI Search (RAG)

Users can ask natural language questions:

Example queries:

Where is the CSE Computer Lab?
Which class is happening in CSE101?
Where is the library?

The system uses Retrieval Augmented Generation (RAG) to provide accurate answers.

📱 Mobile-Friendly Viewer

The viewer interface is designed mobile-first.

Tabs:

📍 Map
🔎 Search

Perfect for:

New students

Visitors

Campus navigation

🏗️ System Architecture
            ┌──────────────────┐
            │   React Client   │
            │  (Campus Matrix) │
            └─────────┬────────┘
                      │
                      ▼
             ┌─────────────────┐
             │  Node.js API    │
             │   Express.js    │
             └────────┬────────┘
                      │
        ┌─────────────┴─────────────┐
        ▼                           ▼
  MySQL Database               ML Service
  (Railway)                     (RAG AI)
🧩 Tech Stack
Frontend
Technology	Purpose
React	UI framework
Redux Toolkit	State management
React Konva	Canvas map engine
TailwindCSS	Styling
Axios	API calls
Backend
Technology	Purpose
Node.js	Backend runtime
Express.js	REST API
MySQL (Railway)	Database
JWT	Authentication
AI Layer
Technology	Purpose
RAG Architecture	AI search
ML Service	Question answering
🗂 Project Structure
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
⚙️ Installation
1️⃣ Clone Repository
git clone https://github.com/yourusername/campus-matrix.git
cd campus-matrix
2️⃣ Install Dependencies
Frontend
cd client
npm install
Backend
cd server
npm install
3️⃣ Configure Environment Variables

Create .env file inside server.

PORT=5000

DB_HOST=
DB_USER=
DB_PASSWORD=
DB_NAME=
DB_PORT=

JWT_SECRET=

ML_SERVICE_URL=http://localhost:8000
4️⃣ Run Backend
npm run dev
5️⃣ Run Frontend
npm run dev
🧪 Example API Endpoints
Authentication
POST /api/auth/register
POST /api/auth/login
Projects
POST /api/projects
GET /api/projects
PUT /api/projects/:id/bounds
POST /api/projects/:id/publish
Map Data
GET /api/public/:token
GET /api/public/block/:blockId
GET /api/public/floor/:floorId
AI Search
POST /api/search

Example request:

{
  "query": "Where is the CSE Computer Lab?"
}
📸 Screenshots

Add screenshots after UI implementation.

Screen	Preview
Registration	🖼
Dashboard	🖼
Campus Editor	🖼
Floor Editor	🖼
Viewer Map	🖼
🔒 Security

JWT authentication for admin routes

Public viewer APIs are read-only

Input validation on all routes

Secure password hashing using bcrypt

📈 Scalability

Campus Matrix is built with scalability in mind:

✔ Multi-campus support
✔ Modular architecture
✔ Microservice AI layer
✔ Lazy loading for map data
✔ Mobile-first viewer design

🌍 Future Improvements

Indoor navigation routes

AR campus navigation

Room booking system

Event discovery

Crowd analytics

🤝 Contributing

Contributions are welcome!

Steps:

Fork the repo
Create feature branch
Commit changes
Open Pull Request
📜 License

MIT License

👨‍💻 Authors

Developed by:

Campus Matrix Team

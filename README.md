# 📦 ShareShelf

**ShareShelf** is a community-driven platform that connects **donors, volunteers, and beneficiaries** to efficiently redistribute surplus food, clothes, and essential items using location-based technology.

---

## 🚀 Features

- 🧑‍🤝‍🧑 Role-based system (Donor, Volunteer, Beneficiary)  
- 📦 Post and manage donations  
- 🚚 Volunteer task management  
- 🗺 Accept donations directly from map  
- 📍 Real-time location detection  
- 📏 Distance-based sorting and filtering  
- 🏢 NGO & Beneficiary branch locations  
- 📸 Optional delivery proof (photo upload)  
- 📊 Dashboard with real-time statistics  
- 🎛 Map filters (Donations, NGOs, Beneficiaries)  

---

## 🏗️ Tech Stack

### Frontend
- React  
- Tailwind CSS  
- Leaflet Maps  

### Backend
- Supabase (Authentication, APIs, Storage)  

### Database
- PostgreSQL  

### APIs & Services
- OpenStreetMap  
- Nominatim Geocoding API  
- Browser Geolocation API  

---

## 🧭 Workflow

Donor → Post Donation → Donation Available → Volunteer Accepts Task → Pickup → Delivery → Delivery Logged

---

## ⚙️ Installation & Setup

```sh
# Step 1: Clone the repository
git clone <https://github.com/chandan0509/ShareShelf.git>

# Step 2: Navigate to project folder
cd <Share Shelf>

# Step 3: Install dependencies
npm install

# Step 4: Start development server
npm run dev

---

## 📸 Results & Screenshots

### 👤 Donor View

#### 🏠 Home Page
![Home](images/home.png)

#### 📦 Post Donation
![Post Donation](images/post_donation.png)

#### 📋 My Donations
![My Donations](images/my_donations.png)

#### 📊 Dashboard
![Dashboard](images/dashboard.png)


---

### 🚚 Volunteer View

#### 📋 Available Tasks
![Available Tasks](images/vol_tasks.png)

#### 📝 My Tasks
![My Tasks](images/vol_my_tasks.png)

#### 📊 Volunteer Dashboard
![Volunteer Dashboard](images/vol_dashboard.png)


---

### 🧑 Beneficiary View

#### 📍 Nearby Donations / Location
![Location](images/ben_location.png)

#### 📦 Requests
![Requests](images/ben_requests.png)

#### 📊 Beneficiary Dashboard
![Beneficiary Dashboard](images/beneficiary_dashboard.png)

#### 📦 Donations Page
![Donations Page](images/ben_donations.png)


---

### 🔐 Authentication

#### 🔑 Login Page
![Login](images/login.png)
const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const multer = require('multer'); // Butuh multer untuk upload foto profil

const app = express();
app.use(express.json());
app.use(cors());

// Setup Upload Foto Tenant
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => cb(null, 'profile-' + Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage });
app.use('/uploads', express.static(uploadDir));

const PORT = process.env.PORT || 3001;
const DB_FILE = path.join(__dirname, 'users.json');

const loadUsers = () => {
    if (!fs.existsSync(DB_FILE)) return [];
    try { return JSON.parse(fs.readFileSync(DB_FILE)); } catch { return []; }
};
const saveUsers = (data) => fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));

// Auth Routes
app.post('/register', (req, res) => {
    const { username, password, role } = req.body;
    const users = loadUsers();
    if (users.find(u => u.username === username)) return res.status(400).json({ message: "Username sudah ada" });
    
    // Default Profile Data
    const newUser = { 
        username, password, role, 
        image: null, location: "Lokasi belum diatur", phone: "-" 
    };
    users.push(newUser);
    saveUsers(users);
    res.json({ message: "Berhasil daftar" });
});

app.post('/login', (req, res) => {
    const { username, password } = req.body;
    const users = loadUsers();
    const user = users.find(u => u.username === username && u.password === password);
    if (user) res.json({ token: "jwt-" + Date.now(), role: user.role, username });
    else res.status(401).json({ message: "Gagal login" });
});

// Update Profil Tenant (Foto, Lokasi, HP)
app.post('/profile', upload.single('image'), (req, res) => {
    const { username, location, phone } = req.body;
    const users = loadUsers();
    const idx = users.findIndex(u => u.username === username);
    
    if (idx !== -1) {
        if (req.file) {
            users[idx].image = `http://localhost:8100/auth/uploads/${req.file.filename}`;
        }
        if (location) users[idx].location = location;
        if (phone) users[idx].phone = phone;
        
        saveUsers(users);
        res.json({ message: "Profil update", user: users[idx] });
    } else {
        res.status(404).json({ message: "User not found" });
    }
});

// Get All Tenants (Untuk Tampilan Awal User)
app.get('/tenants', (req, res) => {
    const users = loadUsers();
    // Hanya ambil yang role TENANT dan kembalikan data publik
    const tenants = users.filter(u => u.role === 'TENANT').map(u => ({
        username: u.username,
        image: u.image || 'https://placehold.co/400x200?text=' + u.username, // Default Image
        location: u.location,
        phone: u.phone
    }));
    res.json(tenants);
});

app.get('/profile/:username', (req, res) => {
    const users = loadUsers();
    const user = users.find(u => u.username === req.params.username);
    if(user) res.json(user);
    else res.status(404).json({});
});

app.listen(PORT, () => console.log(`User Service running on ${PORT}`));
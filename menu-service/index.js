const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const DB_FILE = path.join(__dirname, 'menu.json');
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, JSON.stringify([], null, 2));

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage });
app.use('/uploads', express.static(uploadDir));

const PORT = process.env.PORT || 3002;

// Helper Load/Save
const loadMenu = () => JSON.parse(fs.readFileSync(DB_FILE, 'utf8') || '[]');
const saveMenu = (data) => fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));

// GET ALL
app.get('/', (req, res) => {
    const menu = loadMenu();
    const { tenant } = req.query;
    if (tenant) return res.json(menu.filter(item => item.tenant === tenant));
    res.json(menu);
});

// ADD MENU
app.post('/', upload.single('image'), (req, res) => {
    const menu = loadMenu();
    const imageUrl = req.file ? `http://localhost:8100/menu/uploads/${req.file.filename}` : 'https://placehold.co/300x200';
    const newItem = {
        id: Date.now().toString(),
        name: req.body.name,
        price: parseInt(req.body.price),
        stock: parseInt(req.body.stock),
        tenant: req.body.tenant,
        image: imageUrl
    };
    menu.push(newItem);
    saveMenu(menu);
    res.json(newItem);
});

// EDIT MENU (NEW)
app.put('/:id', upload.single('image'), (req, res) => {
    const menu = loadMenu();
    const idx = menu.findIndex(m => m.id === req.params.id);
    if (idx !== -1) {
        menu[idx].name = req.body.name;
        menu[idx].price = parseInt(req.body.price);
        menu[idx].stock = parseInt(req.body.stock);
        if (req.file) {
            menu[idx].image = `http://localhost:8100/menu/uploads/${req.file.filename}`;
        }
        saveMenu(menu);
        res.json(menu[idx]);
    } else {
        res.status(404).json({ message: "Menu not found" });
    }
});

// DELETE MENU (NEW)
app.delete('/:id', (req, res) => {
    let menu = loadMenu();
    const newMenu = menu.filter(m => m.id !== req.params.id);
    saveMenu(newMenu);
    res.json({ message: "Deleted" });
});

// REDUCE STOCK (NEW - Dipanggil oleh Order Service via HTTP Request sebenarnya, tapi untuk simulasi kita buat endpoint ini)
app.post('/reduce-stock', (req, res) => {
    const { menuId, qty } = req.body;
    const menu = loadMenu();
    const item = menu.find(m => m.id === menuId);
    if (item && item.stock >= qty) {
        item.stock -= qty;
        saveMenu(menu);
        res.json({ success: true, newStock: item.stock });
    } else {
        res.status(400).json({ success: false, message: "Stok tidak cukup" });
    }
});

app.listen(PORT, () => console.log(`Menu Service running on port ${PORT}`));